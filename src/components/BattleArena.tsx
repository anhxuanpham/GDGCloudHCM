import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Archive,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Flame,
  Layers,
  Shield,
  SkipForward,
  Swords,
  Trash2,
  Zap,
} from 'lucide-react'
import { canPlayCard, getCardDef } from '../engine'
import type {
  CombatEvent,
  CombatState,
  EnemyInstance,
  EnemyIntent,
} from '../engine/types'
import { EnemyArt, PlayerRigArt } from './Artwork'
import { CardView } from './CardView'
import { StatusStrip } from './StatusBadges'
import { STATUS_META } from './themeMeta'

export type PileViewKind = 'deck' | 'draw' | 'discard' | 'exhaust'

interface BattleArenaProps {
  combat: CombatState
  selectedEnemyUid: string | null
  onSelectEnemy: (uid: string) => void
  onPlayCard: (cardUid: string, targetEnemyUid?: string) => void
  onEndTurn: () => void
  onOpenPile: (pile: PileViewKind) => void
}

interface FloatingPopup {
  id: string
  targetKey: string // 'player' or enemy.uid
  text: string
  color: string
  offsetX: number
}

function getIntentDisplay(
  intent: EnemyIntent,
  enemy: EnemyInstance,
  playerVulnerable: boolean,
) {
  const rawDmg = intent.damage ?? 0
  let effectiveDmg = rawDmg
  if (rawDmg > 0) {
    effectiveDmg = rawDmg + (enemy.statuses.overclock ?? 0) * 2
    if ((enemy.statuses.weak ?? 0) > 0) {
      effectiveDmg = Math.floor(effectiveDmg * 0.75)
    }
    if (playerVulnerable) {
      effectiveDmg = Math.floor(effectiveDmg * 1.5)
    }
  }
  const hits = intent.hits ?? 1

  switch (intent.type) {
    case 'attack':
    case 'multi_attack':
    case 'attack_debuff':
      return {
        color: '#e5484d',
        bg: 'rgba(229, 72, 77, 0.14)',
        border: 'rgba(229, 72, 77, 0.42)',
        icon: <Swords className="w-3.5 h-3.5" />,
        primary:
          effectiveDmg > 0
            ? hits > 1
              ? `${effectiveDmg}×${hits}`
              : `${effectiveDmg}`
            : intent.label,
        secondary:
          intent.type === 'attack_debuff' && intent.status
            ? `+${intent.statusAmount ?? 1} ${STATUS_META[intent.status].short}`
            : intent.label,
      }
    case 'heavy_charge':
      return {
        color: '#f59e0b',
        bg: 'rgba(245, 158, 11, 0.16)',
        border: 'rgba(245, 158, 11, 0.48)',
        icon: <Flame className="w-3.5 h-3.5" />,
        primary: effectiveDmg > 0 ? `${effectiveDmg}` : 'CHARGE',
        secondary: intent.label,
      }
    case 'defend':
      return {
        color: '#2dd4bf',
        bg: 'rgba(45, 212, 191, 0.14)',
        border: 'rgba(45, 212, 191, 0.42)',
        icon: <Shield className="w-3.5 h-3.5" />,
        primary: intent.block ? `+${intent.block}` : 'GUARD',
        secondary: intent.label,
      }
    case 'debuff':
      return {
        color: '#84cc16',
        bg: 'rgba(132, 204, 22, 0.14)',
        border: 'rgba(132, 204, 22, 0.42)',
        icon: <AlertTriangle className="w-3.5 h-3.5" />,
        primary: intent.status
          ? `+${intent.statusAmount ?? 1} ${STATUS_META[intent.status].short}`
          : 'DEBUFF',
        secondary: intent.label,
      }
    case 'buff':
      return {
        color: '#f59e0b',
        bg: 'rgba(245, 158, 11, 0.14)',
        border: 'rgba(245, 158, 11, 0.42)',
        icon: <Zap className="w-3.5 h-3.5" />,
        primary: intent.selfStatus
          ? `+${intent.selfStatusAmount ?? 1} ${STATUS_META[intent.selfStatus].short}`
          : 'BUFF',
        secondary: intent.label,
      }
  }
}

function getEventDotColor(type: CombatEvent['type']): string {
  switch (type) {
    case 'damage':
    case 'enemy_defeated':
      return '#e5484d'
    case 'block':
      return '#2dd4bf'
    case 'overheat':
    case 'relic_trigger':
      return '#f59e0b'
    case 'status':
      return '#84cc16'
    case 'heal':
      return '#22c55e'
    default:
      return '#647182'
  }
}

export function BattleArena({
  combat,
  selectedEnemyUid,
  onSelectEnemy,
  onPlayCard,
  onEndTurn,
  onOpenPile,
}: BattleArenaProps) {
  const [popups, setPopups] = useState<FloatingPopup[]>([])
  const [shakingTargets, setShakingTargets] = useState<Record<string, boolean>>({})
  const [slashingTargets, setSlashingTargets] = useState<Record<string, boolean>>({})
  const [playerBlockPulse, setPlayerBlockPulse] = useState(false)
  const [hoveredCardIdx, setHoveredCardIdx] = useState<number | null>(null)
  const [logExpanded, setLogExpanded] = useState(false)

  const prevEventsLenRef = useRef<number>(combat.events.length)
  const combatSeedRef = useRef<string>(`${combat.seed}-${combat.enemies[0]?.uid ?? ''}`)

  const livingEnemies = useMemo(
    () => combat.enemies.filter((e) => e.hp > 0),
    [combat.enemies],
  )

  const effectiveTarget = useMemo(() => {
    const found = livingEnemies.find((e) => e.uid === selectedEnemyUid)
    return found ?? livingEnemies[0] ?? undefined
  }, [livingEnemies, selectedEnemyUid])

  // Watch combat.events delta to spawn floating damage/block/status numbers and hit animations
  useEffect(() => {
    const combatKey = `${combat.seed}-${combat.enemies[0]?.uid ?? ''}`
    if (combatSeedRef.current !== combatKey) {
      combatSeedRef.current = combatKey
      prevEventsLenRef.current = combat.events.length
      return
    }

    const prevLen = prevEventsLenRef.current
    const currLen = combat.events.length
    if (currLen <= prevLen) {
      prevEventsLenRef.current = currLen
      return
    }

    const added = combat.events.slice(prevLen)
    prevEventsLenRef.current = currLen

    const newPopups: FloatingPopup[] = []
    const shakeSet = new Set<string>()
    const slashSet = new Set<string>()
    let triggerPlayerBlock = false

    const resolveTargetKey = (rawTarget?: string): string | null => {
      if (!rawTarget) return null
      const lower = rawTarget.toLowerCase()
      if (lower === 'player' || lower === 'rig' || lower === 'self') return 'player'
      const matched = combat.enemies.find(
        (e) => e.uid === rawTarget || e.name.toLowerCase() === lower,
      )
      return matched ? matched.uid : null
    }

    added.forEach((ev, idx) => {
      const targetKey = resolveTargetKey(ev.target)
      if (!targetKey) return
      const offsetX = ((idx % 3) - 1) * 22

      if (ev.type === 'damage' && (ev.value ?? 0) > 0) {
        newPopups.push({
          id: `${ev.id}-${idx}`,
          targetKey,
          text: `-${ev.value}`,
          color: '#e5484d',
          offsetX,
        })
        shakeSet.add(targetKey)
        if (targetKey !== 'player') slashSet.add(targetKey)
      } else if (ev.type === 'overheat' && (ev.value ?? 0) > 0) {
        newPopups.push({
          id: `${ev.id}-${idx}`,
          targetKey: 'player',
          text: `-${ev.value} HEAT`,
          color: '#f59e0b',
          offsetX,
        })
        shakeSet.add('player')
      } else if (ev.type === 'block' && (ev.value ?? 0) > 0) {
        newPopups.push({
          id: `${ev.id}-${idx}`,
          targetKey,
          text: `+${ev.value} BLK`,
          color: '#2dd4bf',
          offsetX,
        })
        if (targetKey === 'player') triggerPlayerBlock = true
      } else if (ev.type === 'heal' && (ev.value ?? 0) > 0) {
        newPopups.push({
          id: `${ev.id}-${idx}`,
          targetKey,
          text: `+${ev.value} HP`,
          color: '#22c55e',
          offsetX,
        })
      } else if (ev.type === 'status' && ev.status && (ev.value ?? 0) > 0) {
        const meta = STATUS_META[ev.status]
        newPopups.push({
          id: `${ev.id}-${idx}`,
          targetKey,
          text: `+${ev.value} ${meta.short}`,
          color: meta.color,
          offsetX,
        })
      }
    })

    if (
      newPopups.length === 0 &&
      shakeSet.size === 0 &&
      slashSet.size === 0 &&
      !triggerPlayerBlock
    ) {
      return
    }

    const timers: number[] = []

    const startTimer = window.setTimeout(() => {
      if (newPopups.length > 0) {
        setPopups((prev) => [...prev, ...newPopups])
        const ids = new Set(newPopups.map((p) => p.id))
        timers.push(
          window.setTimeout(() => {
            setPopups((prev) => prev.filter((p) => !ids.has(p.id)))
          }, 950),
        )
      }

      if (shakeSet.size > 0) {
        setShakingTargets((prev) => {
          const next = { ...prev }
          for (const k of shakeSet) next[k] = true
          return next
        })
        timers.push(
          window.setTimeout(() => {
            setShakingTargets((prev) => {
              const next = { ...prev }
              for (const k of shakeSet) delete next[k]
              return next
            })
          }, 360),
        )
      }

      if (slashSet.size > 0) {
        setSlashingTargets((prev) => {
          const next = { ...prev }
          for (const k of slashSet) next[k] = true
          return next
        })
        timers.push(
          window.setTimeout(() => {
            setSlashingTargets((prev) => {
              const next = { ...prev }
              for (const k of slashSet) delete next[k]
              return next
            })
          }, 340),
        )
      }

      if (triggerPlayerBlock) {
        setPlayerBlockPulse(true)
        timers.push(window.setTimeout(() => setPlayerBlockPulse(false), 440))
      }
    }, 0)
    timers.push(startTimer)

    return () => {
      timers.forEach((t) => window.clearTimeout(t))
    }
  }, [combat.events, combat.enemies, combat.seed])

  const playerHpPct = Math.max(
    0,
    Math.min(100, Math.round((combat.playerHp / Math.max(1, combat.playerMaxHp)) * 100)),
  )
  const playerOverclock = combat.playerStatuses.overclock ?? 0
  const isOverheating = playerOverclock >= 4
  const isPlayerTurn = combat.phase === 'player_turn'

  const recentEvents = useMemo(
    () => combat.events.slice(-(logExpanded ? 10 : 3)).reverse(),
    [combat.events, logExpanded],
  )

  const handCount = combat.hand.length

  return (
    <div className="min-h-[calc(100vh-56px)] w-full flex flex-col justify-between px-4 py-3 gap-3 max-w-[1360px] mx-auto">
      {/* Top Combat Status Strip + Compact Collapsible Combat Log */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="px-3 py-1 rounded bg-[#161b22] border border-white/10 font-mono text-xs text-[#eef2f6] flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#f59e0b]" />
            <span>TURN {combat.turn}</span>
          </div>
          <span className="font-mono text-xs uppercase tracking-wider text-[#9aa5b4]">
            {isPlayerTurn ? 'OPERATOR PHASE' : 'HOSTILE EXECUTION'}
          </span>
          {combat.infiniteGuardTriggered && (
            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#f59e0b]/15 border border-[#f59e0b]/40 text-[#f59e0b]">
              LOOP GUARD ACTIVE
            </span>
          )}
        </div>

        {/* Collapsible Compact Event Log */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setLogExpanded((v) => !v)}
            className="btn-tactile flex items-center gap-2 px-3 py-1 rounded bg-[#161b22] hover:bg-[#1e2530] border border-white/10 text-xs text-[#9aa5b4] cursor-pointer"
          >
            <span className="font-mono text-[11px] text-[#eef2f6] truncate max-w-[280px] sm:max-w-[380px]">
              {recentEvents[0]?.text ?? 'Combat initialized.'}
            </span>
            {logExpanded ? (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            )}
          </button>

          {logExpanded && (
            <div className="absolute right-0 top-full mt-1.5 z-40 w-80 sm:w-96 chassis-elevated rounded-md p-3 space-y-1.5 max-h-60 overflow-y-auto">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#647182] pb-1 border-b border-white/8">
                Combat Telemetry Log
              </div>
              {recentEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-start gap-2 text-xs text-[#cbd5e1] leading-snug"
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                    style={{ backgroundColor: getEventDotColor(ev.type) }}
                  />
                  <span className="font-mono text-[10px] text-[#647182] shrink-0 mt-0.5">
                    T{ev.turn}
                  </span>
                  <span>{ev.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Arena Stage: Left = Player Cyber-Rig, Right = Enemy Roster */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center py-2">
        {/* LEFT: Player Cyber-Rig */}
        <section className="lg:col-span-4 flex flex-col items-center">
          <div
            className={`relative w-full max-w-[320px] chassis-panel rounded-md p-4 flex flex-col items-center gap-3 ${
              shakingTargets['player'] ? 'animate-hit-shake' : ''
            } ${isOverheating ? 'animate-overheat-pulse' : ''}`}
          >
            {/* Floating Combat Numbers for Player */}
            <div className="pointer-events-none absolute inset-x-0 top-10 z-30">
              {popups
                .filter((p) => p.targetKey === 'player')
                .map((p) => (
                  <span
                    key={p.id}
                    className="animate-damage-float absolute left-1/2 font-mono font-bold text-lg drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] whitespace-nowrap"
                    style={{
                      color: p.color,
                      marginLeft: p.offsetX,
                    }}
                  >
                    {p.text}
                  </span>
                ))}
            </div>

            {/* Rig Label & Overheat Alert */}
            <div className="w-full flex items-center justify-between">
              <div>
                <div className="font-display font-semibold text-sm text-[#eef2f6]">
                  RIG-09 OPERATOR
                </div>
                <div className="font-mono text-[10px] text-[#647182]">
                  CARDS PLAYED: {combat.cardsPlayedThisTurn} THIS TURN
                </div>
              </div>
              {isOverheating && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#f59e0b]/18 border border-[#f59e0b]/60 font-mono text-[10px] font-semibold text-[#f59e0b]">
                  <Flame className="w-3 h-3" />
                  OVERHEAT
                </span>
              )}
            </div>

            {/* Rig Artwork */}
            <div className="relative py-1">
              <PlayerRigArt
                overheating={isOverheating}
                shielded={combat.playerBlock > 0}
                className="w-40 h-40"
              />
            </div>

            {/* HP Bar + Block Badge */}
            <div className="w-full space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-1 font-mono text-sm">
                  <span className="font-semibold text-[#eef2f6]">
                    {combat.playerHp}
                  </span>
                  <span className="text-xs text-[#647182]">
                    / {combat.playerMaxHp} HP
                  </span>
                </div>

                {/* Block Shield Readout */}
                <div
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border font-mono text-xs font-semibold ${
                    playerBlockPulse ? 'animate-block-pulse' : ''
                  }`}
                  style={{
                    color: combat.playerBlock > 0 ? '#2dd4bf' : '#647182',
                    backgroundColor:
                      combat.playerBlock > 0
                        ? 'rgba(45, 212, 191, 0.14)'
                        : 'rgba(255, 255, 255, 0.03)',
                    borderColor:
                      combat.playerBlock > 0
                        ? 'rgba(45, 212, 191, 0.45)'
                        : 'rgba(255, 255, 255, 0.08)',
                  }}
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>{combat.playerBlock}</span>
                </div>
              </div>

              <div className="w-full h-2.5 rounded-xs bg-[#0b0e13] border border-white/10 overflow-hidden">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${playerHpPct}%`,
                    backgroundColor:
                      playerHpPct <= 30
                        ? '#e5484d'
                        : playerHpPct <= 60
                          ? '#f59e0b'
                          : '#22c55e',
                  }}
                />
              </div>

              {/* Player Active Statuses */}
              <StatusStrip statuses={combat.playerStatuses} />
            </div>
          </div>
        </section>

        {/* RIGHT: Hostile Enemy Roster */}
        <section className="lg:col-span-8 flex flex-wrap items-end justify-center gap-5">
          {combat.enemies.map((enemy) => {
            const isDead = enemy.hp <= 0
            const isSelected = !isDead && effectiveTarget?.uid === enemy.uid
            const hpPct = Math.max(
              0,
              Math.min(100, Math.round((enemy.hp / Math.max(1, enemy.maxHp)) * 100)),
            )
            const intent = getIntentDisplay(
              enemy.intent,
              enemy,
              (combat.playerStatuses.vulnerable ?? 0) > 0,
            )
            const enemyPopups = popups.filter((p) => p.targetKey === enemy.uid)
            const isBoss = enemy.tier === 'boss'

            return (
              <div
                key={enemy.uid}
                className={`flex flex-col items-center gap-2 transition-opacity duration-300 ${
                  isDead ? 'opacity-30 pointer-events-none' : ''
                }`}
              >
                {/* Animated Enemy Intent Badge */}
                {!isDead ? (
                  <div
                    className="animate-intent-bob inline-flex items-center gap-2 px-3 py-1 rounded border font-mono text-xs shadow-md"
                    style={{
                      color: intent.color,
                      backgroundColor: intent.bg,
                      borderColor: intent.border,
                    }}
                    title={intent.secondary}
                  >
                    {intent.icon}
                    <span className="font-bold text-[#eef2f6]">
                      {intent.primary}
                    </span>
                    <span className="text-[10px] opacity-85 hidden sm:inline">
                      {intent.secondary}
                    </span>
                  </div>
                ) : (
                  <div className="px-3 py-1 rounded border border-white/10 bg-[#12161e] font-mono text-[11px] text-[#647182]">
                    TERMINATED
                  </div>
                )}

                {/* Clickable Enemy Construct Card */}
                <button
                  id={`enemy-${enemy.uid}`}
                  data-testid={`enemy-${enemy.uid}`}
                  type="button"
                  disabled={isDead}
                  onClick={() => !isDead && onSelectEnemy(enemy.uid)}
                  className={[
                    'relative text-left chassis-panel rounded-md p-4 flex flex-col items-center gap-2.5 transition-all duration-150 cursor-pointer',
                    isBoss ? 'w-[280px]' : 'w-[228px]',
                    isSelected
                      ? 'border-[#e5484d]/80 bg-[#1b2029]'
                      : 'hover:border-white/25',
                    shakingTargets[enemy.uid] ? 'animate-hit-shake' : '',
                  ].join(' ')}
                >
                  {/* Target Crosshair Corner Brackets */}
                  {isSelected && (
                    <>
                      <span className="pointer-events-none absolute -top-1 -left-1 w-3.5 h-3.5 border-t-2 border-l-2 border-[#e5484d]" />
                      <span className="pointer-events-none absolute -top-1 -right-1 w-3.5 h-3.5 border-t-2 border-r-2 border-[#e5484d]" />
                      <span className="pointer-events-none absolute -bottom-1 -left-1 w-3.5 h-3.5 border-b-2 border-l-2 border-[#e5484d]" />
                      <span className="pointer-events-none absolute -bottom-1 -right-1 w-3.5 h-3.5 border-b-2 border-r-2 border-[#e5484d]" />
                      <span className="pointer-events-none absolute top-2 right-2 inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-[#e5484d]">
                        <Crosshair className="w-3 h-3" />
                        TARGET
                      </span>
                    </>
                  )}

                  {/* Slash Flash Effect on Damage */}
                  {slashingTargets[enemy.uid] && (
                    <svg
                      viewBox="0 0 120 120"
                      className="animate-slash-flash pointer-events-none absolute inset-0 m-auto w-28 h-28 z-30"
                      aria-hidden="true"
                    >
                      <line
                        x1="14"
                        y1="106"
                        x2="106"
                        y2="14"
                        stroke="#eef2f6"
                        strokeWidth="5"
                        strokeLinecap="square"
                      />
                      <line
                        x1="22"
                        y1="110"
                        x2="110"
                        y2="22"
                        stroke="#e5484d"
                        strokeWidth="3"
                      />
                    </svg>
                  )}

                  {/* Floating Combat Popups */}
                  <div className="pointer-events-none absolute inset-x-0 top-8 z-30">
                    {enemyPopups.map((p) => (
                      <span
                        key={p.id}
                        className="animate-damage-float absolute left-1/2 font-mono font-bold text-lg drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] whitespace-nowrap"
                        style={{
                          color: p.color,
                          marginLeft: p.offsetX,
                        }}
                      >
                        {p.text}
                      </span>
                    ))}
                  </div>

                  {/* Enemy Tier & Name */}
                  <div className="w-full text-center pt-0.5">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#647182]">
                      {enemy.tier === 'boss'
                        ? 'CORE BOSS'
                        : enemy.tier === 'elite'
                          ? 'ELITE HOSTILE'
                          : enemy.title}
                    </div>
                    <div className="font-display font-semibold text-sm text-[#eef2f6] truncate">
                      {enemy.name}
                    </div>
                  </div>

                  {/* Enemy Construct SVG */}
                  <EnemyArt
                    artKey={enemy.artKey}
                    tier={enemy.tier}
                    className={isBoss ? 'w-36 h-36' : 'w-28 h-28'}
                  />

                  {/* Enemy HP & Block */}
                  <div className="w-full space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-[#eef2f6]">
                        <strong>{Math.max(0, enemy.hp)}</strong>
                        <span className="text-[#647182]">/{enemy.maxHp}</span>
                      </span>

                      {enemy.block > 0 && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#2dd4bf]/15 border border-[#2dd4bf]/45 font-mono text-[11px] font-semibold text-[#2dd4bf]">
                          <Shield className="w-3 h-3" />
                          {enemy.block}
                        </span>
                      )}
                    </div>

                    <div className="w-full h-2 rounded-xs bg-[#0b0e13] border border-white/10 overflow-hidden">
                      <div
                        className="h-full transition-all duration-300 bg-[#e5484d]"
                        style={{ width: `${hpPct}%` }}
                      />
                    </div>

                    <StatusStrip statuses={enemy.statuses} align="center" />
                  </div>
                </button>
              </div>
            )
          })}
        </section>
      </div>

      {/* Bottom Deck Dock: Energy + Draw | Fanned Hand | End Turn + Discard/Exhaust */}
      <section className="w-full pt-2 pb-1">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          {/* Left Dock: Energy Core + Draw Pile */}
          <div className="lg:col-span-2 flex lg:flex-col items-center lg:items-start justify-between gap-3">
            {/* Energy Core */}
            <div className="chassis-panel rounded-md px-4 py-3 flex items-center gap-3 w-full max-w-[180px]">
              <div className="w-10 h-10 rounded bg-[#f59e0b]/15 border border-[#f59e0b]/45 flex items-center justify-center text-[#f59e0b] shrink-0">
                <Zap className="w-5 h-5 fill-current" />
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#647182]">
                  ENERGY
                </div>
                <div
                  data-testid="energy-readout"
                  className="font-mono text-xl font-bold leading-none text-[#eef2f6] mt-0.5"
                >
                  <span className="text-[#f59e0b]">{combat.playerEnergy}</span>
                  <span className="text-sm text-[#647182]">
                    /{combat.playerMaxEnergy}
                  </span>
                </div>
              </div>
            </div>

            {/* Draw Pile Button */}
            <button
              id="draw-pile-btn"
              data-testid="draw-pile-btn"
              type="button"
              onClick={() => onOpenPile('draw')}
              className="btn-tactile chassis-panel hover:border-[#2dd4bf]/45 rounded-md px-3.5 py-2 flex items-center justify-between gap-3 w-full max-w-[180px] cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 text-xs font-medium text-[#9aa5b4]">
                <Layers className="w-4 h-4 text-[#2dd4bf]" />
                Draw Pile
              </span>
              <span className="font-mono text-sm font-semibold text-[#eef2f6]">
                {combat.drawPile.length}
              </span>
            </button>
          </div>

          {/* Center Dock: Fanned Hand */}
          <div className="lg:col-span-8 flex items-end justify-center min-h-[262px] px-2 overflow-visible">
            {handCount === 0 ? (
              <div className="chassis-inset rounded-md px-6 py-8 text-center font-mono text-xs text-[#647182]">
                HAND EMPTY — PRESS <span className="text-[#eef2f6]">[E]</span> TO END TURN
              </div>
            ) : (
              <div className="flex items-end justify-center py-2">
                {combat.hand.map((cardInst, idx) => {
                  const def = getCardDef(cardInst.defId)
                  const targetUid =
                    def.target === 'enemy' ? effectiveTarget?.uid : undefined
                  const isPlayable =
                    isPlayerTurn && canPlayCard(combat, cardInst.uid, targetUid)
                  const isHovered = hoveredCardIdx === idx

                  // Gentle fan geometry
                  const mid = (handCount - 1) / 2
                  const rel = idx - mid
                  const maxAngle = handCount > 6 ? 2.2 : 3.2
                  const rotateDeg = isHovered ? 0 : rel * maxAngle
                  const translateY = isHovered ? -26 : Math.abs(rel) * (handCount > 6 ? 3 : 4.5)
                  const overlapPx =
                    handCount <= 4 ? 8 : handCount <= 6 ? -10 : handCount <= 8 ? -26 : -40

                  return (
                    <div
                      key={cardInst.uid}
                      className="animate-card-enter relative transition-transform duration-150"
                      style={{
                        marginLeft: idx === 0 ? 0 : overlapPx,
                        zIndex: isHovered ? 35 : idx + 1,
                        transform: `translateY(${translateY}px) rotate(${rotateDeg}deg) scale(${
                          isHovered ? 1.06 : 1
                        })`,
                      }}
                      onMouseEnter={() => setHoveredCardIdx(idx)}
                      onMouseLeave={() => setHoveredCardIdx(null)}
                    >
                      <CardView
                        id={`hand-card-${cardInst.uid}`}
                        testId={`hand-card-${cardInst.uid}`}
                        card={def}
                        combat={combat}
                        targetEnemy={effectiveTarget}
                        playable={isPlayable}
                        shortcutKey={idx < 9 ? String(idx + 1) : undefined}
                        onClick={() => onPlayCard(cardInst.uid, targetUid)}
                      />
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Right Dock: End Turn + Discard + Exhaust */}
          <div className="lg:col-span-2 flex lg:flex-col items-center lg:items-end justify-between gap-2.5">
            <button
              id="end-turn-btn"
              data-testid="end-turn-btn"
              type="button"
              disabled={!isPlayerTurn}
              onClick={onEndTurn}
              className="btn-tactile h-12 px-5 w-full max-w-[180px] rounded-md bg-[#f59e0b] hover:bg-[#fbbf24] disabled:bg-[#27303d] disabled:text-[#647182] text-[#0e1116] font-display font-bold text-sm tracking-[0.06em] uppercase inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed shadow-lg"
            >
              <SkipForward className="w-4 h-4" />
              <span>END TURN</span>
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-black/15 text-[#0e1116]">
                E
              </kbd>
            </button>

            <div className="flex lg:flex-col gap-2 w-full max-w-[180px]">
              <button
                id="discard-pile-btn"
                data-testid="discard-pile-btn"
                type="button"
                onClick={() => onOpenPile('discard')}
                className="btn-tactile chassis-panel hover:border-white/25 rounded-md px-3.5 py-2 flex items-center justify-between gap-2 flex-1 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 text-xs font-medium text-[#9aa5b4]">
                  <Archive className="w-4 h-4 text-[#9aa5b4]" />
                  Discard
                </span>
                <span className="font-mono text-sm font-semibold text-[#eef2f6]">
                  {combat.discardPile.length}
                </span>
              </button>

              <button
                id="exhaust-pile-btn"
                data-testid="exhaust-pile-btn"
                type="button"
                onClick={() => onOpenPile('exhaust')}
                className="btn-tactile chassis-panel hover:border-[#e5484d]/40 rounded-md px-3.5 py-2 flex items-center justify-between gap-2 flex-1 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 text-xs font-medium text-[#9aa5b4]">
                  <Trash2 className="w-4 h-4 text-[#e5484d]" />
                  Exhaust
                </span>
                <span className="font-mono text-sm font-semibold text-[#eef2f6]">
                  {combat.exhaustPile.length}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
