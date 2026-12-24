import { authenticatedRequest, serviceClient } from '../_shared/auth.ts'
import { corsHeaders, jsonResponse } from '../_shared/cors.ts'
import { embedText, toPgVector } from '../_shared/embedding.ts'

function isUuid(value: unknown): value is string {
  return typeof value === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405)
  const authenticated = await authenticatedRequest(request)
  if (!authenticated) return jsonResponse({ error: 'Authentication required.' }, 401)

  let body: { complaintId?: unknown }
  try {
    body = await request.json()
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400)
  }
  if (!isUuid(body.complaintId)) return jsonResponse({ error: 'Invalid complaint ID.' }, 400)

  const { data: profile, error: profileError } = await authenticated.client
    .from('profiles')
    .select('role')
    .eq('id', authenticated.user.id)
    .single()
  if (profileError || profile?.role !== 'admin') return jsonResponse({ error: 'Admin access required.' }, 403)

  const privileged = serviceClient()
  const { data: complaint, error: complaintError } = await privileged.from('complaints')
    .select('id,title,description,category_id')
    .eq('id', body.complaintId)
    .eq('moderation_status', 'approved')
    .single()
  if (complaintError) return jsonResponse({ error: 'Approved complaint not found.' }, 404)

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const embedding = await embedText(`${complaint.category_id}\n${complaint.title}\n${complaint.description}`)
      const { error } = await privileged.from('complaints')
        .update({ embedding: toPgVector(embedding) })
        .eq('id', complaint.id)
        .eq('moderation_status', 'approved')
      if (!error) return jsonResponse({ indexed: true })
    } catch {
      // Try once more before reporting the failure.
    }
  }
  return jsonResponse({ error: 'Could not save the complaint embedding.' }, 503)
})
