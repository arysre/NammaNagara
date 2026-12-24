import { Search, MapPin, Menu, UserRound } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'

export default function Topbar({ onMenu }: { onMenu: () => void }) {
  const { filters, setFilters, wards, user, profile } = useApp()
  const navigate = useNavigate()
  const initials = profile?.display_name.trim().slice(0, 1).toUpperCase() || <UserRound size={14} />
  return (
    <header className="topbar">
      <button className="icon-button mobile-menu-button" aria-label="Open navigation" onClick={onMenu}><Menu size={19} /></button>
      <label className="search-field">
        <Search size={16} />
        <input value={filters.query} onChange={(event) => setFilters((current) => ({ ...current, query: event.target.value }))} placeholder="Search complaint titles and descriptions" aria-label="Search complaints" />
        {filters.query && <button className="clear-search" onClick={() => setFilters((current) => ({ ...current, query: '' }))} aria-label="Clear search">×</button>}
      </label>
      <label className="location-select"><MapPin size={15} /><select aria-label="Select ward filter" value={filters.ward} onChange={(event) => setFilters((current) => ({ ...current, ward: event.target.value }))}><option value="all">{wards.length ? 'All wards' : 'Ward data unavailable'}</option>{wards.map((ward) => <option key={ward.id} value={ward.id}>{ward.name}</option>)}</select></label>
      <button className="profile-shortcut" onClick={() => navigate(user ? '/profile' : '/auth')} aria-label={user ? 'Open account' : 'Sign in'}>{initials}</button>
    </header>
  )
}
