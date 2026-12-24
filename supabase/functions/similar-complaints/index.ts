import { authenticatedRequest, serviceClient } from '../_shared/auth.ts'
import { corsHeaders, jsonResponse } from '../_shared/cors.ts'
import { embedText, toPgVector } from '../_shared/embedding.ts'

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405)
  const authenticated = await authenticatedRequest(request)
  if (!authenticated) return jsonResponse({ error: 'Authentication required.' }, 401)

  let body: { title?: unknown; description?: unknown; categoryId?: unknown }
  try {
    body = await request.json()
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400)
  }
  if (typeof body.title !== 'string' || body.title.trim().length < 5 || body.title.length > 120
    || typeof body.description !== 'string' || body.description.trim().length < 10 || body.description.length > 5000
    || typeof body.categoryId !== 'string' || !/^[a-z][a-z0-9_]*$/.test(body.categoryId)) {
    return jsonResponse({ error: 'Provide a valid title, description, and category.' }, 400)
  }

  try {
    const embedding = await embedText(`${body.categoryId}\n${body.title}\n${body.description}`)
    const { data, error } = await serviceClient().rpc('search_similar_complaints', {
      query_embedding: toPgVector(embedding),
      query_category: body.categoryId,
      match_count: 5,
      query_threshold: 0.85,
    })
    if (error) return jsonResponse({ error: 'Could not search complaint records.' }, 503)
    return jsonResponse({ matches: data || [] })
  } catch {
    return jsonResponse({ error: 'Similarity search is temporarily unavailable.' }, 503)
  }
})
