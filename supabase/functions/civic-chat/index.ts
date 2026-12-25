import { contextualQuery, queryTerms, rankHybrid, retrievalNotice } from '../_shared/retrieval.ts'
import { eligibleFixture, eligibleQuestion, prototypeEnabled } from '../_shared/prototype.ts'
import { authenticatedRequest, serviceClient } from '../_shared/auth.ts'
import { handlePreflight, jsonResponse } from '../_shared/cors.ts'
import { embedText, toPgVector } from '../_shared/embedding.ts'
import { enforceRateLimit } from '../_shared/rateLimit.ts'
import { removeContactIdentifiers } from '../_shared/sanitize.ts'
import {
  callGeminiWithBudget,
  loadAIProviderConfig,
  reserveAIProviderCall,
} from '../_shared/aiBudget.ts'
import {
  buildGroundedChatPayload,
  buildTranslationPayload,
  deterministicFallbackAnswer,
  greetingAnswer,
  isGreetingQuery,
  needsQueryTranslation,
  parseTranslationResponse,
  recordsToCitations,
  sanitizeHistory,
  validateChatResponse,
  type GroundedRecord,
} from '../_shared/chat.ts'

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return handlePreflight(request)
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405, request)
  const authenticated = await authenticatedRequest(request)
  if (!authenticated) return jsonResponse({ error: 'Authentication required.' }, 401, request)

  let body: { query?: unknown; history?: unknown; allowAiSummary?: unknown; demoId?: unknown }
  try {
    body = await request.json()
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400, request)
  }
  if (!body || typeof body !== 'object') return jsonResponse({ error: 'Invalid request.' }, 400, request)
  if (typeof body.query !== 'string' || body.query.trim().length < 2 || body.query.length > 500) {
    return jsonResponse({ error: 'Enter a question with at most 500 characters.' }, 400, request)
  }

  const trimmedQuery = body.query.trim()
  if (isGreetingQuery(trimmedQuery)) {
    return jsonResponse({
      answer: greetingAnswer(),
      mode: 'records_only',
      citedComplaints: [],
      groundedVerified: false,
      translationUsed: false,
    }, 200, request)
  }

  const aiConfig = loadAIProviderConfig()
  const aiActive = prototypeEnabled() && eligibleQuestion(trimmedQuery) && aiConfig.chatEnabled && Boolean(aiConfig.apiKey) && body.allowAiSummary === true
  const redactedQuery = removeContactIdentifiers(trimmedQuery)
  const history = sanitizeHistory(body.history).filter(turn => turn.role === 'user' && eligibleQuestion(turn.text))

  try {
    const privileged = serviceClient()
    const rate = await enforceRateLimit(
      privileged,
      authenticated.user.id,
      'civic-chat',
      aiConfig.userHourlyLimit,
      3600,
    )
    if (rate.unavailable) {
      return jsonResponse({ error: 'Complaint search is temporarily unavailable.' }, 503, request)
    }
    if (!rate.allowed) {
      return jsonResponse(
        { error: 'Search rate limit exceeded. Try again later.' },
        429,
        request,
        { 'Retry-After': '3600' },
      )
    }


    // Small prototype: supply reviewed fictional records directly.
    // Never send unreviewed complaint descriptions to the provider.
    if (aiActive) {
      const result = await privileged
        .from('complaint_feed')
        .select('id,title,description,category_id,status')
        .eq('moderation_status', 'approved')
        .order('updated_at', { ascending: false })
        .limit(201)

      if (result.error) {
        return jsonResponse(
          { error: 'Could not load complaint context.' },
          503,
          request,
        )
      }

      const candidates = result.data || []

      if (candidates.length <= 200) {
        const records: GroundedRecord[] = []

        for (const row of candidates) {
          if (typeof row.description !== 'string') continue

          const eligible = await eligibleFixture([
            row.id,
            row.title,
            row.category_id,
            row.status,
            row.description,
          ])

          if (!eligible) continue

          records.push({
            id: row.id,
            title: row.title,
            description: row.description,
            category_id: row.category_id,
            status: row.status,
            similarity: 0,
          })
        }

        // Existing payload supports at most five records.
        // Never silently truncate a larger eligible dataset.
        if (records.length > 0 && records.length <= 5) {
          const chatCall = await callGeminiWithBudget({
            config: aiConfig,
            model: aiConfig.chatModel,
            payload: buildGroundedChatPayload(
              redactedQuery,
              history,
              records,
            ),
            purpose: 'chat',
            reserveCall: () =>
              reserveAIProviderCall(privileged, 'chat', aiConfig),
          })

          if (chatCall.ok) {
            const validated = validateChatResponse(
              chatCall.text,
              records,
            )

            if (!validated.fallbackUsed) {
              return jsonResponse({
                answer: validated.answer,
                mode: 'ai_summary',
                citedComplaints: validated.citedComplaints,
                groundedVerified: false,
                translationUsed: false,
              }, 200, request)
            }
          }

          return jsonResponse({
            answer: deterministicFallbackAnswer(records),
            mode: 'records_only_fallback',
            citedComplaints: recordsToCitations(records),
            groundedVerified: false,
            translationUsed: false,
          }, 200, request)
        }
      }
    }

    // Multilingual retrieval: translate/rewrite BEFORE embedding & pgvector search when needed.
    let retrievalQuery = contextualQuery(redactedQuery, history.map(turn => turn.text))
    let translationUsed = false
    let budgetExhausted = false
    if (aiActive && needsQueryTranslation(retrievalQuery)) {
      const translationCall = await callGeminiWithBudget({
        config: aiConfig,
        model: aiConfig.chatModel,
        payload: buildTranslationPayload(retrievalQuery),
        purpose: 'chat',
        reserveCall: () => reserveAIProviderCall(privileged, 'chat', aiConfig),
      })
      if (translationCall.budgetExhausted) {
        budgetExhausted = true
      } else if (translationCall.ok) {
        const translated = parseTranslationResponse(translationCall.text)
        if (translated) {
          retrievalQuery = translated.englishQuery
          translationUsed = true
        }
      }
    }

    const embedding = await embedText(retrievalQuery)
    const { data, error } = await privileged.rpc('search_similar_complaints', {
      query_embedding: toPgVector(embedding),
      query_category: null,
      match_count: 5,
      query_threshold: translationUsed ? 0.78 : 0.85,
    })
    if (error) return jsonResponse({ error: 'Could not search complaint records.' }, 503, request)
    const terms = queryTerms(retrievalQuery)
    let lexical: Array<GroundedRecord & { description?: string }> = []
    if (terms.length) {
      const result = await privileged.from('complaint_feed')
        .select('id,title,description,category_id,status')
        .eq('moderation_status', 'approved')
        .or(terms.flatMap(t => [`title.ilike.%${t}%`, `description.ilike.%${t}%`]).join(','))
        .order('updated_at', { ascending: false }).limit(200)
      if (result.error) return jsonResponse({ error: 'Could not search complaint keywords.' }, 503, request)
      lexical = (result.data || []).map(r => ({ ...r, similarity: 0 }))
    }
    const rawMatches = rankHybrid(retrievalQuery, (data || []) as GroundedRecord[], lexical)

    // Enrich strictly approved matched IDs from complaint_feed (no user IDs or private data).
    const matchIds = rawMatches.map((m) => m.id)
    const [feedResult, noteResult] = await Promise.all([
      privileged
        .from('complaint_feed')
        .select('id,ward_name,updated_at')
        .eq('moderation_status', 'approved')
        .in('id', matchIds),
      privileged
        .from('status_updates')
        .select('complaint_id,note,created_at')
        .in('complaint_id', matchIds)
        .not('note', 'is', null)
        .order('created_at', { ascending: false })
        .limit(20),
    ])

    const feedById = new Map(
      ((feedResult.data || []) as Array<{ id: string; ward_name: string | null; updated_at: string }>)
        .map((row) => [row.id, row]),
    )
    const latestNoteById = new Map<string, string>()
    for (const row of ((noteResult.data || []) as Array<{ complaint_id: string; note: string | null }>)) {
      if (row.note && !latestNoteById.has(row.complaint_id)) {
        latestNoteById.set(row.complaint_id, row.note)
      }
    }

    let records: GroundedRecord[] = rawMatches.map((match) => ({
      ...match,
      ward_name: feedById.get(match.id)?.ward_name ?? null,
      updated_at: feedById.get(match.id)?.updated_at ?? null,
      latest_note: latestNoteById.get(match.id) ?? null,
    }))

    if (aiActive) {
      const approved = await Promise.all(records.map(r => eligibleFixture([r.id, r.title, r.category_id, r.status])))
      records = records.filter((_, i) => approved[i]).map(r => ({ ...r, ward_name: null, updated_at: null, latest_note: null }))
    }

    const notice = retrievalNotice(rawMatches.length, records.length)
    const fallbackAnswer = records.length ? deterministicFallbackAnswer(records) : notice

    // Feature flag disabled, no key, or budget already exhausted during translation -> deterministic fallback.
    if (!aiActive || budgetExhausted) {
      return jsonResponse({
        answer: fallbackAnswer,
        mode: aiActive && budgetExhausted ? 'records_only_fallback' : 'records_only',
        citedComplaints: recordsToCitations(records),
        groundedVerified: false,
        translationUsed,
      }, 200, request)
    }

    const chatCall = await callGeminiWithBudget({
      config: aiConfig,
      model: aiConfig.chatModel,
      payload: buildGroundedChatPayload(redactedQuery, history, records),
      purpose: 'chat',
      reserveCall: () => reserveAIProviderCall(privileged, 'chat', aiConfig),
    })

    if (!chatCall.ok) {
      return jsonResponse({
        answer: fallbackAnswer,
        mode: 'records_only_fallback',
        citedComplaints: recordsToCitations(records),
        groundedVerified: false,
        translationUsed,
      }, 200, request)
    }

    const validated = validateChatResponse(chatCall.text, records)
    return jsonResponse({
      answer: records.length ? validated.answer : `${notice} ${validated.answer}`,
      mode: validated.fallbackUsed ? 'records_only_fallback' : 'ai_summary',
      citedComplaints: validated.citedComplaints,
      groundedVerified: validated.groundedVerified,
      translationUsed,
    }, 200, request)
  } catch {
    return jsonResponse({ error: 'Complaint search is temporarily unavailable.' }, 503, request)
  }
})
