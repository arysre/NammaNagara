import { useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import { FilePlus2, Map, MessageSquareText, Shield, UserRound, X } from 'lucide-react'
import { useApp } from '../context/AppContext'

export default function Sidebar({
  onPost,
  mobileOpen,
  closeMobile,
}: {
  onPost: () => void
  mobileOpen: boolean
  closeMobile: () => void
}) {
  const { user, profile, signOut, setAuthError } = useApp()
  useEffect(() => {
    if (!mobileOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMobile()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [closeMobile, mobileOpen])
  const links = [
    { to: '/feed', label: 'Community feed', icon: MessageSquareText },
    { to: '/map', label: 'Issue map', icon: Map },
    { to: '/profile', label: 'My reports', icon: UserRound },
    ...(profile?.role === 'admin' ? [{ to: '/admin', label: 'Admin review', icon: Shield }] : []),
  ]
  return (
    <>
      {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={closeMobile} />}
      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <NavLink to="/" className="brand-mark" aria-label="NammaNagara home">N</NavLink>
          <div><strong>NammaNagara</strong><span>Bengaluru civic reports</span></div>
          <button className="icon-button sidebar-close" aria-label="Close menu" onClick={closeMobile}><X size={17} /></button>
        </div>
        <nav className="side-nav" aria-label="Main navigation">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} onClick={closeMobile} className={({ isActive }) => `nav-link ${isActive ? 'nav-active' : ''}`}>
              <Icon size={17} strokeWidth={1.7} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <button className="primary-button post-button" onClick={onPost}><FilePlus2 size={16} />Post a complaint</button>
        <div className="sidebar-bottom">
          {user
            ? <button className="employee-session-button" onClick={() => void signOut().catch((error: unknown) => setAuthError(error instanceof Error ? error.message : 'Could not sign out.'))}>Sign out</button>
            : <NavLink to="/auth" onClick={closeMobile}>Sign in</NavLink>}
          <NavLink to="/privacy" onClick={closeMobile}>Privacy notice</NavLink>
          <a href="#about" onClick={(event) => {
            event.preventDefault()
            document.querySelector<HTMLDialogElement>('#about-modal')?.showModal()
          }}>About this project</a>
          <small>Independent service. Not connected to a government system.</small>
        </div>
      </aside>
    </>
  )
}
