import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'

const WINDOW_MINUTES = 240 // 4-hour pickup-priority window

export function getRotPriorityScore(pickup) {
  if (pickup.category !== 'organic' || pickup.status === 'Verified') return 0
  const ageMin = Math.max(0, (Date.now() - new Date(pickup.created_at).getTime()) / 60000)
  if (ageMin >= 180) return 3
  if (ageMin >= 90) return 2
  if (ageMin >= 30) return 1
  return 0
}

export default function RotClockBadge({ createdAt, status }) {
  const [nowMs, setNowMs] = useState(Date.now())

  useEffect(() => {
    if (status === 'Verified') return
    const id = setInterval(() => setNowMs(Date.now()), 10000)
    return () => clearInterval(id)
  }, [status])

  if (status === 'Verified') return null

  const ageMin = Math.max(0, Math.floor((nowMs - new Date(createdAt).getTime()) / 60000))
  const remainingMin = Math.max(0, WINDOW_MINUTES - ageMin)
  const hrs = Math.floor(remainingMin / 60)
  const mins = remainingMin % 60

  let tierLabel = 'Priority Normal'
  let style = 'bg-amber-50 border-amber-400 text-amber-900'
  if (ageMin >= 180) {
    tierLabel = 'Priority +3 (Urgent)'
    style = 'bg-rose-100 border-rose-500 text-rose-950'
  } else if (ageMin >= 90) {
    tierLabel = 'Priority +2 (High)'
    style = 'bg-orange-100 border-orange-500 text-orange-950'
  } else if (ageMin >= 30) {
    tierLabel = 'Priority +1 (Rising)'
    style = 'bg-amber-100 border-amber-500 text-amber-950'
  }

  return (
    <div className={`rounded-xl border px-2.5 py-1.5 text-xs ${style}`}>
      <div className="flex items-center justify-between font-bold">
        <span className="flex items-center gap-1">
          <Clock className="w-3.5 h-3.5" />
          <span>Rot Clock · {tierLabel}</span>
        </span>
        <span className="font-mono">
          {remainingMin > 0 ? `${hrs}h ${mins}m left` : 'Overdue'}
        </span>
      </div>
      <div className="text-[10px] opacity-80 mt-0.5">
        Pickup-priority timer (not a methane measurement)
      </div>
    </div>
  )
}
