import { useState } from 'react'
import { Camera, CheckCircle2, AlertTriangle, Sparkles, PackagePlus, ShieldAlert } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import {
  CATEGORIES,
  DEMO_SAMPLES,
  WEIGHT_PRESETS,
  getCategoryMeta,
  makeDemoPhotoDataUrl,
  resizeImageToMax1024,
  saveCreatorToken,
} from '../constants'
import LoopTracker from './LoopTracker'
import RotClockBadge from './RotClockBadge'

export default function CitizenView({ userLocation, myPickups, onPickupCreated }) {
  const [photoData, setPhotoData] = useState(null)
  const [triage, setTriage] = useState(null)
  const [loadingTriage, setLoadingTriage] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState('')
  const [categoryConfirmed, setCategoryConfirmed] = useState(false)
  const [weightPreset, setWeightPreset] = useState('bag')
  const [weightKg, setWeightKg] = useState(2.0)
  const [nearDrain, setNearDrain] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const runTriage = async ({ imageBase64 = null, demoPreset = null }) => {
    setLoadingTriage(true)
    setErrorMsg('')
    setTriage(null)
    setSelectedCategory('')
    setCategoryConfirmed(false)

    try {
      const res = await fetch('/api/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_base64: imageBase64,
          demo_preset: demoPreset,
          force_demo: Boolean(demoPreset),
        }),
      })
      if (!res.ok) throw new Error('Triage failed')
      const data = await res.json()
      setTriage(data)
      if (!data.low_confidence && !data.ai_failed && data.category) {
        setSelectedCategory(data.category)
        setCategoryConfirmed(true)
      }
    } catch {
      setTriage({
        category: null,
        prep_tip: '',
        confidence: 0,
        low_confidence: true,
        ai_failed: true,
        mode: 'ai_failed',
        fallback_reason: 'Network error contacting AI triage.',
      })
    } finally {
      setLoadingTriage(false)
    }
  }

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const resized = await resizeImageToMax1024(file)
      setPhotoData(resized)
      runTriage({ imageBase64: resized })
    } catch {
      setErrorMsg('Could not process that image. Please try another photo.')
    }
  }

  const handleDemoSample = (sample) => {
    const preview = makeDemoPhotoDataUrl(sample.emoji, sample.label)
    setPhotoData(preview)
    runTriage({ demoPreset: sample.id })
  }

  const handlePostPickup = async () => {
    if (!selectedCategory || !categoryConfirmed) {
      setErrorMsg('Please choose the waste category first.')
      return
    }
    setSubmitting(true)
    setErrorMsg('')
    try {
      const res = await fetch('/api/pickups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: selectedCategory,
          prep_tip: triage?.prep_tip || 'Keep dry and separated from mixed trash.',
          ai_confidence: triage?.confidence ?? 0.0,
          user_confirmed_category: categoryConfirmed,
          weight_preset: weightPreset,
          weight_kg: Number(weightKg) || 1.0,
          lat: userLocation.lat,
          lng: userLocation.lng,
          near_drain: nearDrain,
          photo_data: photoData,
        }),
      })
      if (!res.ok) throw new Error('Failed to post pickup')
      const data = await res.json()
      if (data.creator_token) {
        saveCreatorToken(data.creator_token)
      }
      onPickupCreated(data.pickup)
      setPhotoData(null)
      setTriage(null)
      setSelectedCategory('')
      setCategoryConfirmed(false)
      setNearDrain(false)
    } catch {
      setErrorMsg('Failed to post pickup. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4 pb-8">
      {/* Snap-to-Action Card */}
      <section className="bg-white border-2 border-[#1C1917] rounded-2xl p-4 shadow-[4px_4px_0px_#1C1917] space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold">1. Snap Waste</h2>
            <p className="text-xs text-stone-600">Take a photo or test with Demo Mode</p>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
            Citizen
          </span>
        </div>

        <label className="w-full min-h-[56px] flex items-center justify-center gap-2.5 bg-[#1C1917] text-[#FAF6F0] font-bold rounded-xl px-4 py-3 cursor-pointer active:scale-[0.99]">
          <Camera className="w-5 h-5" />
          <span>{loadingTriage ? 'Analyzing Photo...' : 'Snap or Upload Photo'}</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {/* Demo Mode Bar */}
        <div className="bg-[#FAF6F0] border border-stone-300 rounded-xl p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-stone-700">
            <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
            <span>Demo Mode (Sample Photos &amp; Cached AI)</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {DEMO_SAMPLES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => handleDemoSample(s)}
                className="min-h-[48px] flex flex-col items-center justify-center p-1.5 bg-white border border-stone-300 rounded-lg hover:border-[#1C1917] text-center"
              >
                <span className="text-lg leading-none">{s.emoji}</span>
                <span className="text-[11px] font-semibold mt-1 leading-tight">{s.label}</span>
              </button>
            ))}
          </div>
        </div>

        {photoData && (
          <img
            src={photoData}
            alt="Snapped waste preview"
            className="w-full h-40 object-cover rounded-xl border border-stone-300"
          />
        )}

        {/* AI Triage Output */}
        {triage && (
          <div className="space-y-3 pt-1">
            <div
              className={`rounded-xl p-3 border-2 ${
                triage.ai_failed || triage.low_confidence
                  ? 'bg-rose-50 border-rose-500'
                  : 'bg-emerald-50 border-emerald-600'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold mb-1">
                <span className="uppercase tracking-wide">
                  {triage.ai_failed
                    ? 'AI Triage Unavailable'
                    : triage.mode === 'gemini'
                    ? 'Gemini Vision'
                    : 'Demo Mode Triage'}
                </span>
                {!triage.ai_failed && (
                  <span>Confidence: {Math.round(triage.confidence * 100)}%</span>
                )}
              </div>

              {triage.ai_failed ? (
                <div className="flex items-start gap-2 text-rose-900 text-sm font-semibold">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>
                    AI triage failed for this photo ({triage.fallback_reason || 'unavailable'}). Please choose the category manually below.
                  </span>
                </div>
              ) : triage.low_confidence ? (
                <div className="flex items-start gap-2 text-rose-900 text-sm font-semibold">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>
                    Low confidence ({Math.round(triage.confidence * 100)}%). Please choose the exact category below—ReLoop never guesses silently.
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-emerald-950 font-bold">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                  <span>
                    Detected: {getCategoryMeta(triage.category).emoji}{' '}
                    {getCategoryMeta(triage.category).label}
                  </span>
                </div>
              )}

              {!triage.ai_failed && triage.prep_tip && (
                <p className="text-xs text-stone-800 mt-2 bg-white/80 rounded-lg p-2 border border-stone-200">
                  <strong>Prep tip:</strong> {triage.prep_tip}
                </p>
              )}
            </div>

            {/* Category Confirm / Override */}
            <div>
              <p className="text-xs font-bold text-stone-700 mb-1.5">
                {triage.ai_failed || triage.low_confidence
                  ? '2. Choose Category (Required):'
                  : '2. Confirm or Change Category:'}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {CATEGORIES.map((cat) => {
                  const selected = selectedCategory === cat.id
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat.id)
                        setCategoryConfirmed(true)
                      }}
                      className={`min-h-[52px] flex flex-col items-center justify-center rounded-xl border-2 p-2 text-xs font-bold transition-all ${
                        selected
                          ? 'bg-[#1C1917] text-[#FAF6F0] border-[#1C1917] scale-[1.02]'
                          : 'bg-white text-[#1C1917] border-stone-300'
                      }`}
                    >
                      <span className="text-xl leading-none">{cat.emoji}</span>
                      <span className="mt-1">{cat.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Weight Presets */}
            <div>
              <p className="text-xs font-bold text-stone-700 mb-1.5">3. Estimate Weight:</p>
              <div className="grid grid-cols-3 gap-2">
                {WEIGHT_PRESETS.map((wp) => {
                  const active = weightPreset === wp.id
                  return (
                    <button
                      key={wp.id}
                      type="button"
                      onClick={() => {
                        setWeightPreset(wp.id)
                        setWeightKg(wp.kg)
                      }}
                      className={`min-h-[52px] rounded-xl border-2 p-2 text-center ${
                        active
                          ? 'bg-[#D97706] text-white border-[#1C1917] font-bold'
                          : 'bg-white text-[#1C1917] border-stone-300 font-semibold'
                      }`}
                    >
                      <div className="text-sm">{wp.label}</div>
                      <div className="text-[11px] opacity-85">{wp.hint}</div>
                    </button>
                  )
                })}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <label className="text-xs font-semibold text-stone-600" htmlFor="custom-kg">
                  Or exact kg:
                </label>
                <input
                  id="custom-kg"
                  type="number"
                  min="0.1"
                  max="500"
                  step="0.1"
                  value={weightKg}
                  onChange={(e) => {
                    setWeightPreset('custom')
                    setWeightKg(e.target.value)
                  }}
                  className="w-24 px-2.5 py-1.5 text-sm font-bold border-2 border-stone-300 rounded-lg bg-white"
                />
              </div>
            </div>

            {/* Drain Guard Flag */}
            <button
              type="button"
              onClick={() => setNearDrain((v) => !v)}
              className={`w-full min-h-[52px] flex items-center justify-between gap-2 rounded-xl border-2 px-3.5 py-2.5 text-left transition-all ${
                nearDrain
                  ? 'bg-rose-600 text-white border-[#1C1917]'
                  : 'bg-[#FAF6F0] text-[#1C1917] border-stone-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <div>
                  <div className="text-xs font-bold">Drain Guard · Near a drain / flood risk</div>
                  <div className={`text-[11px] ${nearDrain ? 'text-rose-100' : 'text-stone-600'}`}>
                    Jumps collector queue &amp; marks a flood-risk hotspot
                  </div>
                </div>
              </div>
              <span className="text-xs font-extrabold uppercase">
                {nearDrain ? 'ON' : 'OFF'}
              </span>
            </button>

            {errorMsg && (
              <p className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-300 rounded-lg p-2">
                {errorMsg}
              </p>
            )}

            <button
              type="button"
              onClick={handlePostPickup}
              disabled={submitting || !categoryConfirmed}
              className="w-full min-h-[54px] flex items-center justify-center gap-2 bg-[#D97706] text-white font-bold rounded-xl px-4 py-3 border-2 border-[#1C1917] shadow-[3px_3px_0px_#1C1917] disabled:opacity-40 active:translate-y-0.5"
            >
              <PackagePlus className="w-5 h-5" />
              <span>{submitting ? 'Posting...' : 'Post Pickup to Loop'}</span>
            </button>
          </div>
        )}
      </section>

      {/* Citizen's Own Pickups Only */}
      <section className="space-y-3">
        <h3 className="font-display text-lg font-bold px-1">
          Your Active Loop ({myPickups.length})
        </h3>
        {myPickups.length === 0 ? (
          <div className="bg-white/70 border border-dashed border-stone-400 rounded-xl p-4 text-center text-xs text-stone-600">
            Snap or pick a Demo Mode item above to post your first pickup. Only pickups created on this device appear here.
          </div>
        ) : (
          myPickups.map((p) => {
            const meta = getCategoryMeta(p.category)
            return (
              <div
                key={p.id}
                className="bg-white border-2 border-[#1C1917] rounded-2xl p-4 shadow-[3px_3px_0px_#1C1917] space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${meta.color}`}>
                    {meta.emoji} {meta.label} · {p.weight_kg} kg
                  </span>
                  <span className="text-xs font-mono font-bold text-stone-500">{p.id}</span>
                </div>

                <LoopTracker status={p.status} />

                {p.near_drain && (
                  <div className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-rose-100 text-rose-900 border border-rose-400">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Drain Guard · Flood-Risk Hotspot</span>
                  </div>
                )}

                {p.category === 'organic' && (
                  <RotClockBadge createdAt={p.created_at} status={p.status} />
                )}

                <p className="text-xs text-stone-700">{p.prep_tip}</p>

                {p.verify_locked ? (
                  <div className="bg-rose-100 border border-rose-400 rounded-xl p-2.5 text-xs font-bold text-rose-900">
                    Verification blocked after 5 wrong code attempts.
                  </div>
                ) : p.status !== 'Verified' ? (
                  <div className="bg-[#FAF6F0] border border-stone-300 rounded-xl p-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-bold uppercase text-stone-500">
                        Private Handover Code
                      </div>
                      <div className="font-mono text-3xl font-extrabold tracking-widest text-[#1C1917]">
                        {p.handover_code}
                      </div>
                      <div className="text-[11px] text-stone-600 mt-0.5">
                        Show this QR or code to the collector
                      </div>
                    </div>
                    <div className="bg-white p-1.5 rounded-lg border border-stone-300 shrink-0">
                      <QRCodeSVG value={`RELOOP:${p.id}:${p.handover_code}`} size={68} />
                    </div>
                  </div>
                ) : (
                  <div className="bg-emerald-100 border border-emerald-400 rounded-xl p-2.5 text-xs font-bold text-emerald-950">
                    ✓ Handover verified by {p.collector_name}! +{Math.round(p.weight_kg * 10)} Green Credits
                  </div>
                )}
              </div>
            )
          })
        )}
      </section>
    </div>
  )
}
