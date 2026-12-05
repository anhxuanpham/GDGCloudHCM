import { AlertTriangle, BarChart3, CheckCircle2, ShieldAlert, X } from 'lucide-react'
import type { BalanceTelemetry } from '../engine/types'

interface TelemetryModalProps {
  telemetry: BalanceTelemetry
  onClose: () => void
}

export function TelemetryModal({ telemetry, onClose }: TelemetryModalProps) {
  const hasData = telemetry.runsSimulated > 0
  const loopsZero = telemetry.infiniteLoopsDetected === 0

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Monte Carlo Balance Telemetry"
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] chassis-elevated rounded-md flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-[#f59e0b]/15 border border-[#f59e0b]/45 flex items-center justify-center text-[#f59e0b]">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#eef2f6] m-0">
                Monte Carlo Balance Telemetry
              </h2>
              <div className="font-mono text-[11px] text-[#647182]">
                {hasData
                  ? `${telemetry.runsSimulated.toLocaleString()} DETERMINISTIC HEADLESS RUNS · GENERATED ${telemetry.generatedAt.slice(0, 10)}`
                  : 'AWAITING HEADLESS SIMULATION DATA'}
              </div>
            </div>
          </div>

          <button
            id="close-telemetry-modal-btn"
            type="button"
            onClick={onClose}
            className="btn-tactile w-8 h-8 rounded bg-[#161b22] hover:bg-[#252e3c] border border-white/10 flex items-center justify-center text-[#9aa5b4] hover:text-[#eef2f6] cursor-pointer"
            aria-label="Close telemetry modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="chassis-inset rounded p-3">
              <div className="font-mono text-[10px] uppercase text-[#647182]">
                Runs Simulated
              </div>
              <div className="font-mono text-xl font-bold text-[#eef2f6] mt-1">
                {telemetry.runsSimulated.toLocaleString()}
              </div>
            </div>

            <div className="chassis-inset rounded p-3">
              <div className="font-mono text-[10px] uppercase text-[#647182]">
                Overall Win Rate
              </div>
              <div className="font-mono text-xl font-bold text-[#2dd4bf] mt-1">
                {(telemetry.winRate * 100).toFixed(1)}%
              </div>
            </div>

            <div className="chassis-inset rounded p-3">
              <div className="font-mono text-[10px] uppercase text-[#647182]">
                Avg Floor Reached
              </div>
              <div className="font-mono text-xl font-bold text-[#eef2f6] mt-1">
                {telemetry.avgFloorReached.toFixed(2)}
              </div>
            </div>

            <div className="chassis-inset rounded p-3">
              <div className="font-mono text-[10px] uppercase text-[#647182]">
                Avg Combat Turns
              </div>
              <div className="font-mono text-xl font-bold text-[#eef2f6] mt-1">
                {telemetry.avgCombatTurns.toFixed(2)}
              </div>
            </div>

            <div className="chassis-inset rounded p-3">
              <div className="font-mono text-[10px] uppercase text-[#647182]">
                Infinite Loops
              </div>
              <div
                className="font-mono text-xl font-bold mt-1 flex items-center gap-1.5"
                style={{ color: loopsZero ? '#22c55e' : '#e5484d' }}
              >
                {loopsZero ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <AlertTriangle className="w-4 h-4" />
                )}
                <span>{telemetry.infiniteLoopsDetected}</span>
              </div>
            </div>

            <div className="chassis-inset rounded p-3">
              <div className="font-mono text-[10px] uppercase text-[#647182]">
                Max Cards / Turn
              </div>
              <div className="font-mono text-xl font-bold text-[#f59e0b] mt-1">
                {telemetry.maxCardsSingleTurn}
              </div>
            </div>
          </div>

          {/* Archetype Win Rates */}
          <section className="space-y-2.5">
            <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#9aa5b4] m-0">
              AI Archetype Win Rates
            </h3>
            {telemetry.archetypeStats.length === 0 ? (
              <div className="chassis-inset rounded p-4 font-mono text-xs text-[#647182]">
                No archetype statistics recorded yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {telemetry.archetypeStats.map((arch) => {
                  const pct = Math.max(0, Math.min(100, arch.winRate * 100))
                  const barColor =
                    pct > 75 || pct < 15
                      ? '#e5484d'
                      : pct >= 35 && pct <= 60
                        ? '#22c55e'
                        : '#f59e0b'
                  return (
                    <div
                      key={arch.name}
                      className="chassis-inset rounded p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-semibold text-[#eef2f6]">
                          {arch.name}
                        </span>
                        <span className="font-mono text-xs text-[#9aa5b4]">
                          <strong style={{ color: barColor }}>
                            {pct.toFixed(1)}%
                          </strong>{' '}
                          ({arch.runs} runs)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-xs bg-[#161b22] overflow-hidden">
                        <div
                          className="h-full transition-all"
                          style={{ width: `${pct}%`, backgroundColor: barColor }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          {/* Nerf Log Table */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#f59e0b]" />
              <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#9aa5b4] m-0">
                Balance Pass Nerf &amp; Tuning Log ({telemetry.nerfedCards.length})
              </h3>
            </div>
            {telemetry.nerfedCards.length === 0 ? (
              <div className="chassis-inset rounded p-4 font-mono text-xs text-[#647182]">
                No balance nerfs recorded in current telemetry snapshot.
              </div>
            ) : (
              <div className="chassis-inset rounded overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/10 font-mono text-[10px] uppercase text-[#647182]">
                      <th className="py-2.5 px-3">Card</th>
                      <th className="py-2.5 px-3">Adjustment</th>
                      <th className="py-2.5 px-3">Telemetry Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {telemetry.nerfedCards.map((item) => (
                      <tr key={item.cardId} className="hover:bg-white/[0.02]">
                        <td className="py-2.5 px-3 font-display font-semibold text-[#eef2f6] whitespace-nowrap">
                          {item.cardName}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#f59e0b]">
                          {item.change}
                        </td>
                        <td className="py-2.5 px-3 text-[#9aa5b4]">
                          {item.reason}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Top Cards Table */}
          <section className="space-y-2.5">
            <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#9aa5b4] m-0">
              Top Card Win-Rate Telemetry
            </h3>
            {telemetry.topCards.length === 0 ? (
              <div className="chassis-inset rounded p-4 font-mono text-xs text-[#647182]">
                No per-card win-rate telemetry available yet.
              </div>
            ) : (
              <div className="chassis-inset rounded overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/10 font-mono text-[10px] uppercase text-[#647182]">
                      <th className="py-2.5 px-3">Card Name</th>
                      <th className="py-2.5 px-3 text-right">Win Rate</th>
                      <th className="py-2.5 px-3 text-right">Picks</th>
                      <th className="py-2.5 px-3 text-right">Avg Plays / Run</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6 font-mono">
                    {telemetry.topCards.map((card) => (
                      <tr key={card.cardId} className="hover:bg-white/[0.02]">
                        <td className="py-2 px-3 font-display font-medium text-[#eef2f6]">
                          {card.name}
                        </td>
                        <td className="py-2 px-3 text-right text-[#2dd4bf] font-semibold">
                          {(card.winRateWithCard * 100).toFixed(1)}%
                        </td>
                        <td className="py-2 px-3 text-right text-[#9aa5b4]">
                          {card.pickCount}
                        </td>
                        <td className="py-2 px-3 text-right text-[#9aa5b4]">
                          {card.avgPlaysPerRun.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
