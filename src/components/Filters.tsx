import type { CloseProps, FiltersState } from '../types'
import { useEffect } from 'react'
import { Filter, X } from 'lucide-react'
import { useApp } from '../context/AppContext'

function SelectFilter({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <label className="filter-field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  )
}

export function FilterFields() {
  const { filters, setFilters, categories, wards } = useApp()
  const update = (key: keyof FiltersState, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }))
  }
  return (
    <>
      <SelectFilter
        label="Ward"
        value={filters.ward}
        onChange={(value) => update('ward', value)}
        options={[
          { value: 'all', label: 'All wards' },
          ...wards.map((ward) => ({ value: ward.id, label: ward.name })),
        ]}
      />
      <SelectFilter
        label="Category"
        value={filters.category}
        onChange={(value) => update('category', value)}
        options={[
          { value: 'all', label: 'All categories' },
          ...categories.map((category) => ({ value: category.id, label: category.name })),
        ]}
      />
      <SelectFilter
        label="Status"
        value={filters.status}
        onChange={(value) => update('status', value)}
        options={[
          { value: 'all', label: 'All statuses' },
          { value: 'open', label: 'Open' },
          { value: 'acknowledged', label: 'Acknowledged' },
          { value: 'in_progress', label: 'In progress' },
          { value: 'resolved', label: 'Resolved' },
        ]}
      />
      <button className="text-button clear-filters" onClick={() => setFilters({ ward: 'all', category: 'all', status: 'all', query: '' })}>
        Reset filters
      </button>
    </>
  )
}

export default function Filters({ drawerOpen, onClose }: CloseProps & { drawerOpen: boolean }) {
  const { wards } = useApp()
  useEffect(() => {
    if (!drawerOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [drawerOpen, onClose])
  return (
    <>
      {drawerOpen && <button className="drawer-scrim" onClick={onClose} aria-label="Close filters" />}
      <aside className={`filters-panel ${drawerOpen ? 'filters-drawer-open' : ''}`}>
        <div className="filters-heading">
          <h2><Filter size={16} />Filters</h2>
          <button className="icon-button drawer-close" onClick={onClose} aria-label="Close filters"><X size={17} /></button>
        </div>
        <FilterFields />
        <p className="filter-note">
          {wards.length
            ? 'Ward boundaries and labels are provided from the configured official dataset.'
            : 'Official ward boundaries have not been loaded. Ward filters and automatic ward assignment will become available when the official GeoJSON is added.'}
        </p>
      </aside>
    </>
  )
}
