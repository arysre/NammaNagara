import { similarityInputError } from '../_shared/similarity.ts'
import { authenticatedRequest, serviceClient } from '../_shared/auth.ts'
import { handlePreflight, jsonResponse } from '../_shared/cors.ts'
import { embedText, toPgVector } from '../_shared/embedding.ts'
import { enforceRateLimit } from '../_shared/rateLimit.ts'

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return handlePreflight(request)
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405, request)
  const authenticated = await authenticatedRequest(request)
  if (!authenticated) return jsonResponse({ error: 'Authentication required.' }, 401, request)

  let body: { title?: unknown; description?: unknown; categoryId?: unknown }
  try {
    const parsed = await request.json()
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonResponse({ error: 'Provide a JSON object with title, description, and category.' }, 400, request)
    }
    body = parsed
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400, request)
  }
  const validationError = similarityInputError(body.title, body.description, body.categoryId)
  if (validationError) return jsonResponse({ error: validationError }, 400, request)

  try {
    const privileged = serviceClient()
    const rate = await enforceRateLimit(privileged, authenticated.user.id, 'similar-complaints', 30, 3600)
    if (rate.unavailable) {
      return jsonResponse({ error: 'Similarity search is temporarily unavailable.' }, 503, request)
    }
    if (!rate.allowed) {
      return jsonResponse(
        { error: 'Similarity search rate limit exceeded. Try again later.' },
        429,
        request,
        { 'Retry-After': '3600' },
      )
    }

    const embedding = await embedText(`${body.categoryId}\n${body.title}\n${body.description}`)
    const { data, error } = await privileged.rpc('search_similar_complaints', {
      query_embedding: toPgVector(embedding),
      query_category: body.categoryId,
      match_count: 5,
      query_threshold: 0.85,
    })
    if (error) return jsonResponse({ error: 'Could not search complaint records.' }, 503, request)
    return jsonResponse({ matches: data || [] }, 200, request)
  } catch {
    return jsonResponse({ error: 'Similarity search is temporarily unavailable.' }, 503, request)
  }
})
