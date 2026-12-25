import type { FormEvent } from 'react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { getAuthRedirectUrl, isLocalDemoLoginEnabled, supabase, supabaseSetupMessage } from '../lib/supabase'
import { oauthCallbackErrorMessage, sanitizeNextPath } from '../lib/validation'

export default function AuthPage() {
  const { user, profile, authReady, authError, setAuthError, confirmAdult, signOut } = useApp()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [adultConfirmed, setAdultConfirmed] = useState(false)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const [googleEnabled, setGoogleEnabled] = useState<boolean | null>(null)
  const [demoPassword, setDemoPassword] = useState('')
  const showLocalDemo = isLocalDemoLoginEnabled()
  const returnTo = sanitizeNextPath(searchParams.get('next'))
  const callbackError = oauthCallbackErrorMessage(
    searchParams.get('error'),
    searchParams.get('error_code'),
    searchParams.has('error_description'),
  )

  useEffect(() => {
    if (user && (profile?.adult_confirmed_at || returnTo === '/admin')) {
      navigate(returnTo, { replace: true })
    }
  }, [navigate, profile?.adult_confirmed_at, returnTo, user])

  useEffect(() => {
    const url = import.meta.env.VITE_SUPABASE_URL?.trim()
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
    if (!url || !key) return
    let active = true
    void fetch(`${url.replace(/\/$/, '')}/auth/v1/settings`, { headers: { apikey: key } })
      .then((response) => (response.ok ? response.json() : null))
      .then((settings: { external?: { google?: boolean } } | null) => {
        if (active && typeof settings?.external?.google === 'boolean') setGoogleEnabled(settings.external.google)
      })
      .catch(() => {})
    return () => { active = false }
  }, [])

  const signInWithGoogle = async () => {
    if (!supabase) {
      setError(supabaseSetupMessage || 'This service is temporarily unavailable.')
      return
    }
    setWorking(true)
    setError('')
    const { error: authRequestError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: getAuthRedirectUrl(returnTo) },
    })
    if (authRequestError) {
      setError(authRequestError.message)
      setWorking(false)
    }
  }

  const signInWithDemo = async (email: string) => {
    if (!supabase || !showLocalDemo) return
    if (!demoPassword) {
      setError('Enter the local demo password to sign in.')
      return
    }
    setWorking(true)
    setError('')
    setAuthError('')
    const { error: authRequestError } = await supabase.auth.signInWithPassword({
      email,
      password: demoPassword,
    })
    if (authRequestError) {
      setError(authRequestError.message)
      setWorking(false)
      return
    }
    setDemoPassword('')
    setWorking(false)
  }

  const confirmAge = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!adultConfirmed) return
    setWorking(true)
    setError('')
    setAuthError('')
    try {
      await confirmAdult()
      navigate(returnTo, { replace: true })
    } catch (confirmationError) {
      setError(confirmationError instanceof Error ? confirmationError.message : 'Could not save your age confirmation.')
    } finally {
      setWorking(false)
    }
  }

  const handleSignOut = async () => {
    setWorking(true)
    try {
      await signOut()
      setAdultConfirmed(false)
    } catch (signOutError) {
      setError(signOutError instanceof Error ? signOutError.message : 'Could not sign out.')
    } finally {
      setWorking(false)
    }
  }

  if (!authReady || (user && !profile && !authError)) {
    return <section className="screen-column"><div className="screen-loading" role="status">Loading account…</div></section>
  }

  return (
    <section className="screen-column auth-screen">
      <div className="page-heading">
        <span className="eyebrow">Resident account</span>
        <h1>{user ? 'One last step' : 'Sign in to NammaNagara'}</h1>
        <p>Signing in lets you submit reports and manage your own posts. Public report pages never show account email addresses.</p>
      </div>
      {(authError || error || callbackError) && <div className="form-error" role="alert">{error || authError || callbackError}</div>}
      {!user ? (
        <>
          <div className="auth-card">
            {googleEnabled === false ? (
              <div className="moderation-state" role="status">Google sign-in is not available on this deployment right now. Please try again later.</div>
            ) : (
              <button className="quiet-button auth-google" onClick={() => void signInWithGoogle()} disabled={working || !supabase}>
                {working ? 'Redirecting to Google…' : 'Continue with Google'}
              </button>
            )}
            <p className="fine-print">Sign-in is through Google only. NammaNagara never sees your Google password, and public report pages never show your email address.</p>
          </div>
          {showLocalDemo && (
            <div className="auth-card grievance-form" aria-label="Local demo sign-in">
              <span className="eyebrow">Local demo only · loopback</span>
              <label className="form-field">
                <span>Demo password</span>
                <input
                  type="password"
                  autoComplete="off"
                  value={demoPassword}
                  onChange={(event) => setDemoPassword(event.target.value)}
                  placeholder="Enter local seed_demo password"
                />
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="quiet-button"
                  disabled={working || !supabase || !demoPassword}
                  onClick={() => void signInWithDemo('demo.resident3@example.test')}
                >
                  Resident login
                </button>
                <button
                  type="button"
                  className="primary-button"
                  disabled={working || !supabase || !demoPassword}
                  onClick={() => void signInWithDemo('demo.admin@example.test')}
                >
                  Administrator login
                </button>
              </div>
              <p className="fine-print">Uses synthetic accounts from <code>seed_demo.sql</code> with real Supabase password auth and RLS. Disabled outside loopback.</p>
            </div>
          )}
        </>
      ) : (
        <form className="auth-card grievance-form" onSubmit={(event) => void confirmAge(event)}>
          <div className="auth-account"><span className="auth-account-icon"><ShieldCheck size={18} /></span><div><strong>Signed in</strong><span>{user.email}</span></div></div>
          {profile?.adult_confirmed_at ? (
            <div className="success-note" role="status">Your age confirmation is saved.</div>
          ) : (
            <>
              <label className="adult-confirmation">
                <input type="checkbox" checked={adultConfirmed} onChange={(event) => setAdultConfirmed(event.target.checked)} />
                <span>I confirm that I am 18 years of age or older.</span>
              </label>
              <button className="primary-button" type="submit" disabled={!adultConfirmed || working}>
                {working ? 'Saving…' : 'Confirm and continue'}
              </button>
              <p className="fine-print">This is an age attestation, not identity or age verification. We store the confirmation timestamp, not your date of birth.</p>
            </>
          )}
          <button className="quiet-button" type="button" onClick={() => void handleSignOut()} disabled={working}>Sign out</button>
        </form>
      )}
      <Link className="text-button auth-back" to="/feed">Back to public feed</Link>
    </section>
  )
}
