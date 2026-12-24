import type { FormEvent } from 'react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Mail, ShieldCheck } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { getAuthRedirectUrl, supabase } from '../lib/supabase'

export default function AuthPage() {
  const { user, profile, authReady, authError, setAuthError, confirmAdult, signOut } = useApp()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [emailSent, setEmailSent] = useState(false)
  const [adultConfirmed, setAdultConfirmed] = useState(false)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const [code, setCode] = useState('')
  const [googleEnabled, setGoogleEnabled] = useState<boolean | null>(null)
  const next = searchParams.get('next')
  const returnTo = next?.startsWith('/') && !next.startsWith('//') ? next : '/feed'
  const callbackErrorCode = searchParams.get('error_code')
  const callbackErrorDescription = searchParams.get('error_description') || searchParams.get('error')
  const callbackError = callbackErrorCode === 'otp_expired'
    ? 'That sign-in link has expired or was already used. Request a new link below.'
    : callbackErrorDescription
      ? `Sign-in failed: ${callbackErrorDescription}`
      : ''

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
      setError('Supabase is not configured for this deployment.')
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

  const sendEmailLink = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!supabase) {
      setError('Supabase is not configured for this deployment.')
      return
    }
    setWorking(true)
    setError('')
    const { error: authRequestError } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: getAuthRedirectUrl(returnTo) },
    })
    if (authRequestError) setError(authRequestError.message)
    else setEmailSent(true)
    setWorking(false)
  }

  const verifyEmailCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!supabase) {
      setError('Supabase is not configured for this deployment.')
      return
    }
    setWorking(true)
    setError('')
    const { error: verifyError } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: 'email',
    })
    if (verifyError) setError(verifyError.message)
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
      setEmailSent(false)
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
        <div className="auth-card">
          {googleEnabled !== false && (
            <>
              <button className="quiet-button auth-google" onClick={() => void signInWithGoogle()} disabled={working || !supabase}>
                Continue with Google
              </button>
              <div className="auth-divider"><span>or use email</span></div>
            </>
          )}
          {emailSent ? (
            <form className="grievance-form" onSubmit={(event) => void verifyEmailCode(event)}>
              <div className="success-note" role="status"><Mail size={15} />Check {email} for your sign-in link or code.</div>
              <label className="form-field">
                <span>One-time code (if your email shows one)</span>
                <input inputMode="numeric" autoComplete="one-time-code" maxLength={12} value={code} onChange={(event) => setCode(event.target.value)} />
              </label>
              <button className="primary-button" type="submit" disabled={working || !code.trim()}>Verify code</button>
              <button className="quiet-button" type="button" onClick={() => { setEmailSent(false); setCode('') }} disabled={working}>Use a different email</button>
            </form>
          ) : (
            <form className="grievance-form" onSubmit={(event) => void sendEmailLink(event)}>
              <label className="form-field">
                <span>Email address</span>
                <input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
              </label>
              <button className="primary-button" type="submit" disabled={working || !supabase}>
                {working ? 'Sending…' : 'Email me a sign-in link'}
              </button>
            </form>
          )}
          <p className="fine-print">Email access uses a one-time sign-in link. {googleEnabled === false ? 'Google sign-in is not enabled on this deployment, so use email.' : 'Google sign-in requires OAuth to be enabled in the Supabase dashboard.'}</p>
        </div>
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
