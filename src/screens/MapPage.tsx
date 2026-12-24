import type { OpenReport, Report } from '../types'
import { divIcon } from 'leaflet'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import PostCard from '../components/PostCard'
import { statusLabel } from '../components/PostCard'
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
  const { posts, loading, feedError, filters, wards, hasMore, loadMore } = useApp()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = useMemo(() => posts.find((post) => post.id === selectedId), [posts, selectedId])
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
      {feedError && <div className="form-error" role="alert">{feedError}</div>}
      <div className="map-wrapper">
        <MapContainer center={[12.9716, 77.5946]} zoom={11} scrollWheelZoom className="leaflet-map">
          <ResizeMap />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {posts.map((post) => (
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
      {hasMore && <div className="pagination-actions"><button className="quiet-button" onClick={() => void loadMore()} disabled={loading}>{loading ? 'Loading…' : 'Load more complaints'}</button></div>}
      {selected && <div className="map-selected"><button className="text-button map-selected-close" onClick={() => setSelectedId(null)}>Close</button><PostCard post={selected} onOpen={onOpenPost} /></div>}
      {!posts.length && !loading && <div className="map-empty">No public complaints match the current filters.</div>}
      <p className="fine-print">Ward filter: {filters.ward === 'all' ? 'all wards' : wards.find((ward) => ward.id === filters.ward)?.name || 'selected ward'}.</p>
    </section>
  )
}
