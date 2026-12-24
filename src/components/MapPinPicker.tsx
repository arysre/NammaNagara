import type { Coordinates } from '../types'
import { divIcon } from 'leaflet'
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

const pinIcon = divIcon({
  className: 'issue-marker-wrap',
  html: '<span class="issue-marker issue-marker-selected"></span>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
})

function MapClick({ onPick }: { onPick: (coordinates: Coordinates) => void }) {
  useMapEvents({
    click(event) {
      onPick([event.latlng.lat, event.latlng.lng])
    },
  })
  return null
}

export default function MapPinPicker({
  coordinates,
  onPick,
}: {
  coordinates: Coordinates | null
  onPick: (coordinates: Coordinates) => void
}) {
  return (
    <div className="pin-picker">
      <MapContainer center={[12.9716, 77.5946]} zoom={11} scrollWheelZoom className="leaflet-map">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapClick onPick={onPick} />
        {coordinates && <Marker position={coordinates} icon={pinIcon} />}
      </MapContainer>
    </div>
  )
}
