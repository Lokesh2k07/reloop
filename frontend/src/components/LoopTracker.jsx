const STEPS = ['Snapped', 'Claimed', 'Verified']

export default function LoopTracker({ status }) {
  const currentIdx = Math.max(0, STEPS.indexOf(status))

  return (
    <div className="flex items-center gap-1.5 w-full my-2" aria-label={`Status: ${status}`}>
      {STEPS.map((step, idx) => {
        const done = idx <= currentIdx
        const active = idx === currentIdx
        return (
          <div key={step} className="flex items-center flex-1">
            <div
              className={`flex items-center justify-center gap-1 w-full py-1 px-2 rounded-full text-xs font-bold border transition-all ${
                done
                  ? active
                    ? 'bg-[#1C1917] text-[#FAF6F0] border-[#1C1917]'
                    : 'bg-[#D97706] text-white border-[#D97706]'
                  : 'bg-stone-100 text-stone-500 border-stone-300'
              }`}
            >
              <span>{idx < currentIdx ? '✓' : idx + 1}</span>
              <span>{step}</span>
            </div>
            {idx < STEPS.length - 1 && (
              <div
                className={`h-0.5 w-2 shrink-0 ${
                  idx < currentIdx ? 'bg-[#D97706]' : 'bg-stone-300'
                }`}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
