import { useState } from 'react'
import { MapContainer, Marker, Popup, TileLayer, CircleMarker } from 'react-leaflet'
import L from 'leaflet'
import { AlertTriangle, MapPin, Navigation } from 'lucide-react'
import { CATEGORIES, getCategoryMeta, haversineKm } from '../constants'

const userIcon = new L.DivIcon({
  className: 'user-pin',
  html: '<div style="width:18px;height:18px;border-radius:9999px;background:#1C1917;border:3px solid #FAF6F0;box-shadow:0 0 0 3px #D97706"></div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
})

const dropoffIcon = new L.DivIcon({
  className: 'dropoff-pin',
  html: '<div style="width:24px;height:24px;border-radius:6px;background:#0F766E;color:#fff;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;border:2px solid #1C1917">♻</div>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
})

function makePickupIcon(pickup) {
  const bg =
    pickup.status === 'Verified'
      ? '#059669'
      : pickup.near_drain
      ? '#E11D48'
      : pickup.status === 'Claimed'
      ? '#D97706'
      : '#292524'
  const emoji = getCategoryMeta(pickup.category).emoji
  return new L.DivIcon({
    className: 'pickup-pin',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:${bg};color:#fff;font-size:14px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.4)">${emoji}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  })
}

export default function CircularMap({ userLocation, pickups, dropoffs }) {
  const [materialFilter, setMaterialFilter] = useState('all')

  const filteredPickups =
    materialFilter === 'all'
      ? pickups
      : pickups.filter((p) => p.category === materialFilter)

  const matchedDropoffs = dropoffs
    .filter((d) =>
      materialFilter === 'all' ? true : d.accepted_materials.includes(materialFilter)
    )
    .map((d) => ({
      ...d,
      distKm: haversineKm(userLocation.lat, userLocation.lng, d.lat, d.lng),
    }))
    .sort((a, b) => a.distKm - b.distKm)

  const hotspotCount = pickups.filter(
    (p) => p.near_drain && p.status !== 'Verified'
  ).length

  return (
    <div className="space-y-4 pb-8">
      <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-3.5 shadow-[4px_4px_0px_#1C1917] space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold">Circular Map</h2>
            <p className="text-xs text-stone-600">
              Pickups &amp; drop-offs matched by material and distance
            </p>
          </div>
          {hotspotCount > 0 && (
            <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-rose-100 text-rose-900 border border-rose-400">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{hotspotCount} Drain Hotspot{hotspotCount > 1 ? 's' : ''}</span>
            </span>
          )}
        </div>

        {/* Material Filter Chips */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setMaterialFilter('all')}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border ${
              materialFilter === 'all'
                ? 'bg-[#1C1917] text-white border-[#1C1917]'
                : 'bg-[#FAF6F0] text-stone-800 border-stone-300'
            }`}
          >
            All Materials
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setMaterialFilter(c.id)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border ${
                materialFilter === c.id
                  ? 'bg-[#1C1917] text-white border-[#1C1917]'
                  : 'bg-[#FAF6F0] text-stone-800 border-stone-300'
              }`}
            >
              {c.emoji} {c.label}
            </button>
          ))}
        </div>

        {/* Leaflet Map */}
        <div className="h-72 w-full rounded-xl overflow-hidden border-2 border-[#1C1917]">
          <MapContainer
            center={[userLocation.lat, userLocation.lng]}
            zoom={14}
            className="h-full w-full"
          >
            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <Marker position={[userLocation.lat, userLocation.lng]} icon={userIcon}>
              <Popup>
                <strong>Your Selected Center</strong>
              </Popup>
            </Marker>

            {filteredPickups.map((p) => (
              <div key={p.id}>
                {p.near_drain && p.status !== 'Verified' && (
                  <CircleMarker
                    center={[p.lat, p.lng]}
                    radius={18}
                    pathOptions={{ color: '#E11D48', fillColor: '#E11D48', fillOpacity: 0.25 }}
                  />
                )}
                <Marker position={[p.lat, p.lng]} icon={makePickupIcon(p)}>
                  <Popup>
                    <div className="text-xs space-y-1">
                      <div className="font-bold">
                        {getCategoryMeta(p.category).emoji} {getCategoryMeta(p.category).label} · {p.weight_kg} kg
                      </div>
                      <div>Status: <strong>{p.status}</strong></div>
                      {p.near_drain && (
                        <div className="text-rose-700 font-bold">Drain Guard: Flood-Risk Hotspot</div>
                      )}
                      {p.is_sample && <div className="text-stone-500">Sample Data</div>}
                    </div>
                  </Popup>
                </Marker>
              </div>
            ))}

            {matchedDropoffs.map((d) => (
              <Marker key={d.id} position={[d.lat, d.lng]} icon={dropoffIcon}>
                <Popup>
                  <div className="text-xs space-y-1">
                    <div className="font-bold">{d.name}</div>
                    <div>Type: {d.kind}</div>
                    <div>Accepts: {d.accepted_materials.join(', ')}</div>
                    <div className="font-semibold">{d.distKm.toFixed(2)} km away</div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>

        <div className="flex flex-wrap gap-2 text-[11px] font-semibold text-stone-700">
          <span>⬛ Snapped</span>
          <span>🟧 Claimed</span>
          <span>🟩 Verified</span>
          <span className="text-rose-700">🔴 Drain Hotspot</span>
          <span className="text-teal-800">♻ Drop-off (Sample Data)</span>
        </div>
      </div>

      {/* Matched Drop-Off Points List */}
      <section className="space-y-2.5">
        <h3 className="font-display text-base font-bold px-1 flex items-center gap-1.5">
          <Navigation className="w-4 h-4 text-[#0F766E]" />
          <span>Matched Drop-Off Points ({matchedDropoffs.length})</span>
        </h3>
        {matchedDropoffs.map((d) => (
          <div
            key={d.id}
            className="bg-white border-2 border-[#1C1917] rounded-2xl p-3.5 shadow-[3px_3px_0px_#1C1917] flex items-center justify-between gap-2"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-bold text-sm">{d.name}</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-900 border border-teal-300">
                  {d.kind}
                </span>
              </div>
              <div className="text-xs text-stone-600">
                Accepts: {d.accepted_materials.join(', ')}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono text-sm font-extrabold text-[#1C1917]">
                {d.distKm.toFixed(2)} km
              </div>
              <div className="text-[10px] text-stone-500 flex items-center justify-end gap-0.5">
                <MapPin className="w-3 h-3" />
                <span>Sample</span>
              </div>
            </div>
          </div>
        ))}
      </section>
    </div>
  )
}
