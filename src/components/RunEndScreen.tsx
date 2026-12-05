import { Award, RotateCcw, Skull, Trophy } from 'lucide-react'
import { getCardDef, getRelicDef } from '../engine'
import type { RunState } from '../engine/types'
import { RelicIcon } from './Artwork'
import { CardView } from './CardView'

interface RunEndScreenProps {
  run: RunState
  victory: boolean
  onNewRun: () => void
}

export function RunEndScreen({ run, victory, onNewRun }: RunEndScreenProps) {
  const accent = victory ? '#22c55e' : '#e5484d'

  return (
    <div className="min-h-[calc(100vh-56px)] w-full px-4 py-8 flex justify-center">
      <div className="w-full max-w-5xl chassis-panel rounded-md p-6 sm:p-8 flex flex-col gap-6 h-fit">
        {/* Banner Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="flex items-center gap-4">
            <div
              className="w-14 h-14 rounded-md border flex items-center justify-center shrink-0"
              style={{
                color: accent,
                backgroundColor: victory
                  ? 'rgba(34, 197, 94, 0.14)'
                  : 'rgba(229, 72, 77, 0.14)',
                borderColor: victory
                  ? 'rgba(34, 197, 94, 0.48)'
                  : 'rgba(229, 72, 77, 0.48)',
              }}
            >
              {victory ? (
                <Trophy className="w-7 h-7" />
              ) : (
                <Skull className="w-7 h-7" />
              )}
            </div>
            <div>
              <div
                className="font-mono text-xs uppercase tracking-[0.16em]"
                style={{ color: accent }}
              >
                {victory
                  ? 'CORE MAINFRAME BREACHED // MISSION COMPLETE'
                  : 'CHASSIS INTEGRITY FAILED // RUN TERMINATED'}
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#eef2f6] m-0 mt-1">
                {victory ? 'VICTORY' : 'DEFEAT'}
              </h1>
            </div>
          </div>

          <button
            id="new-run-btn"
            data-testid="new-run-btn"
            type="button"
            onClick={onNewRun}
            className="btn-tactile h-11 px-6 rounded bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0e1116] font-display font-bold text-sm tracking-[0.06em] uppercase inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Deploy New Run</span>
          </button>
        </div>

        {/* Run Telemetry Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-mono">
          <div className="chassis-inset rounded p-3">
            <div className="text-[10px] uppercase text-[#647182]">Seed</div>
            <div className="text-base font-bold text-[#eef2f6] mt-1">
              #{run.seed}
            </div>
          </div>
          <div className="chassis-inset rounded p-3">
            <div className="text-[10px] uppercase text-[#647182]">Floor</div>
            <div className="text-base font-bold text-[#eef2f6] mt-1">
              {run.floor}/{run.map.rows || 8}
            </div>
          </div>
          <div className="chassis-inset rounded p-3">
            <div className="text-[10px] uppercase text-[#647182]">Combats Won</div>
            <div className="text-base font-bold text-[#2dd4bf] mt-1">
              {run.stats.combatsWon}
            </div>
          </div>
          <div className="chassis-inset rounded p-3">
            <div className="text-[10px] uppercase text-[#647182]">Elites Cleared</div>
            <div className="text-base font-bold text-[#f59e0b] mt-1">
              {run.stats.elitesWon}
            </div>
          </div>
          <div className="chassis-inset rounded p-3">
            <div className="text-[10px] uppercase text-[#647182]">Damage Dealt</div>
            <div className="text-base font-bold text-[#e5484d] mt-1">
              {run.stats.totalDamageDealt}
            </div>
          </div>
          <div className="chassis-inset rounded p-3">
            <div className="text-[10px] uppercase text-[#647182]">
              Cards / Peak Turn
            </div>
            <div className="text-base font-bold text-[#eef2f6] mt-1">
              {run.stats.cardsPlayed}{' '}
              <span className="text-xs text-[#647182]">
                ({run.stats.maxSingleTurnCards} max)
              </span>
            </div>
          </div>
        </div>

        {/* Relics Strip */}
        <section className="space-y-2">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[#9aa5b4]">
            <Award className="w-4 h-4 text-[#f59e0b]" />
            <span>Installed Relics ({run.relics.length})</span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {run.relics.map((relicId, idx) => {
              const relic = getRelicDef(relicId)
              return (
                <div
                  key={`${relicId}-${idx}`}
                  className="px-3 py-2 rounded bg-[#12171f] border border-white/10 flex items-center gap-2.5"
                >
                  <RelicIcon
                    iconKey={relic.iconKey}
                    className="w-4 h-4 text-[#f59e0b]"
                  />
                  <div>
                    <div className="font-display text-xs font-semibold text-[#eef2f6]">
                      {relic.name}
                    </div>
                    <div className="text-[11px] text-[#9aa5b4]">
                      {relic.description}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {/* Final Deck Preview */}
        <section className="space-y-3">
          <div className="font-mono text-xs uppercase tracking-wider text-[#9aa5b4]">
            Final Deck Architecture ({run.deck.length} Cards)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 justify-items-center max-h-[380px] overflow-y-auto p-1">
            {run.deck.map((inst) => (
              <CardView
                key={inst.uid}
                card={getCardDef(inst.defId)}
                compact
                playable
              />
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
