import { useState } from 'react'
import { ArrowLeft, Heart, Trash2, Wrench } from 'lucide-react'
import { getCardDef } from '../engine'
import type { RunState } from '../engine/types'
import { CardView } from './CardView'

interface RestScreenProps {
  run: RunState
  onHeal: () => void
  onRemoveCard: (cardUid: string) => void
}

export function RestScreen({ run, onHeal, onRemoveCard }: RestScreenProps) {
  const [removingMode, setRemovingMode] = useState(false)

  const healAmount = Math.round(run.playerMaxHp * 0.3)
  const projectedHp = Math.min(run.playerMaxHp, run.playerHp + healAmount)
  const actualHeal = projectedHp - run.playerHp

  return (
    <div className="min-h-[calc(100vh-56px)] w-full flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-4xl chassis-panel rounded-md p-6 sm:p-8 flex flex-col gap-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-[#22c55e]/15 border border-[#22c55e]/40 flex items-center justify-center text-[#22c55e]">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#22c55e]">
                SAFE SECTOR // MAINTENANCE BAY
              </div>
              <h2 className="font-display text-2xl font-bold text-[#eef2f6] m-0">
                Rest Site Operations
              </h2>
            </div>
          </div>

          <div className="font-mono text-xs text-[#9aa5b4]">
            CHASSIS INTEGRITY:{' '}
            <strong className="text-[#eef2f6]">
              {run.playerHp}/{run.playerMaxHp} HP
            </strong>
          </div>
        </div>

        {!removingMode ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Option 1: Repair Chassis */}
            <button
              id="rest-heal-btn"
              data-testid="rest-heal-btn"
              type="button"
              onClick={onHeal}
              className="btn-tactile text-left rounded-md p-6 bg-[#12171f] hover:bg-[#172125] border border-white/10 hover:border-[#22c55e]/60 flex flex-col justify-between gap-5 cursor-pointer"
            >
              <div className="space-y-3">
                <div className="w-11 h-11 rounded bg-[#22c55e]/15 border border-[#22c55e]/45 flex items-center justify-center text-[#22c55e]">
                  <Heart className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-[#eef2f6] m-0">
                    Repair Chassis
                  </h3>
                  <p className="text-sm text-[#9aa5b4] mt-1.5 leading-relaxed m-0">
                    Restore 30% of Max HP (+{healAmount} HP) using automated nanite
                    welders.
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-white/8 flex items-center justify-between font-mono text-xs">
                <span className="text-[#22c55e] font-semibold">
                  +{actualHeal} HP → {projectedHp}/{run.playerMaxHp}
                </span>
                <span className="text-[#eef2f6]">EXECUTE →</span>
              </div>
            </button>

            {/* Option 2: Defragment Deck */}
            <button
              id="rest-remove-mode-btn"
              data-testid="rest-remove-mode-btn"
              type="button"
              disabled={run.deck.length <= 1}
              onClick={() => setRemovingMode(true)}
              className="btn-tactile text-left rounded-md p-6 bg-[#12171f] hover:bg-[#1e1a20] border border-white/10 hover:border-[#f59e0b]/60 disabled:opacity-50 flex flex-col justify-between gap-5 cursor-pointer disabled:cursor-not-allowed"
            >
              <div className="space-y-3">
                <div className="w-11 h-11 rounded bg-[#f59e0b]/15 border border-[#f59e0b]/45 flex items-center justify-center text-[#f59e0b]">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-[#eef2f6] m-0">
                    Defragment Deck
                  </h3>
                  <p className="text-sm text-[#9aa5b4] mt-1.5 leading-relaxed m-0">
                    Permanently purge 1 weak card from your deck to tighten combo
                    cycles.
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-white/8 flex items-center justify-between font-mono text-xs">
                <span className="text-[#f59e0b] font-semibold">
                  DECK SIZE: {run.deck.length} → {Math.max(1, run.deck.length - 1)}
                </span>
                <span className="text-[#eef2f6]">SELECT CARD →</span>
              </div>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-[#eef2f6] m-0">
                  Select 1 Card to Permanently Remove
                </h3>
                <p className="text-xs text-[#9aa5b4] m-0 mt-0.5">
                  This action immediately returns you to the sector map.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRemovingMode(false)}
                className="btn-tactile h-9 px-3.5 rounded bg-[#1e2530] hover:bg-[#27303f] border border-white/12 text-xs font-mono text-[#eef2f6] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[460px] overflow-y-auto p-1">
              {run.deck.map((inst) => {
                const def = getCardDef(inst.defId)
                return (
                  <div key={inst.uid} className="flex justify-center">
                    <CardView
                      id={`rest-remove-card-${inst.uid}`}
                      testId={`rest-remove-card-${inst.uid}`}
                      card={def}
                      compact
                      playable
                      onClick={() => onRemoveCard(inst.uid)}
                    />
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
