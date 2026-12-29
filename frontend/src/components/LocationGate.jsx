import { useState } from 'react'
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import { MapPin, Navigation } from 'lucide-react'

// Fix default marker icon in Vite
const pinIcon = new L.DivIcon({
  className: 'custom-pin',
  html: '<div style="width:24px;height:24px;border-radius:9999px;background:#D97706;border:3px solid #1C1917;box-shadow:0 2px 6px rgba(0,0,0,0.4)"></div>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
})

function TapPicker({ onPick }) {
  useMapEvents({
    click(e) {
      onPick({ lat: e.latlng.lat, lng: e.latlng.lng })
    },
  })
  return null
}

export default function LocationGate({ onLocationConfirmed }) {
  const [statusMsg, setStatusMsg] = useState('')
  const [loadingGps, setLoadingGps] = useState(false)
  const [showMapPicker, setShowMapPicker] = useState(false)
  const [picked, setPicked] = useState({ lat: 20.5937, lng: 78.9629 })
  const [hasTapped, setHasTapped] = useState(false)

  const handleAskGps = () => {
    if (!navigator.geolocation) {
      setStatusMsg('GPS not supported on this browser. Please tap a point on the map.')
      setShowMapPicker(true)
      return
    }
    setLoadingGps(true)
    setStatusMsg('Requesting your location...')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLoadingGps(false)
        onLocationConfirmed({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          source: 'gps',
        })
      },
      () => {
        setLoadingGps(false)
        setStatusMsg('Location permission denied or unavailable. Tap anywhere on the map to set your neighborhood.')
        setShowMapPicker(true)
      },
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }

  return (
    <div className="p-4 space-y-4">
      <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-5 shadow-[4px_4px_0px_#1C1917]">
        <div className="flex items-center gap-2 text-[#D97706] font-bold text-sm uppercase tracking-wide mb-1">
          <MapPin className="w-4 h-4" />
          <span>Step 0 · Set Your Area</span>
        </div>
        <h2 className="font-display text-2xl font-bold text-[#1C1917]">
          Where is the waste loop?
        </h2>
        <p className="text-sm text-stone-600 mt-1">
          ReLoop centers the map on your location and generates clearly labelled <strong>Sample Data</strong> pickups &amp; drop-off points nearby.
        </p>

        <div className="mt-4 space-y-2.5">
          <button
            type="button"
            onClick={handleAskGps}
            disabled={loadingGps}
            className="w-full min-h-[52px] flex items-center justify-center gap-2 bg-[#1C1917] text-[#FAF6F0] font-bold rounded-xl px-4 py-3 active:scale-[0.99] disabled:opacity-60"
          >
            <Navigation className="w-5 h-5" />
            <span>{loadingGps ? 'Locating...' : 'Use My Current Location'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMapPicker(true)}
            className="w-full min-h-[48px] flex items-center justify-center gap-2 bg-[#FAF6F0] text-[#1C1917] border-2 border-[#1C1917] font-bold rounded-xl px-4 py-2.5"
          >
            <MapPin className="w-5 h-5" />
            <span>Tap a Point on the Map Instead</span>
          </button>
        </div>

        {statusMsg && (
          <p className="mt-3 text-xs font-medium text-amber-900 bg-amber-100 border border-amber-300 rounded-lg p-2.5">
            {statusMsg}
          </p>
        )}
      </div>

      {showMapPicker && (
        <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-3 shadow-[4px_4px_0px_#1C1917] space-y-3">
          <p className="text-xs font-semibold text-stone-700">
            Tap anywhere on the map to drop your pin:
          </p>
          <div className="h-64 w-full rounded-xl overflow-hidden border border-stone-300">
            <MapContainer
              center={[picked.lat, picked.lng]}
              zoom={5}
              className="h-full w-full"
            >
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <TapPicker
                onPick={(coords) => {
                  setPicked(coords)
                  setHasTapped(true)
                }}
              />
              {hasTapped && <Marker position={[picked.lat, picked.lng]} icon={pinIcon} />}
            </MapContainer>
          </div>
          <button
            type="button"
            disabled={!hasTapped}
            onClick={() =>
              onLocationConfirmed({
                lat: picked.lat,
                lng: picked.lng,
                source: 'map_tap',
              })
            }
            className="w-full min-h-[48px] bg-[#D97706] text-white font-bold rounded-xl px-4 py-3 disabled:opacity-40"
          >
            {hasTapped
              ? `Confirm Pin (${picked.lat.toFixed(4)}, ${picked.lng.toFixed(4)})`
              : 'Tap Map Above First'}
          </button>
        </div>
      )}
    </div>
  )
}
