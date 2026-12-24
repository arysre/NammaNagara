import { authenticatedRequest, serviceClient } from '../_shared/auth.ts'
import { corsHeaders, jsonResponse } from '../_shared/cors.ts'
import { embedText, toPgVector } from '../_shared/embedding.ts'

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405)
  const authenticated = await authenticatedRequest(request)
  if (!authenticated) return jsonResponse({ error: 'Authentication required.' }, 401)

  let body: { query?: unknown }
  try {
    body = await request.json()
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400)
  }
  if (typeof body.query !== 'string' || body.query.trim().length < 2 || body.query.length > 500) {
    return jsonResponse({ error: 'Enter a question with at most 500 characters.' }, 400)
  }

  try {
    const embedding = await embedText(body.query)
    const { data, error } = await serviceClient().rpc('search_similar_complaints', {
      query_embedding: toPgVector(embedding),
      query_category: null,
      match_count: 5,
      query_threshold: 0.85,
    })
    if (error) return jsonResponse({ error: 'Could not search complaint records.' }, 503)
    const matches = data || []
    if (!matches.length) {
      return jsonResponse({ answer: 'I could not find a matching complaint in the records available on this site.' })
    }
    const answer = `Based only on complaints recorded on this site: ${matches.map((match: { title: string; status: string }) => `${match.title} — ${match.status.replaceAll('_', ' ')}.`).join(' ')}`
    return jsonResponse({ answer })
  } catch {
    return jsonResponse({ error: 'Complaint search is temporarily unavailable.' }, 503)
  }
})
