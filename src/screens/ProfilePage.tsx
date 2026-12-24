import type { OpenReport, Report } from '../types'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { deleteAccount, fetchMyComplaints } from '../lib/civicApi'
import { useApp } from '../context/AppContext'
import PostCard from '../components/PostCard'

export default function ProfilePage({ onOpenPost }: { onOpenPost: OpenReport }) {
  const { user, profile, authReady, postsVersion, signOut } = useApp()
  const navigate = useNavigate()
  const [posts, setPosts] = useState<Report[]>([])
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    if (!user) {
      setPosts([])
      return
    }
    setLoading(true)
    setError('')
    void fetchMyComplaints().then((items) => {
      if (active) setPosts(items)
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load your reports.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [user?.id, postsVersion])

  const handleDeleteAccount = async () => {
    if (!window.confirm('Delete your account, your reports, and their photos? This cannot be undone.')) return
    setDeleting(true)
    setError('')
    try {
      await deleteAccount()
      try {
        await signOut()
      } catch {
        // The account is already gone; signing out is best-effort cleanup.
      }
      navigate('/', { replace: true })
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Could not delete your account.')
    } finally {
      setDeleting(false)
    }
  }

  if (!authReady) return <section className="screen-column"><div className="screen-loading" role="status">Loading account…</div></section>

  if (!user) {
    return (
      <section className="screen-column">
        <div className="page-heading"><span className="eyebrow">Resident account</span><h1>Your reports</h1><p>Sign in to see the complaints you have submitted.</p></div>
        <Link className="primary-button" to="/auth">Sign in</Link>
      </section>
    )
  }

  return (
    <section className="screen-column">
      <div className="profile-header">
        <span className="profile-avatar">{profile?.display_name.trim().slice(0, 1).toUpperCase() || 'R'}</span>
        <div>
          <span className="eyebrow">Private account details</span>
          <h1>{profile?.display_name || 'Resident'}</h1>
          <p>{user.email}</p>
        </div>
      </div>
      {!profile?.adult_confirmed_at && <div className="moderation-state">Age confirmation is required to submit complaints. <Link to="/auth">Confirm that you are 18 or older</Link>.</div>}
      <div className="profile-tabs"><span>My reports <b>{posts.length}</b></span></div>
      <h2 className="section-title">Submitted complaints</h2>
      {error && <div className="form-error" role="alert">{error}</div>}
      {loading && <div className="screen-loading" role="status">Loading your complaints…</div>}
      {!loading && posts.length > 0 && <div className="post-list">{posts.map((post) => <PostCard key={post.id} post={post} onOpen={onOpenPost} />)}</div>}
      {!loading && !posts.length && !error && <div className="empty-state compact-empty"><h2>No complaints yet</h2><p>Your submitted complaints will appear here, including reports still in moderation.</p></div>}
      <section className="account-data">
        <h2 className="section-title">Account and data</h2>
        <p>You can delete your account, your reports and their photos at any time. <Link to="/privacy">Read the privacy notice</Link>.</p>
        <button className="quiet-button" onClick={() => void handleDeleteAccount()} disabled={deleting}>{deleting ? 'Deleting account…' : 'Delete my account'}</button>
      </section>
    </section>
  )
}
