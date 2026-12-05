import { BarChart3, Coins, Heart, Layers, RotateCcw } from 'lucide-react'
import { getRelicDef } from '../engine'
import type { RelicRarity, RunState } from '../engine/types'
import { RelicIcon } from './Artwork'

interface TopBarProps {
  run: RunState
  onOpenDeck: () => void
  onOpenTelemetry: () => void
  onRestartRun: () => void
}

function getRelicRarityAccent(rarity: RelicRarity): string {
  switch (rarity) {
    case 'starter':
      return '#9aa5b4'
    case 'common':
      return '#2dd4bf'
    case 'uncommon':
      return '#f59e0b'
    case 'rare':
      return '#e5484d'
    case 'boss':
      return '#f59e0b'
  }
}

export function TopBar({
  run,
  onOpenDeck,
  onOpenTelemetry,
  onRestartRun,
}: TopBarProps) {
  const hp = run.combat ? run.combat.playerHp : run.playerHp
  const maxHp = run.combat ? run.combat.playerMaxHp : run.playerMaxHp
  const hpPct = Math.max(0, Math.min(100, Math.round((hp / Math.max(1, maxHp)) * 100)))
  const totalFloors = run.map.rows || 8
  const currentFloor = Math.min(totalFloors, Math.max(1, run.floor))

  const hpBarColor =
    hpPct <= 30 ? '#e5484d' : hpPct <= 60 ? '#f59e0b' : '#22c55e'

  return (
    <header className="sticky top-0 z-40 h-14 w-full bg-[#12161d]/95 backdrop-blur border-b border-white/10 px-4 flex items-center justify-between gap-3 select-none">
      {/* Left: Brand + Floor + Seed */}
      <div className="flex items-center gap-4 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <span className="w-2 h-2 rounded-xs bg-[#f59e0b]" />
          <span className="font-display font-bold tracking-[0.12em] text-sm text-[#eef2f6]">
            OVERCLOCK
          </span>
        </div>

        <div className="h-5 w-px bg-white/10 hidden sm:block" />

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="font-mono text-xs font-semibold tracking-wider text-[#eef2f6] bg-[#1a202a] border border-white/10 px-2 py-0.5 rounded">
            FLOOR {currentFloor}/{totalFloors}
          </span>
          <span className="font-mono text-[11px] text-[#647182] hidden md:inline">
            SEED #{run.seed}
          </span>
        </div>
      </div>

      {/* Center: HP + Credits + Relics */}
      <div className="flex items-center gap-4 min-w-0">
        {/* HP Readout */}
        <div className="flex items-center gap-2 shrink-0">
          <Heart className="w-4 h-4 text-[#e5484d] shrink-0" />
          <div className="flex flex-col gap-0.5">
            <div className="flex items-baseline gap-1 font-mono text-xs leading-none">
              <span className="font-semibold text-[#eef2f6]">{hp}</span>
              <span className="text-[#647182]">/{maxHp}</span>
            </div>
            <div className="w-24 h-1.5 rounded-xs bg-[#0b0e13] border border-white/10 overflow-hidden">
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${hpPct}%`, backgroundColor: hpBarColor }}
              />
            </div>
          </div>
        </div>

        {/* Credits */}
        <div
          className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#181e27] border border-white/8 shrink-0"
          title="Credits"
        >
          <Coins className="w-3.5 h-3.5 text-[#f59e0b]" />
          <span className="font-mono text-xs font-semibold text-[#eef2f6]">
            {run.gold}
          </span>
        </div>

        {/* Relic Strip */}
        <div className="hidden lg:flex items-center gap-1.5 pl-1 border-l border-white/10">
          {run.relics.map((relicId, idx) => {
            const relic = getRelicDef(relicId)
            const color = getRelicRarityAccent(relic.rarity)
            return (
              <div
                key={`${relicId}-${idx}`}
                className="group relative flex items-center justify-center w-8 h-8 rounded bg-[#181e27] border border-white/10 hover:border-white/30 transition-colors cursor-help"
                style={{ color }}
              >
                <RelicIcon iconKey={relic.iconKey} className="w-4 h-4" />

                {/* Rich hover popover */}
                <div
                  role="tooltip"
                  className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute top-full left-1/2 -translate-x-1/2 mt-2 z-50 w-60 p-3 rounded bg-[#141922] border border-white/15 shadow-2xl text-left"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-display font-semibold text-xs text-[#eef2f6]">
                      {relic.name}
                    </span>
                    <span
                      className="font-mono text-[10px] uppercase tracking-wider"
                      style={{ color }}
                    >
                      {relic.rarity}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#9aa5b4] m-0">
                    {relic.description}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Right: Action Controls */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          id="deck-btn"
          data-testid="deck-btn"
          type="button"
          onClick={onOpenDeck}
          className="btn-tactile inline-flex items-center gap-1.5 h-8 px-2.5 rounded bg-[#1a202a] hover:bg-[#232b38] border border-white/10 hover:border-white/20 text-xs font-medium text-[#eef2f6] cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5 text-[#2dd4bf]" />
          <span className="hidden sm:inline">Deck</span>
          <span className="font-mono text-[11px] text-[#9aa5b4]">
            {run.deck.length}
          </span>
        </button>

        <button
          id="telemetry-btn"
          data-testid="telemetry-btn"
          type="button"
          onClick={onOpenTelemetry}
          className="btn-tactile inline-flex items-center gap-1.5 h-8 px-2.5 rounded bg-[#1a202a] hover:bg-[#232b38] border border-white/10 hover:border-white/20 text-xs font-medium text-[#eef2f6] cursor-pointer"
          title="Monte Carlo 1,000-Run Balance Telemetry"
        >
          <BarChart3 className="w-3.5 h-3.5 text-[#f59e0b]" />
          <span className="hidden md:inline">Telemetry</span>
        </button>

        <button
          id="restart-run-btn"
          data-testid="restart-run-btn"
          type="button"
          onClick={onRestartRun}
          className="btn-tactile inline-flex items-center gap-1.5 h-8 px-2.5 rounded bg-[#1a202a] hover:bg-[#261a1e] border border-white/10 hover:border-[#e5484d]/40 text-xs font-medium text-[#9aa5b4] hover:text-[#eef2f6] cursor-pointer"
          title="Restart Run"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Restart</span>
        </button>
      </div>
    </header>
  )
}
