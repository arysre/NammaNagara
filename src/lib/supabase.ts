import { createClient } from '@supabase/supabase-js'

const initialSearch = typeof window === 'undefined' ? '' : window.location.search
export const authCallbackHadCode = new URLSearchParams(initialSearch).has('code')

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

export const supabase = supabaseUrl && publishableKey
  ? createClient(supabaseUrl, publishableKey, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
        persistSession: true,
      },
    })
  : null

if (!supabase && import.meta.env.DEV) {
  console.warn('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to your local .env file.')
}

export const supabaseSetupMessage = supabase
  ? ''
  : import.meta.env.DEV
    ? 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to your local .env file.'
    : 'This service is temporarily unavailable.'

export function getAuthRedirectUrl(next = '/feed') {
  const redirect = new URL(`${window.location.origin}${window.location.pathname}`)
  redirect.searchParams.set('next', next)
  return redirect.toString()
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]'])

export function isLocalDemoLoginEnabled(): boolean {
  if (import.meta.env.VITE_ENABLE_LOCAL_DEMO_LOGIN !== 'true') return false
  if (typeof window === 'undefined' || !supabaseUrl) return false
  try {
    const frontendHost = window.location.hostname.toLowerCase()
    const backendHost = new URL(supabaseUrl).hostname.toLowerCase()
    return LOOPBACK_HOSTS.has(frontendHost) && LOOPBACK_HOSTS.has(backendHost)
  } catch {
    return false
  }
}

export function requireSupabase() {
  if (!supabase) throw new Error(supabaseSetupMessage)
  return supabase
}
