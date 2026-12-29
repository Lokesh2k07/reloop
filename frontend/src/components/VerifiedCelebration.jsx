import { CheckCircle2, Sparkles } from 'lucide-react'

export default function VerifiedCelebration({ pickup, onClose }) {
  if (!pickup) return null
  const credits = Math.round((pickup.weight_kg || 0) * 10)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-label="Handover verified celebration"
    >
      <div
        className="w-full max-w-sm bg-[#FAF6F0] border-4 border-[#1C1917] rounded-3xl p-6 shadow-[8px_8px_0px_#D97706] text-center space-y-4 animate-[bounce_0.5s_ease-in-out_1]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative mx-auto w-24 h-24 flex items-center justify-center">
          <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100">
            <circle
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke="#E7E5E4"
              strokeWidth="8"
            />
            <circle
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke="#059669"
              strokeWidth="8"
              strokeDasharray="264"
              strokeDashoffset="0"
              strokeLinecap="round"
            />
          </svg>
          <CheckCircle2 className="w-12 h-12 text-emerald-700 absolute" />
        </div>

        <div className="space-y-1">
          <div className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-400">
            <Sparkles className="w-3.5 h-3.5" />
            <span>City Loop Closed</span>
          </div>
          <h3 className="font-display text-2xl font-extrabold text-[#1C1917]">
            Handover Verified!
          </h3>
          <p className="text-sm text-stone-700">
            <strong>{pickup.weight_kg} kg</strong> of <strong>{pickup.category}</strong> diverted from landfill.
          </p>
        </div>

        <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-3 flex items-center justify-around">
          <div>
            <div className="text-[11px] font-bold uppercase text-stone-500">Verified Weight</div>
            <div className="font-display text-xl font-extrabold text-[#1C1917]">
              +{pickup.weight_kg} kg
            </div>
          </div>
          <div className="h-8 w-px bg-stone-300" />
          <div>
            <div className="text-[11px] font-bold uppercase text-stone-500">Green Credits</div>
            <div className="font-display text-xl font-extrabold text-emerald-700">
              +{credits}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[48px] bg-[#1C1917] text-[#FAF6F0] font-bold rounded-xl px-4 py-3"
        >
          Continue
        </button>
      </div>
    </div>
  )
}
