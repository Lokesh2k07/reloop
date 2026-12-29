import { useCallback, useEffect, useState } from 'react'
import { Recycle, MapPin, Map as MapIcon, Repeat, BarChart3 } from 'lucide-react'
import LocationGate from './components/LocationGate'
import CitizenView from './components/CitizenView'
import CollectorView from './components/CollectorView'
import CircularMap from './components/CircularMap'
import ImpactDashboard from './components/ImpactDashboard'
import VerifiedCelebration from './components/VerifiedCelebration'
import ReadAloudBar from './components/ReadAloudBar'
import { getStoredCreatorTokens } from './constants'

export default function App() {
  const [role, setRole] = useState('citizen') // 'citizen' | 'collector'
  const [tab, setTab] = useState('loop') // 'loop' | 'map'
  const [userLocation, setUserLocation] = useState(null)
  const [pickups, setPickups] = useState([])
  const [myPickups, setMyPickups] = useState([])
  const [dropoffs, setDropoffs] = useState([])
  const [celebratingPickup, setCelebratingPickup] = useState(null)
  const [impact, setImpact] = useState({
    verified_count: 0,
    verified_kg: 0,
    green_credits: 0,
    co2e_status: 'pending',
    open_count: 0,
    claimed_count: 0,
  })

  const refreshData = useCallback(async () => {
    try {
      const tokens = getStoredCreatorTokens()
      const [pRes, mineRes, dRes, iRes] = await Promise.all([
        fetch('/api/pickups'),
        tokens.length > 0
          ? fetch('/api/pickups/mine', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ creator_tokens: tokens }),
            })
          : Promise.resolve(null),
        fetch('/api/dropoffs'),
        fetch('/api/impact'),
      ])
      if (pRes.ok) {
        const pData = await pRes.json()
        setPickups(pData.pickups || [])
      }
      if (mineRes && mineRes.ok) {
        const mData = await mineRes.json()
        setMyPickups(mData.pickups || [])
      } else if (tokens.length === 0) {
        setMyPickups([])
      }
      if (dRes.ok) {
        const dData = await dRes.json()
        setDropoffs(dData.dropoffs || [])
      }
      if (iRes.ok) {
        const iData = await iRes.json()
        setImpact(iData)
      }
    } catch {
      // Backend might be restarting
    }
  }, [])

  useEffect(() => {
    if (!userLocation) return
    refreshData()
    const timer = setInterval(refreshData, 5000)
    return () => clearInterval(timer)
  }, [userLocation, refreshData])

  const handleLocationConfirmed = async (loc) => {
    setUserLocation(loc)
    try {
      await fetch('/api/seed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: loc.lat, lng: loc.lng }),
      })
    } catch {
      // ignore seed failure
    }
    refreshData()
  }

  const handlePickupCreated = (newPickup) => {
    setMyPickups((prev) => [newPickup, ...prev])
    refreshData()
  }

  const handlePickupUpdated = (updated, newImpact = null, forceRefresh = false) => {
    if (!forceRefresh) {
      setPickups((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
      if (updated.status === 'Verified') {
        setCelebratingPickup(updated)
      }
    }
    if (newImpact) {
      setImpact(newImpact)
    }
    refreshData()
  }

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#1C1917]">
      <div className="max-w-md mx-auto min-h-screen flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-[#FAF6F0]/95 backdrop-blur border-b-2 border-[#1C1917] px-4 py-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-[#D97706] border-2 border-[#1C1917] flex items-center justify-center text-white">
                <Recycle className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display text-xl font-bold leading-none">ReLoop</h1>
                <span className="text-[11px] font-semibold text-stone-600">
                  SDG 13 · Living City Loop
                </span>
              </div>
            </div>

            {userLocation && (
              <button
                type="button"
                onClick={() => setUserLocation(null)}
                className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-lg border border-stone-400 bg-white"
                title="Change location"
              >
                <MapPin className="w-3.5 h-3.5 text-[#D97706]" />
                <span>
                  {userLocation.lat.toFixed(2)}, {userLocation.lng.toFixed(2)}
                </span>
              </button>
            )}
          </div>

          {/* Role Toggle */}
          <div className="grid grid-cols-2 gap-1.5 bg-stone-200 p-1 rounded-xl border border-stone-400">
            <button
              type="button"
              onClick={() => setRole('citizen')}
              className={`min-h-[42px] rounded-lg text-sm font-bold transition-all ${
                role === 'citizen'
                  ? 'bg-[#1C1917] text-[#FAF6F0] shadow-sm'
                  : 'text-stone-700'
              }`}
            >
              Citizen
            </button>
            <button
              type="button"
              onClick={() => setRole('collector')}
              className={`min-h-[42px] rounded-lg text-sm font-bold transition-all ${
                role === 'collector'
                  ? 'bg-[#1C1917] text-[#FAF6F0] shadow-sm'
                  : 'text-stone-700'
              }`}
            >
              Collector / Admin
            </button>
          </div>

          {/* Live Verified Impact Strip */}
          <div className="grid grid-cols-3 gap-2 pt-0.5">
            <div className="bg-white border border-stone-300 rounded-xl px-2.5 py-1.5 text-center">
              <div className="text-[10px] font-bold uppercase text-stone-500">Verified kg</div>
              <div className="font-display text-base font-bold text-[#1C1917]">
                {impact.verified_kg} kg
              </div>
            </div>
            <div className="bg-white border border-stone-300 rounded-xl px-2.5 py-1.5 text-center">
              <div className="text-[10px] font-bold uppercase text-stone-500">CO₂e Avoided</div>
              <div className="font-display text-base font-bold text-amber-800">
                {impact.co2e_status}
              </div>
            </div>
            <div className="bg-white border border-stone-300 rounded-xl px-2.5 py-1.5 text-center">
              <div className="text-[10px] font-bold uppercase text-stone-500">Green Credits</div>
              <div className="font-display text-base font-bold text-emerald-800">
                {impact.green_credits}
              </div>
            </div>
          </div>

          <ReadAloudBar role={role} impact={impact} />
        </header>

        {/* Main Content */}
        <main className="flex-1 p-4">
          {!userLocation ? (
            <LocationGate onLocationConfirmed={handleLocationConfirmed} />
          ) : (
            <>
              {/* Stage 2/3 Navigation: Active Loop | Circular Map | Impact */}
              <div className="grid grid-cols-3 gap-1.5 mb-4">
                <button
                  type="button"
                  onClick={() => setTab('loop')}
                  className={`min-h-[44px] flex items-center justify-center gap-1 rounded-xl border-2 text-xs font-bold ${
                    tab === 'loop'
                      ? 'bg-[#D97706] text-white border-[#1C1917]'
                      : 'bg-white text-[#1C1917] border-stone-300'
                  }`}
                >
                  <Repeat className="w-4 h-4" />
                  <span>Loop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('map')}
                  className={`min-h-[44px] flex items-center justify-center gap-1 rounded-xl border-2 text-xs font-bold ${
                    tab === 'map'
                      ? 'bg-[#0F766E] text-white border-[#1C1917]'
                      : 'bg-white text-[#1C1917] border-stone-300'
                  }`}
                >
                  <MapIcon className="w-4 h-4" />
                  <span>Map</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('impact')}
                  className={`min-h-[44px] flex items-center justify-center gap-1 rounded-xl border-2 text-xs font-bold ${
                    tab === 'impact'
                      ? 'bg-[#1C1917] text-[#FAF6F0] border-[#1C1917]'
                      : 'bg-white text-[#1C1917] border-stone-300'
                  }`}
                >
                  <BarChart3 className="w-4 h-4" />
                  <span>Impact</span>
                </button>
              </div>

              {tab === 'map' ? (
                <CircularMap
                  userLocation={userLocation}
                  pickups={pickups}
                  dropoffs={dropoffs}
                />
              ) : tab === 'impact' ? (
                <ImpactDashboard impact={impact} pickups={pickups} />
              ) : role === 'citizen' ? (
                <CitizenView
                  userLocation={userLocation}
                  myPickups={myPickups}
                  onPickupCreated={handlePickupCreated}
                />
              ) : (
                <CollectorView
                  userLocation={userLocation}
                  pickups={pickups}
                  onPickupUpdated={handlePickupUpdated}
                />
              )}
            </>
          )}
        </main>
      </div>

      <VerifiedCelebration
        pickup={celebratingPickup}
        onClose={() => setCelebratingPickup(null)}
      />
    </div>
  )
}
