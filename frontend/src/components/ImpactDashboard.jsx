import { useState } from 'react'
import { BarChart3, ExternalLink, Info, ShieldAlert, X } from 'lucide-react'
import { CATEGORIES, getCategoryMeta } from '../constants'

export default function ImpactDashboard({ impact, pickups }) {
  const [inspectTopic, setInspectTopic] = useState(null)

  const breakdown = impact.category_breakdown || []
  const factorsDoc = impact.emission_factors || {}
  const catFactors = factorsDoc.categories || {}
  const maxKg = Math.max(1, ...breakdown.map((b) => b.verified_kg))
  const openHotspots = pickups.filter((p) => p.near_drain && p.status !== 'Verified')

  const openInspector = (topic) => setInspectTopic(topic)

  return (
    <div className="space-y-4 pb-8">
      {/* Honesty Baseline Banner */}
      <div className="bg-amber-50 border-2 border-[#1C1917] rounded-2xl p-3.5 shadow-[3px_3px_0px_#1C1917] flex items-start gap-2.5">
        <Info className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
        <div className="text-xs text-stone-800">
          <strong>Baseline: Landfill · Estimates Only.</strong> Metrics update <em>only</em> after Two-Key Handover verification. Tap any number or bar below to inspect its formula, factor, and source.
        </div>
      </div>

      {/* Tap-to-Inspect Metric Grid */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => openInspector({ type: 'verified_kg' })}
          className="bg-white border-2 border-[#1C1917] rounded-2xl p-4 shadow-[3px_3px_0px_#1C1917] text-left active:translate-y-0.5"
        >
          <div className="text-[11px] font-bold uppercase text-stone-500 flex items-center justify-between">
            <span>Verified Weight</span>
            <Info className="w-3.5 h-3.5" />
          </div>
          <div className="font-display text-2xl font-extrabold text-[#1C1917] mt-1">
            {impact.verified_kg} kg
          </div>
          <div className="text-[11px] text-stone-600 mt-0.5">
            {impact.verified_count} verified handovers
          </div>
        </button>

        <button
          type="button"
          onClick={() => openInspector({ type: 'co2e' })}
          className="bg-white border-2 border-[#1C1917] rounded-2xl p-4 shadow-[3px_3px_0px_#1C1917] text-left active:translate-y-0.5"
        >
          <div className="text-[11px] font-bold uppercase text-stone-500 flex items-center justify-between">
            <span>Est. CO₂e Avoided</span>
            <Info className="w-3.5 h-3.5" />
          </div>
          <div className="font-display text-2xl font-extrabold text-emerald-800 mt-1">
            {impact.co2e_avoided_kg ?? 0} kg
          </div>
          <div className="text-[11px] text-stone-600 mt-0.5">
            vs. landfill baseline
          </div>
        </button>

        <button
          type="button"
          onClick={() => openInspector({ type: 'credits' })}
          className="bg-white border-2 border-[#1C1917] rounded-2xl p-4 shadow-[3px_3px_0px_#1C1917] text-left active:translate-y-0.5"
        >
          <div className="text-[11px] font-bold uppercase text-stone-500 flex items-center justify-between">
            <span>Green Credits</span>
            <Info className="w-3.5 h-3.5" />
          </div>
          <div className="font-display text-2xl font-extrabold text-[#D97706] mt-1">
            {impact.green_credits}
          </div>
          <div className="text-[11px] text-stone-600 mt-0.5">
            10 credits / verified kg
          </div>
        </button>

        <button
          type="button"
          onClick={() => openInspector({ type: 'hotspots' })}
          className="bg-white border-2 border-[#1C1917] rounded-2xl p-4 shadow-[3px_3px_0px_#1C1917] text-left active:translate-y-0.5"
        >
          <div className="text-[11px] font-bold uppercase text-stone-500 flex items-center justify-between">
            <span>Open Hotspots</span>
            <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
          </div>
          <div className="font-display text-2xl font-extrabold text-rose-700 mt-1">
            {impact.open_hotspots ?? openHotspots.length}
          </div>
          <div className="text-[11px] text-stone-600 mt-0.5">
            Near drain · unverified
          </div>
        </button>
      </div>

      {/* Category Breakdown Chart */}
      <section className="bg-white border-2 border-[#1C1917] rounded-2xl p-4 shadow-[4px_4px_0px_#1C1917] space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-bold flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-[#D97706]" />
            <span>Verified by Category</span>
          </h3>
          <span className="text-[11px] font-semibold text-stone-500">Tap bar for factor</span>
        </div>

        {breakdown.length === 0 ? (
          <p className="text-xs text-stone-600 py-2">
            No verified handovers yet. Complete a Two-Key Handover to populate this chart.
          </p>
        ) : (
          <div className="space-y-2.5">
            {CATEGORIES.map((cat) => {
              const row = breakdown.find((b) => b.category === cat.id)
              if (!row) return null
              const pct = Math.max(8, Math.round((row.verified_kg / maxKg) * 100))
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => openInspector({ type: 'category', category: cat.id, row })}
                  className="w-full text-left space-y-1 group"
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>
                      {cat.emoji} {cat.label} ({row.count})
                    </span>
                    <span>
                      {row.verified_kg} kg ·{' '}
                      {row.avoided_co2e_kg !== null
                        ? `${row.avoided_co2e_kg} kg CO₂e`
                        : 'CO₂e unverified'}
                    </span>
                  </div>
                  <div className="w-full h-3.5 bg-stone-100 rounded-full overflow-hidden border border-stone-300">
                    <div
                      className="h-full bg-[#1C1917] group-hover:bg-[#D97706] transition-all rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </section>

      {/* Open Flood-Risk Hotspots List */}
      <section className="bg-white border-2 border-[#1C1917] rounded-2xl p-4 shadow-[3px_3px_0px_#1C1917] space-y-2">
        <h3 className="font-display text-base font-bold flex items-center gap-1.5 text-rose-800">
          <ShieldAlert className="w-4 h-4" />
          <span>Open Flood-Risk Hotspots ({openHotspots.length})</span>
        </h3>
        {openHotspots.length === 0 ? (
          <p className="text-xs text-stone-600">No open drain-adjacent hotspots.</p>
        ) : (
          openHotspots.map((h) => {
            const meta = getCategoryMeta(h.category)
            return (
              <div
                key={h.id}
                className="flex items-center justify-between text-xs bg-rose-50 border border-rose-300 rounded-xl px-3 py-2"
              >
                <span className="font-bold">
                  {meta.emoji} {meta.label} · {h.weight_kg} kg ({h.status})
                </span>
                <span className="font-mono text-stone-600">
                  {h.is_sample ? 'Sample Data' : h.id}
                </span>
              </div>
            )
          })
        )}
      </section>

      {/* Tap-to-Inspect Modal */}
      {inspectTopic && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4"
          onClick={() => setInspectTopic(null)}
          role="dialog"
          aria-label="Formula and source inspector"
        >
          <div
            className="w-full max-w-md bg-[#FAF6F0] border-2 border-[#1C1917] rounded-2xl p-5 shadow-[6px_6px_0px_#1C1917] space-y-3 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h4 className="font-display text-lg font-bold">Formula, Factor &amp; Source</h4>
              <button
                type="button"
                onClick={() => setInspectTopic(null)}
                className="p-1.5 rounded-lg border border-stone-400 bg-white"
                aria-label="Close inspector"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {inspectTopic.type === 'verified_kg' && (
              <div className="space-y-2 text-xs">
                <p><strong>Formula:</strong> <code>SUM(weight_kg) WHERE status = &apos;Verified&apos;</code></p>
                <p><strong>Result:</strong> {impact.verified_kg} kg across {impact.verified_count} verified handovers.</p>
                <p><strong>Rule:</strong> Snapped and Claimed pickups are excluded until Two-Key Handover is verified.</p>
              </div>
            )}

            {inspectTopic.type === 'credits' && (
              <div className="space-y-2 text-xs">
                <p><strong>Formula:</strong> <code>round(verified_kg * 10)</code></p>
                <p><strong>Result:</strong> {impact.green_credits} Green Credits.</p>
                <p><strong>Note:</strong> Civic participation points credited only after verified handover.</p>
              </div>
            )}

            {inspectTopic.type === 'hotspots' && (
              <div className="space-y-2 text-xs">
                <p><strong>Formula:</strong> <code>COUNT(*) WHERE near_drain = 1 AND status != &apos;Verified&apos;</code></p>
                <p><strong>Result:</strong> {openHotspots.length} open flood-risk hotspots.</p>
              </div>
            )}

            {inspectTopic.type === 'co2e' && (
              <div className="space-y-2.5 text-xs">
                <p><strong>Baseline:</strong> {factorsDoc.baseline || 'landfill'}</p>
                <p><strong>Conversion:</strong> {factorsDoc.conversion}</p>
                <p>{factorsDoc.disclaimer}</p>
                <div className="space-y-1.5 pt-1">
                  <div className="font-bold">Category Factors:</div>
                  {Object.entries(catFactors).map(([cat, info]) => (
                    <div key={cat} className="bg-white border border-stone-300 rounded-lg p-2">
                      <div className="font-bold capitalize">
                        {cat}:{' '}
                        {info.verified
                          ? `${info.avoided_kg_co2e_per_kg} kg CO₂e/kg`
                          : 'Unverified (excluded)'}
                      </div>
                      <div className="text-stone-600">{info.formula}</div>
                    </div>
                  ))}
                </div>
                {(factorsDoc.sources || []).map((s) => (
                  <a
                    key={s.url}
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-teal-800 font-bold underline mr-3"
                  >
                    <span>{s.name}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
              </div>
            )}

            {inspectTopic.type === 'category' && (
              <div className="space-y-2 text-xs">
                {(() => {
                  const info = catFactors[inspectTopic.category] || {}
                  return (
                    <>
                      <p><strong>Category:</strong> {inspectTopic.category} ({info.proxy_material})</p>
                      <p><strong>Pathway:</strong> {info.pathway}</p>
                      <p>
                        <strong>Factor:</strong>{' '}
                        {info.verified
                          ? `${info.avoided_kg_co2e_per_kg} kg CO₂e avoided / kg`
                          : 'Unverified — excluded from CO₂e total'}
                      </p>
                      <p><strong>Formula:</strong> <code>{info.formula}</code></p>
                      <p><strong>Assumptions:</strong> {info.assumptions}</p>
                      <p><strong>Source:</strong> {info.source_name}</p>
                      {info.source_url && (
                        <a
                          href={info.source_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-teal-800 font-bold underline"
                        >
                          <span>Open EPA Reference</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </>
                  )
                })()}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
