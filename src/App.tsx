import type { Report } from './types'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { FilePlus2, Map, MessageSquareText, Shield, UserRound } from 'lucide-react'
import Sidebar from './components/Sidebar'
import Topbar from './components/Topbar'
import Filters from './components/Filters'
import { AboutDialog } from './components/UtilityModal'
import GrievanceModal from './components/GrievanceModal'
import DetailModal from './components/DetailModal'
import Chatbot from './components/Chatbot'
import { useApp } from './context/AppContext'

const FeedPage = lazy(() => import('./screens/FeedPage'))
const MapPage = lazy(() => import('./screens/MapPage'))
const ProfilePage = lazy(() => import('./screens/ProfilePage'))
const AuthPage = lazy(() => import('./screens/AuthPage'))
const AdminPage = lazy(() => import('./screens/AdminPage'))
const HomePage = lazy(() => import('./screens/HomePage'))
const PrivacyPage = lazy(() => import('./screens/PrivacyPage'))

export default function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user, profile, authReady, isConfigured, authError, feedError, fetchComplaintDetail } = useApp()
  const [showGrievance, setShowGrievance] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [activePost, setActivePost] = useState<Report | null>(null)
  const [detailError, setDetailError] = useState('')
  const usesFilters = location.pathname === '/feed'
  const isLanding = location.pathname === '/'

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    setMobileOpen(false)
    setShowFilters(false)
  }, [location.pathname])

  useEffect(() => {
    let active = true
    const postId = searchParams.get('post')
    setActivePost(null)
    setDetailError('')
    if (!postId) return
    void fetchComplaintDetail(postId).then((report) => {
      if (active) setActivePost(report)
    }).catch((error: unknown) => {
      if (active) setDetailError(error instanceof Error ? error.message : 'Could not load this complaint.')
    })
    return () => { active = false }
  }, [fetchComplaintDetail, searchParams, user?.id])

  const openPost = (post: Report) => setSearchParams((current) => {
    const next = new URLSearchParams(current)
    next.set('post', post.id)
    return next
  })

  const closePost = () => {
    setActivePost(null)
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('post')
      return next
    }, { replace: true })
  }

  const beginPost = () => {
    if (!user || !profile?.adult_confirmed_at) {
      const next = `${location.pathname}${location.search}`
      navigate(`/auth?next=${encodeURIComponent(next || '/feed')}`)
      return
    }
    setShowGrievance(true)
  }

  const openCurrentPost = (post: Report) => {
    openPost(post)
  }

  if (isLanding) {
    return (
      <div className="landing-shell">
        {detailError && <div className="form-error landing-detail-error" role="alert">{detailError}</div>}
        <Suspense fallback={<div className="screen-loading" role="status">Loading NammaNagara…</div>}>
          <HomePage onPost={beginPost} />
        </Suspense>
        <Chatbot />
        <AboutDialog />
        {showGrievance && <GrievanceModal onClose={() => setShowGrievance(false)} />}
        {activePost && <DetailModal post={activePost} onClose={closePost} />}
      </div>
    )
  }

  return (
    <div className="app-shell dashboard-shell">
      <Sidebar onPost={beginPost} mobileOpen={mobileOpen} closeMobile={() => setMobileOpen(false)} />
      <div className="main-column">
        <Topbar onMenu={() => setMobileOpen(true)} />
        <div className={`content-layout ${usesFilters ? '' : 'content-no-filters'}`}>
          <main className="main-content">
            {!authReady && <div className="screen-loading" role="status">Connecting account…</div>}
            {!isConfigured && <div className="form-error setup-warning" role="alert">{feedError}</div>}
            {isConfigured && detailError && <div className="form-error" role="alert">{detailError}</div>}
            <Suspense fallback={<div className="screen-loading" role="status">Loading this screen…</div>}>
              <Routes>
                <Route path="/" element={<HomePage onPost={beginPost} />} />
                <Route path="/feed" element={<FeedPage onOpenPost={openCurrentPost} onPost={beginPost} onFilters={() => setShowFilters(true)} />} />
                <Route path="/map" element={<MapPage onOpenPost={openCurrentPost} />} />
                <Route path="/profile" element={<ProfilePage onOpenPost={openCurrentPost} />} />
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/admin" element={!authReady
                  ? <div className="screen-loading" role="status">Connecting account…</div>
                  : !user
                    ? <Navigate to="/auth?next=%2Fadmin" replace />
                    : !profile && !authError
                      ? <div className="screen-loading" role="status">Loading account…</div>
                      : profile?.role === 'admin'
                        ? <AdminPage />
                        : <Navigate to="/feed" replace />} />
                <Route path="*" element={<Navigate to="/feed" replace />} />
              </Routes>
            </Suspense>
          </main>
          {usesFilters && <Filters drawerOpen={showFilters} onClose={() => setShowFilters(false)} />}
          {!usesFilters && <aside className="context-panel">
            <span className="eyebrow">Service note</span>
            <h2>Independent civic reports</h2>
            <p>Reports on this site are community submissions. There is no government integration or guarantee of official response.</p>
            <button className="quiet-button" onClick={() => navigate('/feed')}><MessageSquareText size={15} />Back to feed</button>
            <p className="context-disclaimer">Ward assignment remains unavailable until official ward boundaries are provided.</p>
          </aside>}
        </div>
      </div>
      <nav className="mobile-tabbar" aria-label="Mobile navigation">
        <button className="mobile-tab" onClick={() => navigate('/feed')}><MessageSquareText size={18} /><span>Feed</span></button>
        <button className="mobile-tab" onClick={() => navigate('/map')}><Map size={18} /><span>Map</span></button>
        <button className="mobile-tab mobile-create" onClick={beginPost}><FilePlus2 size={18} /><span>Post</span></button>
        <button className="mobile-tab" onClick={() => navigate('/profile')}><UserRound size={18} /><span>My reports</span></button>
        {profile?.role === 'admin' && <button className="mobile-tab" onClick={() => navigate('/admin')}><Shield size={18} /><span>Admin</span></button>}
      </nav>
      <Chatbot />
      <AboutDialog />
      {showGrievance && <GrievanceModal onClose={() => setShowGrievance(false)} />}
      {activePost && <DetailModal post={activePost} onClose={closePost} />}
    </div>
  )
}
