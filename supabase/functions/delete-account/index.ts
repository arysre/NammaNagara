import { authenticatedRequest, serviceClient } from '../_shared/auth.ts'
import { corsHeaders, jsonResponse } from '../_shared/cors.ts'

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405)

  const authenticated = await authenticatedRequest(request)
  if (!authenticated) return jsonResponse({ error: 'Authentication required.' }, 401)

  const userId = authenticated.user.id
  const privileged = serviceClient()

  let photosRemoved = true
  const bucket = privileged.storage.from('complaint-photos')
  for (let page = 0; page < 100; page += 1) {
    const { data: files, error: listError } = await bucket.list(userId, { limit: 100 })
    if (listError) {
      photosRemoved = false
      break
    }
    if (!files || !files.length) break
    const { error: removeError } = await bucket.remove(files.map((file) => `${userId}/${file.name}`))
    if (removeError) {
      photosRemoved = false
      break
    }
    if (files.length < 100) break
  }

  const { error: deleteError } = await privileged.auth.admin.deleteUser(userId)
  if (deleteError) return jsonResponse({ error: 'Could not delete the account.' }, 500)

  return jsonResponse({ deleted: true, photosRemoved })
})
