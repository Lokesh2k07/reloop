import { useState } from 'react'
import { CheckCircle2, Handshake, Camera, Sparkles } from 'lucide-react'
import { getCategoryMeta, haversineKm, makeDemoPhotoDataUrl } from '../constants'
import LoopTracker from './LoopTracker'

export default function CollectorView({ userLocation, pickups, onPickupUpdated }) {
  const [busyId, setBusyId] = useState(null)
  const [codes, setCodes] = useState({})
  const [photos, setPhotos] = useState({})
  const [errors, setErrors] = useState({})

  const handleClaim = async (pickupId) => {
    setBusyId(pickupId)
    setErrors((e) => ({ ...e, [pickupId]: '' }))
    try {
      const res = await fetch(`/api/pickups/${pickupId}/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ collector_name: 'Local Recycler' }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.detail || 'Claim failed')
      }
      const data = await res.json()
      onPickupUpdated(data.pickup)
    } catch (err) {
      setErrors((e) => ({ ...e, [pickupId]: err.message }))
    } finally {
      setBusyId(null)
    }
  }

  const handlePhotoUpload = (pickupId, e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      setPhotos((p) => ({ ...p, [pickupId]: reader.result }))
    }
    reader.readAsDataURL(file)
  }

  const handleDemoHandoverPhoto = (pickupId) => {
    const demoImg = makeDemoPhotoDataUrl('🤝', 'Verified Handover Proof')
    setPhotos((p) => ({ ...p, [pickupId]: demoImg }))
  }

  const handleVerify = async (pickupId) => {
    const code = (codes[pickupId] || '').trim()
    const photo = photos[pickupId]
    if (code.length !== 4) {
      setErrors((e) => ({ ...e, [pickupId]: 'Enter the 4-digit code from the citizen.' }))
      return
    }
    if (!photo) {
      setErrors((e) => ({ ...e, [pickupId]: 'Attach a handover photo first.' }))
      return
    }

    setBusyId(pickupId)
    setErrors((e) => ({ ...e, [pickupId]: '' }))
    try {
      const res = await fetch(`/api/pickups/${pickupId}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          handover_photo_data: photo,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.detail || 'Verification failed')
      }
      const data = await res.json()
      onPickupUpdated(data.pickup, data.impact)
    } catch (err) {
      setErrors((e) => ({ ...e, [pickupId]: err.message }))
    } finally {
      setBusyId(null)
    }
  }

  const ordered = [...pickups].sort((a, b) => {
    const rank = { Claimed: 0, Snapped: 1, Verified: 2 }
    return (rank[a.status] ?? 9) - (rank[b.status] ?? 9)
  })

  return (
    <div className="space-y-4 pb-8">
      <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-4 shadow-[4px_4px_0px_#1C1917] flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-bold">Collector Queue</h2>
          <p className="text-xs text-stone-600">
            Claim a pickup, then verify with Citizen&apos;s 4-digit code + photo.
          </p>
        </div>
        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#1C1917] text-[#FAF6F0]">
          Collector
        </span>
      </div>

      {ordered.map((p) => {
        const meta = getCategoryMeta(p.category)
        const distKm = userLocation
          ? haversineKm(userLocation.lat, userLocation.lng, p.lat, p.lng).toFixed(2)
          : '—'

        return (
          <div
            key={p.id}
            className="bg-white border-2 border-[#1C1917] rounded-2xl p-4 shadow-[3px_3px_0px_#1C1917] space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${meta.color}`}>
                  {meta.emoji} {meta.label} · {p.weight_kg} kg
                </span>
                {p.is_sample && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-stone-200 text-stone-700">
                    Sample Data
                  </span>
                )}
              </div>
              <span className="text-xs font-mono font-bold text-stone-500">
                {distKm} km · {p.id}
              </span>
            </div>

            <LoopTracker status={p.status} />

            <p className="text-xs text-stone-700">{p.prep_tip}</p>

            {p.status === 'Snapped' && (
              <button
                type="button"
                disabled={busyId === p.id}
                onClick={() => handleClaim(p.id)}
                className="w-full min-h-[48px] flex items-center justify-center gap-2 bg-[#1C1917] text-[#FAF6F0] font-bold rounded-xl px-4 py-2.5 active:scale-[0.99]"
              >
                <Handshake className="w-5 h-5" />
                <span>{busyId === p.id ? 'Claiming...' : 'Claim Pickup'}</span>
              </button>
            )}

            {p.status === 'Claimed' && (
              <div className="bg-[#FAF6F0] border-2 border-[#D97706] rounded-xl p-3 space-y-2.5">
                <div className="text-xs font-bold text-[#1C1917]">
                  Two-Key Handover Verification
                </div>
                {p.is_sample && (
                  <div className="text-[11px] text-stone-600">
                    Sample Data code for testing: <strong className="font-mono">{p.handover_code}</strong>
                  </div>
                )}

                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="Enter 4-digit code"
                  value={codes[p.id] || ''}
                  onChange={(e) =>
                    setCodes((c) => ({ ...c, [p.id]: e.target.value.replace(/\D/g, '') }))
                  }
                  className="w-full min-h-[48px] px-3 py-2 text-center font-mono text-2xl font-extrabold tracking-widest border-2 border-[#1C1917] rounded-xl bg-white"
                />

                <div className="grid grid-cols-2 gap-2">
                  <label className="min-h-[48px] flex items-center justify-center gap-1.5 bg-white border-2 border-[#1C1917] rounded-xl px-2 py-2 text-xs font-bold cursor-pointer">
                    <Camera className="w-4 h-4" />
                    <span>{photos[p.id] ? 'Retake Photo' : 'Handover Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => handlePhotoUpload(p.id, e)}
                      className="hidden"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => handleDemoHandoverPhoto(p.id)}
                    className="min-h-[48px] flex items-center justify-center gap-1.5 bg-amber-100 border-2 border-amber-400 text-amber-950 rounded-xl px-2 py-2 text-xs font-bold"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Demo Photo</span>
                  </button>
                </div>

                {photos[p.id] && (
                  <img
                    src={photos[p.id]}
                    alt="Handover proof"
                    className="w-full h-28 object-cover rounded-lg border border-stone-300"
                  />
                )}

                <button
                  type="button"
                  disabled={busyId === p.id}
                  onClick={() => handleVerify(p.id)}
                  className="w-full min-h-[50px] flex items-center justify-center gap-2 bg-emerald-700 text-white font-bold rounded-xl px-4 py-2.5 border-2 border-[#1C1917]"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  <span>{busyId === p.id ? 'Verifying...' : 'Verify Handover & Update Impact'}</span>
                </button>
              </div>
            )}

            {p.status === 'Verified' && (
              <div className="bg-emerald-100 border border-emerald-400 rounded-xl p-2.5 text-xs font-bold text-emerald-950">
                ✓ Verified · {p.weight_kg} kg counted in Impact
              </div>
            )}

            {errors[p.id] && (
              <p className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-300 rounded-lg p-2">
                {errors[p.id]}
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}
