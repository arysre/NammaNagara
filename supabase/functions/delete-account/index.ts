import { authenticatedRequest, serviceClient } from '../_shared/auth.ts'
import { handlePreflight, jsonResponse } from '../_shared/cors.ts'
import { enforceRateLimit } from '../_shared/rateLimit.ts'
import { removeAllUserObjects } from '../_shared/storageDelete.ts'

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return handlePreflight(request)
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405, request)

  const authenticated = await authenticatedRequest(request)
  if (!authenticated) return jsonResponse({ error: 'Authentication required.' }, 401, request)

  const userId = authenticated.user.id
  const privileged = serviceClient()

  const rate = await enforceRateLimit(privileged, userId, 'delete-account', 5, 3600)
  if (rate.unavailable) {
    return jsonResponse({ error: 'Account deletion is temporarily unavailable. Try again later.' }, 503, request)
  }
  if (!rate.allowed) {
    return jsonResponse(
      { error: 'Too many account deletion attempts. Try again later.' },
      429,
      request,
      { 'Retry-After': '3600' },
    )
  }

  const bucket = privileged.storage.from('complaint-photos')
  const cleanup = await removeAllUserObjects(bucket, userId)
  if (!cleanup.ok) {
    return jsonResponse({ error: cleanup.error || 'Could not remove your photos. Your account was not deleted.' }, 500, request)
  }

  const { error: deleteError } = await privileged.auth.admin.deleteUser(userId)
  if (deleteError) return jsonResponse({ error: 'Could not delete the account.' }, 500, request)

  return jsonResponse({ deleted: true }, 200, request)
})
