import { useState } from 'react'
import { BarChart3, Dices, Droplets, Flame, Play, Shield } from 'lucide-react'
import type { BalanceTelemetry } from '../engine/types'
import { PlayerRigArt } from './Artwork'

interface TitleScreenProps {
  initialSeed: number
  telemetry: BalanceTelemetry
  onStartRun: (seed: number) => void
  onOpenTelemetry: () => void
}

function generateRandomSeed(): number {
  return Math.floor(100000 + Math.random() * 899999)
}

export function TitleScreen({
  initialSeed,
  telemetry,
  onStartRun,
  onOpenTelemetry,
}: TitleScreenProps) {
  const [seedInput, setSeedInput] = useState<string>(String(initialSeed))

  const handleDeploy = () => {
    const parsed = Number.parseInt(seedInput.trim(), 10)
    const validSeed = Number.isFinite(parsed) && parsed > 0 ? parsed : generateRandomSeed()
    onStartRun(validSeed)
  }

  const handleRandomize = () => {
    setSeedInput(String(generateRandomSeed()))
  }

  const hasSimData = telemetry.runsSimulated > 0

  return (
    <main className="min-h-screen w-full flex items-center justify-center px-6 py-10">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left: Primary Brand & Launch Controls */}
        <section className="lg:col-span-7 flex flex-col gap-6">
          <div className="flex items-center gap-2.5 text-xs font-mono tracking-[0.16em] uppercase text-[#9aa5b4]">
            <span className="w-2 h-2 rounded-xs bg-[#f59e0b]" />
            <span>TACTICAL CYBER-DECK ROGUELIKE // 8-SECTOR BREACH</span>
          </div>

          <div className="space-y-3">
            <h1 className="font-display text-5xl sm:text-6xl font-bold tracking-[-0.03em] text-[#eef2f6] leading-none m-0">
              OVERCLOCK
            </h1>
            <div className="h-1 w-20 bg-[#f59e0b]" />
            <p className="text-base text-[#9aa5b4] leading-relaxed max-w-xl m-0 pt-1">
              Build a lethal cyber-rig across an 8-floor procedural network. Push thermal
              limits with <span className="text-[#f59e0b] font-medium">Overclock</span>,
              corrode armor via <span className="text-[#84cc16] font-medium">Memory Leak</span>,
              or fortify behind <span className="text-[#2dd4bf] font-medium">Firewall</span> plating.
            </p>
          </div>

          {/* Seed Input Bar */}
          <div className="chassis-panel rounded-md p-4 max-w-md space-y-3">
            <div className="flex items-center justify-between">
              <label
                htmlFor="seed-input"
                className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9aa5b4]"
              >
                Deterministic Run Seed
              </label>
              <span className="font-mono text-[11px] text-[#647182]">
                PRNG // REPRODUCIBLE
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="seed-input"
                data-testid="seed-input"
                type="text"
                inputMode="numeric"
                value={seedInput}
                onChange={(e) => setSeedInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 9))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleDeploy()
                }}
                placeholder="4201337"
                className="chassis-inset flex-1 h-10 px-3 rounded font-mono text-sm text-[#eef2f6] focus:outline-none focus:border-[#f59e0b]/70"
              />
              <button
                id="randomize-seed-btn"
                data-testid="randomize-seed-btn"
                type="button"
                onClick={handleRandomize}
                className="btn-tactile h-10 px-3 rounded bg-[#1e2530] hover:bg-[#27303f] border border-white/12 text-[#eef2f6] inline-flex items-center gap-1.5 text-xs font-mono cursor-pointer"
                title="Generate random seed"
              >
                <Dices className="w-4 h-4 text-[#f59e0b]" />
                <span>RAND</span>
              </button>
            </div>
          </div>

          {/* Primary & Secondary CTAs */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              id="start-run-btn"
              data-testid="start-run-btn"
              type="button"
              onClick={handleDeploy}
              className="btn-tactile h-12 px-7 rounded bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0e1116] font-display font-bold text-sm tracking-[0.08em] uppercase inline-flex items-center gap-2.5 cursor-pointer shadow-lg"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>DEPLOY RUN</span>
            </button>

            <button
              id="telemetry-btn"
              data-testid="telemetry-btn"
              type="button"
              onClick={onOpenTelemetry}
              className="btn-tactile h-12 px-5 rounded bg-[#161b22] hover:bg-[#1e2530] border border-white/14 hover:border-white/25 text-[#eef2f6] font-medium text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <BarChart3 className="w-4 h-4 text-[#2dd4bf]" />
              <span>Balance Telemetry (1,000-Run Sim)</span>
            </button>
          </div>
        </section>

        {/* Right: Hardware Chassis Preview & Core Status Legend */}
        <aside className="lg:col-span-5 chassis-panel rounded-md p-6 flex flex-col gap-5">
          <div className="flex items-center justify-between border-b border-white/8 pb-3">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9aa5b4]">
              UNIT // RIG-09 PROTOTYPE
            </span>
            <span className="font-mono text-[11px] text-[#22c55e]">
              SYS READY
            </span>
          </div>

          <div className="chassis-inset rounded flex items-center justify-center py-4">
            <PlayerRigArt shielded className="w-40 h-40" />
          </div>

          {/* 3 Core Status Systems Legend */}
          <div className="space-y-2.5">
            <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#647182]">
              Core Combat Subsystems
            </div>

            <div className="flex items-start gap-3 p-2.5 rounded bg-[#12171f] border border-white/6">
              <div className="w-7 h-7 rounded flex items-center justify-center bg-[#f59e0b]/15 border border-[#f59e0b]/35 text-[#f59e0b] shrink-0 mt-0.5">
                <Flame className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-xs font-semibold text-[#f59e0b]">
                  OVERCLOCK
                </div>
                <p className="text-xs text-[#9aa5b4] leading-snug m-0 mt-0.5">
                  +2 Attack damage per stack. ≥4 stacks deals 2 thermal self-damage at turn end.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-2.5 rounded bg-[#12171f] border border-white/6">
              <div className="w-7 h-7 rounded flex items-center justify-center bg-[#84cc16]/15 border border-[#84cc16]/35 text-[#84cc16] shrink-0 mt-0.5">
                <Droplets className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-xs font-semibold text-[#84cc16]">
                  MEMORY LEAK
                </div>
                <p className="text-xs text-[#9aa5b4] leading-snug m-0 mt-0.5">
                  Corrosive DoT that bypasses Block at target turn end, then decays by 1.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-2.5 rounded bg-[#12171f] border border-white/6">
              <div className="w-7 h-7 rounded flex items-center justify-center bg-[#2dd4bf]/15 border border-[#2dd4bf]/35 text-[#2dd4bf] shrink-0 mt-0.5">
                <Shield className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-xs font-semibold text-[#2dd4bf]">
                  FIREWALL
                </div>
                <p className="text-xs text-[#9aa5b4] leading-snug m-0 mt-0.5">
                  Retains &amp; generates 2× stacks Block at turn start, decaying by 1 each turn.
                </p>
              </div>
            </div>
          </div>

          {hasSimData && (
            <div className="pt-2 border-t border-white/8 grid grid-cols-3 gap-2 text-center font-mono">
              <div className="bg-[#11161d] rounded p-2 border border-white/6">
                <div className="text-[10px] text-[#647182] uppercase">Sim Runs</div>
                <div className="text-sm font-semibold text-[#eef2f6]">
                  {telemetry.runsSimulated.toLocaleString()}
                </div>
              </div>
              <div className="bg-[#11161d] rounded p-2 border border-white/6">
                <div className="text-[10px] text-[#647182] uppercase">Win Rate</div>
                <div className="text-sm font-semibold text-[#2dd4bf]">
                  {(telemetry.winRate * 100).toFixed(1)}%
                </div>
              </div>
              <div className="bg-[#11161d] rounded p-2 border border-white/6">
                <div className="text-[10px] text-[#647182] uppercase">Inf Loops</div>
                <div
                  className="text-sm font-semibold"
                  style={{
                    color: telemetry.infiniteLoopsDetected === 0 ? '#22c55e' : '#e5484d',
                  }}
                >
                  {telemetry.infiniteLoopsDetected}
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>
    </main>
  )
}
