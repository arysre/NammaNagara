export function sanitizeNextPath(raw: string | null | undefined): string {
  if (typeof raw !== 'string') return '/feed'
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return '/feed'
  if (raw.includes('\\') || /[\r\n]/.test(raw)) return '/feed'
  return raw
}

export function escapeIlikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, '\\$&')
}

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  access_denied: 'Sign-in was cancelled or denied. Please try again if you want to continue.',
  bad_oauth_state: 'Your sign-in session expired or did not match this browser. Please try again.',
  flow_state_expired: 'Your sign-in session expired. Please start Google sign-in again.',
  flow_state_not_found: 'Your sign-in session could not be verified in this browser. Please try again.',
  invalid_request: 'The sign-in request was invalid. Please try again.',
  otp_expired: 'That sign-in link has expired. Please try again.',
  pkce_code_verifier_not_found: 'Sign-in must be completed in the same browser where you started it.',
  server_error: 'The sign-in provider encountered an error. Please try again later.',
  temporarily_unavailable: 'Sign-in is temporarily unavailable. Please try again shortly.',
  unauthorized_client: 'Google sign-in is not currently authorized for this site.',
  unsupported_response_type: 'Google sign-in could not be completed. Please try again.',
}

export function oauthCallbackErrorMessage(
  error: string | null | undefined,
  errorCode: string | null | undefined,
  hasErrorDescription = false,
): string {
  if (!error && !errorCode && !hasErrorDescription) return ''
  const code = (errorCode || '').trim().toLowerCase()
  const err = (error || '').trim().toLowerCase()
  if (code && OAUTH_ERROR_MESSAGES[code]) return OAUTH_ERROR_MESSAGES[code]
  if (err && OAUTH_ERROR_MESSAGES[err]) return OAUTH_ERROR_MESSAGES[err]
  return 'Sign-in could not be completed. Please try again.'
}
