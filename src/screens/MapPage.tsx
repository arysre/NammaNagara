import type { OpenReport, Report } from '../types'
import { divIcon } from 'leaflet'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import { fetchMapComplaints } from '../lib/civicApi'
import PostCard, { statusLabel } from '../components/PostCard'
import 'leaflet/dist/leaflet.css'

const statusColors: Record<Report['status'], string> = {
  open: '#b16b53',
  acknowledged: '#778e78',
  in_progress: '#ad8c55',
  resolved: '#8495a0',
  rejected: '#777972',
}

function markerIcon(status: Report['status']) {
  return divIcon({
    className: 'issue-marker-wrap',
    html: `<span class="issue-marker" style="--marker-color:${statusColors[status]}"></span>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  })
}

function ResizeMap() {
  const map = useMap()
  useEffect(() => {
    const timer = window.setTimeout(() => map.invalidateSize(), 120)
    return () => window.clearTimeout(timer)
  }, [map])
  return null
}

export default function MapPage({ onOpenPost }: { onOpenPost: OpenReport }) {
  const { isConfigured, debouncedFilters, wards, postsVersion, user } = useApp()
  const [mapPosts, setMapPosts] = useState<Report[]>([])
  const [mapTotal, setMapTotal] = useState(0)
  const [truncated, setTruncated] = useState(false)
  const [loading, setLoading] = useState(false)
  const [mapError, setMapError] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  useEffect(() => {
    if (!isConfigured) {
      setMapPosts([])
      setMapTotal(0)
      setTruncated(false)
      setMapError('')
      return
    }
    let active = true
    setLoading(true)
    setMapError('')
    void fetchMapComplaints(debouncedFilters).then((result) => {
      if (!active) return
      setMapPosts(result.items)
      setMapTotal(result.total)
      setTruncated(result.truncated)
    }).catch((error: unknown) => {
      if (active) setMapError(error instanceof Error ? error.message : 'Could not load complaints for the map.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [debouncedFilters, isConfigured, postsVersion, user?.id])

  const selected = useMemo(() => mapPosts.find((post) => post.id === selectedId), [mapPosts, selectedId])

  return (
    <section className="screen-column map-screen">
      <div className="page-heading">
        <span className="eyebrow">Bengaluru · OpenStreetMap</span>
        <h1>Issue map</h1>
        <p>Markers show complaint locations recorded by residents. They do not indicate official validation or response.</p>
      </div>
      <div className="map-legend">
        {Object.keys(statusColors).map((status) => (
          <span key={status}><i className={`status-${status.replaceAll('_', '-')}`} />{statusLabel(status as Report['status'])}</span>
        ))}
      </div>
      {!wards.length && <p className="map-data-note">Official ward GeoJSON is not loaded. Ward names and automatic ward assignment are unavailable.</p>}
      {isConfigured && mapError && <div className="form-error" role="alert">{mapError}</div>}
      <div className="map-wrapper">
        <MapContainer center={[12.9716, 77.5946]} zoom={11} scrollWheelZoom className="leaflet-map">
          <ResizeMap />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {mapPosts.map((post) => (
            <Marker key={post.id} position={post.coordinates} icon={markerIcon(post.status)} eventHandlers={{ click: () => setSelectedId(post.id) }}>
              <Popup>
                <strong>{post.title}</strong><br />
                {post.wardName || 'Ward not assigned'} · {statusLabel(post.status)}<br />
                <button className="map-popup-button" onClick={() => onOpenPost(post)}>Open complaint</button>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
      {loading && <p className="map-data-note" role="status">Loading complaints…</p>}
      {truncated && <p className="map-data-note" role="status">Showing the {mapPosts.length} most recent of {mapTotal} matching complaints. Narrow filters to view older pins.</p>}
      {selected && <div className="map-selected"><button className="text-button map-selected-close" onClick={() => setSelectedId(null)}>Close</button><PostCard post={selected} onOpen={onOpenPost} /></div>}
      {!mapPosts.length && !loading && <div className="map-empty">No public complaints match the current filters.</div>}
      <p className="fine-print">Ward filter: {debouncedFilters.ward === 'all' ? 'all wards' : wards.find((ward) => ward.id === debouncedFilters.ward)?.name || 'selected ward'}.</p>
    </section>
  )
}
