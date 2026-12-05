/**
 * Headless Monte Carlo Balance Simulator for OVERCLOCK // Procedural Roguelike Deckbuilder
 *
 * Runs 1,000 deterministic full runs (seeds 1..1000) across 4 distinct AI policies
 * (250 runs each) to measure win rates, floor progression, combat pacing, card win-rate
 * deltas, and infinite-loop / broken-combo exposure.
 *
 * Usage:
 *   npm run simulate
 *   npx tsx scripts/simulate.ts [--dump-json path/to/out.json]
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CARDS,
  canPlayCard,
  claimTreasure,
  createNewRun,
  endTurnInRun,
  enterMapNode,
  getCardDef,
  getSelectableNodeIds,
  pickRewardCard,
  playCardInRun,
  resolveEventChoice,
  restHeal,
  restRemoveCard,
  returnToMap,
  startRunFromTitle,
} from '../src/engine/index.ts'
import type {
  ArchetypeStat,
  BalanceTelemetry,
  CardDefinition,
  CardInstance,
  CombatState,
  EnemyInstance,
  MapNode,
  NerfedCardRecord,
  RunState,
  TopCardTelemetry,
} from '../src/engine/types.ts'

// ---------------------------------------------------------------------------
// Configuration & Applied Balance Changes Log
// ---------------------------------------------------------------------------

const TOTAL_RUNS = 1000
const RUNS_PER_ARCHETYPE = 250
const MAX_TURNS_PER_COMBAT = 60
const MAX_PLAYS_PER_TURN_SAFETY = 50
const INFINITE_TURN_THRESHOLD = 20
const HIGH_COMBO_FLAG_THRESHOLD = 18

/**
 * Recorded balance nerfs/adjustments applied after Pass 1 baseline testing.
 * Populated during iterative balance passes so `src/data/balanceTelemetry.json`
 * carries an accurate audit log for the UI Telemetry modal.
 */
const APPLIED_NERFS: NerfedCardRecord[] = [
  {
    cardId: 'prefetch_cache',
    cardName: 'Prefetch Cache',
    change: 'Added Exhaust (0 cost, Draw 2, Exhaust)',
    reason: 'Pass 1 infinite loop enabler: 43 turns >=18 cards (1,282 plays), tripped 30-card engine guard.',
  },
  {
    cardId: 'turbo_bus',
    cardName: 'Turbo Bus',
    change: 'Removed Draw 1 and added Exhaust (0 cost, +2 Energy, Exhaust)',
    reason: 'Pass 1 infinite loop co-enabler: 34 turns >=18 cards (1,016 plays), 92.5% WR across 214 runs.',
  },
  {
    cardId: 'dangling_ref',
    cardName: 'Dangling Ref',
    change: 'Memory Leak 5 -> 3 (kept 1 Weak)',
    reason: '99.2% WR in Pass 1 and +22.8pp WR delta outlier in Pass 2 (60.8% vs 38.0% baseline).',
  },
  {
    cardId: 'dampen_signal',
    cardName: 'Dampen Signal',
    change: 'Damage 6 -> 4, Weak 2 -> 1 (kept 4 Block)',
    reason: 'Pass 2 +26.4pp WR delta outlier (64.4% WR vs 38.0% baseline across 104 runs).',
  },
  {
    cardId: 'reactive_plating',
    cardName: 'Reactive Plating',
    change: 'Block 7 (+2/Firewall) -> 6 (+1/Firewall) (kept Retain, 2 Thorns)',
    reason: 'Pass 2 +20.4pp WR delta outlier (58.4% WR vs 38.0% baseline across 113 runs).',
  },
  {
    cardId: 'garbage_collector',
    cardName: 'Garbage Collector',
    change: 'Damage 8 -> 6, Leak scaling +3 -> +2, Heal 4 -> 3, added Exhaust',
    reason: 'Pass 1 97.3% WR (146 runs); unbounded repeatable healing and high burst.',
  },
  {
    cardId: 'zero_day_worm',
    cardName: 'Zero-Day Worm',
    change: 'AoE Memory Leak 6 -> 4, Vulnerable 2 -> 1, added Exhaust',
    reason: 'Pass 1 98.2% WR (165 runs); repeatable AoE DoT and Vulnerable amplification.',
  },
  {
    cardId: 'meltdown_beam',
    cardName: 'Meltdown Beam',
    change: 'Damage 14 -> 12, Overclock scaling +3 -> +2, self-damage 3 -> 2',
    reason: 'Pass 1 99.1% WR (114 runs); double-dipped with base Overclock (+5 dmg/stack).',
  },
  {
    cardId: 'arc_flurry',
    cardName: 'Arc Flurry',
    change: 'Damage 5x3 -> 4x3',
    reason: 'Pass 1 97.3% WR (113 runs); excessive triple-hit scaling with Overclock.',
  },
  {
    cardId: 'exploit_vector',
    cardName: 'Exploit Vector',
    change: 'Damage 9 -> 7, Vulnerable 2 -> 1 (kept Draw 1)',
    reason: 'Pass 1 97.5% WR (158 runs); overtuned 1-cost cantrip with 2 Vulnerable.',
  },
  {
    cardId: 'voltage_spike',
    cardName: 'Voltage Spike',
    change: 'Damage 7 -> 6 (kept +1 Overclock)',
    reason: 'Pass 1 100.0% WR (67 runs); trimmed early burst damage on Overclock ramp.',
  },
]

type PolicyId = 'overclock_aggro' | 'memory_leak_dot' | 'firewall_fortress' | 'combo_hunter'

interface PolicyConfig {
  id: PolicyId
  name: string
  seedStart: number
  seedEnd: number
  idealMaxDeckSize: number
}

const POLICIES: readonly PolicyConfig[] = [
  {
    id: 'overclock_aggro',
    name: 'Overclock Aggro',
    seedStart: 1,
    seedEnd: RUNS_PER_ARCHETYPE,
    idealMaxDeckSize: 20,
  },
  {
    id: 'memory_leak_dot',
    name: 'Memory Leak DoT',
    seedStart: RUNS_PER_ARCHETYPE + 1,
    seedEnd: RUNS_PER_ARCHETYPE * 2,
    idealMaxDeckSize: 21,
  },
  {
    id: 'firewall_fortress',
    name: 'Firewall Fortress',
    seedStart: RUNS_PER_ARCHETYPE * 2 + 1,
    seedEnd: RUNS_PER_ARCHETYPE * 3,
    idealMaxDeckSize: 22,
  },
  {
    id: 'combo_hunter',
    name: 'Combo Hunter',
    seedStart: RUNS_PER_ARCHETYPE * 3 + 1,
    seedEnd: TOTAL_RUNS,
    idealMaxDeckSize: 14,
  },
]

// ---------------------------------------------------------------------------
// Card Feature Analysis (data-driven from CardDefinition.effects)
// ---------------------------------------------------------------------------

interface CardFeatures {
  def: CardDefinition
  baseDamage: number
  hits: number
  totalBaseDamage: number
  isAoe: boolean
  damageScalingStatus?: string
  damageScalingMult: number
  hasDamageEqualBlock: boolean
  damageEqualBlockMult: number
  baseBlock: number
  blockScalingStatus?: string
  blockScalingMult: number
  drawAmount: number
  energyAmount: number
  netEnergy: number
  grantsOverclock: number
  grantsFirewall: number
  grantsThorns: number
  appliesMemoryLeak: number
  appliesMemoryLeakAoe: boolean
  doublesMemoryLeak: boolean
  doublesOverclock: boolean
  doublesFirewall: boolean
  appliesVulnerable: number
  appliesWeak: number
  cleansesStatus: boolean
  selfDamage: number
  healAmount: number
  exhaustsHand: number
  addsJunkCards: number
  isZeroCostPlayable: boolean
  isComboPiece: boolean
}

const featureCache = new Map<string, CardFeatures>()

function analyzeCard(def: CardDefinition): CardFeatures {
  const cached = featureCache.get(def.id)
  if (cached) return cached

  let baseDamage = 0
  let hits = 1
  let totalBaseDamage = 0
  let damageScalingStatus: string | undefined
  let damageScalingMult = 0
  let hasDamageEqualBlock = false
  let damageEqualBlockMult = 0
  let baseBlock = 0
  let blockScalingStatus: string | undefined
  let blockScalingMult = 0
  let drawAmount = 0
  let energyAmount = 0
  let grantsOverclock = 0
  let grantsFirewall = 0
  let grantsThorns = 0
  let appliesMemoryLeak = 0
  let appliesMemoryLeakAoe = false
  let doublesMemoryLeak = false
  let doublesOverclock = false
  let doublesFirewall = false
  let appliesVulnerable = 0
  let appliesWeak = 0
  let cleansesStatus = false
  let selfDamage = 0
  let healAmount = 0
  let exhaustsHand = 0
  let addsJunkCards = 0

  for (const eff of def.effects) {
    switch (eff.kind) {
      case 'damage': {
        const h = eff.hits ?? 1
        baseDamage += eff.amount
        hits = Math.max(hits, h)
        totalBaseDamage += eff.amount * h
        if (eff.scalingStatus) {
          damageScalingStatus = eff.scalingStatus
          damageScalingMult += (eff.scalingMultiplier ?? 1) * h
        }
        break
      }
      case 'damage_equal_block': {
        hasDamageEqualBlock = true
        damageEqualBlockMult += eff.multiplier ?? 1
        break
      }
      case 'block': {
        baseBlock += eff.amount
        if (eff.scalingStatus) {
          blockScalingStatus = eff.scalingStatus
          blockScalingMult += eff.scalingMultiplier ?? 1
        }
        break
      }
      case 'draw':
        drawAmount += eff.amount
        break
      case 'energy':
        energyAmount += eff.amount
        break
      case 'apply_status':
        if (eff.target === 'self') {
          if (eff.status === 'overclock') grantsOverclock += eff.amount
          if (eff.status === 'firewall') grantsFirewall += eff.amount
          if (eff.status === 'thorns') grantsThorns += eff.amount
        } else {
          if (eff.status === 'memory_leak') {
            appliesMemoryLeak += eff.amount
            if (eff.target === 'all_enemies') appliesMemoryLeakAoe = true
          }
          if (eff.status === 'vulnerable') appliesVulnerable += eff.amount
          if (eff.status === 'weak') appliesWeak += eff.amount
        }
        break
      case 'double_status':
        if (eff.status === 'memory_leak') doublesMemoryLeak = true
        if (eff.status === 'overclock') doublesOverclock = true
        if (eff.status === 'firewall') doublesFirewall = true
        break
      case 'cleanse_status':
        cleansesStatus = true
        break
      case 'self_damage':
        selfDamage += eff.amount
        break
      case 'heal':
        healAmount += eff.amount
        break
      case 'exhaust_random_hand':
        exhaustsHand += eff.count
        if (eff.drawPerExhausted) drawAmount += eff.count * eff.drawPerExhausted
        if (eff.blockPerExhausted) baseBlock += eff.count * eff.blockPerExhausted
        break
      case 'add_card_to_discard':
        addsJunkCards += eff.count ?? 1
        break
    }
  }

  const isZeroCostPlayable = !def.unplayable && def.cost === 0
  const netEnergy = energyAmount - def.cost
  const isComboPiece =
    !def.unplayable &&
    ((def.cost === 0 && (drawAmount > 0 || energyAmount > 0 || !def.exhaust)) ||
      netEnergy > 0 ||
      (drawAmount >= 2 && def.cost <= 1 && !def.exhaust) ||
      (drawAmount > 0 && energyAmount > 0))

  const features: CardFeatures = {
    def,
    baseDamage,
    hits,
    totalBaseDamage,
    isAoe: def.target === 'all_enemies',
    damageScalingStatus,
    damageScalingMult,
    hasDamageEqualBlock,
    damageEqualBlockMult,
    baseBlock,
    blockScalingStatus,
    blockScalingMult,
    drawAmount,
    energyAmount,
    netEnergy,
    grantsOverclock,
    grantsFirewall,
    grantsThorns,
    appliesMemoryLeak,
    appliesMemoryLeakAoe,
    doublesMemoryLeak,
    doublesOverclock,
    doublesFirewall,
    appliesVulnerable,
    appliesWeak,
    cleansesStatus,
    selfDamage,
    healAmount,
    exhaustsHand,
    addsJunkCards,
    isZeroCostPlayable,
    isComboPiece,
  }
  featureCache.set(def.id, features)
  return features
}

// ---------------------------------------------------------------------------
// Drafting & Non-Combat Heuristics
// ---------------------------------------------------------------------------

function scoreCardForDraft(
  def: CardDefinition,
  policy: PolicyConfig,
  run: RunState,
): number {
  if (def.unplayable) return -100
  const f = analyzeCard(def)

  let score = 0
  const deckSize = run.deck.length
  const existingCopies = run.deck.filter((c) => c.defId === def.id).length

  // Mild baseline quality
  if (def.rarity === 'rare') score += 4
  else if (def.rarity === 'uncommon') score += 2

  // Penalty for over-bloating deck
  if (deckSize >= policy.idealMaxDeckSize) {
    score -= (deckSize - policy.idealMaxDeckSize + 1) * 4.5
  }
  // Diminishing returns on 3+ copies of non-combo cards
  if (existingCopies >= 2 && policy.id !== 'combo_hunter') {
    score -= existingCopies * 4
  }

  switch (policy.id) {
    case 'overclock_aggro': {
      score += f.grantsOverclock * 11
      if (f.doublesOverclock) score += 14
      if (f.hits >= 2) score += f.hits * 8 + f.totalBaseDamage * 0.6
      else score += f.totalBaseDamage * 0.85
      if (f.damageScalingStatus === 'overclock') score += 14
      if (f.isAoe && f.totalBaseDamage > 0) score += 7
      score += f.appliesVulnerable * 6
      score += f.energyAmount * 7
      score += f.drawAmount * 5
      score += f.baseBlock * 0.45
      if (f.cleansesStatus) score += 8
      if (f.healAmount > 0) score += f.healAmount * 1.4
      if (f.selfDamage > 0 && run.playerHp < run.playerMaxHp * 0.5) {
        score -= f.selfDamage * 1.5
      }
      if (f.appliesMemoryLeak > 0 && f.totalBaseDamage === 0) score -= 5
      if (def.cost === 0) score += 5
      break
    }

    case 'memory_leak_dot': {
      score += f.appliesMemoryLeak * 7.5
      if (f.appliesMemoryLeakAoe) score += 10
      if (f.doublesMemoryLeak) score += 22
      if (f.damageScalingStatus === 'memory_leak') score += 15
      score += f.baseBlock * 0.9
      score += f.grantsFirewall * 5.5
      score += f.appliesWeak * 6
      score += f.drawAmount * 5
      score += f.energyAmount * 5
      score += f.healAmount * 1.5
      score += f.totalBaseDamage * 0.45
      if (f.grantsOverclock > 0 && f.appliesMemoryLeak === 0) score -= 4
      if (def.cost === 0) score += 4
      break
    }

    case 'firewall_fortress': {
      score += f.grantsFirewall * 11
      if (f.doublesFirewall) score += 16
      if (f.hasDamageEqualBlock) score += 24
      if (f.blockScalingStatus === 'firewall') score += 14
      score += f.grantsThorns * 8
      score += f.baseBlock * 1.15
      score += f.appliesWeak * 6.5
      score += f.healAmount * 1.5
      score += f.drawAmount * 4.5
      score += f.energyAmount * 6
      score += f.totalBaseDamage * 0.45
      if (f.selfDamage > 0) score -= f.selfDamage * 2
      if (def.cost === 0) score += 4
      break
    }

    case 'combo_hunter': {
      // Aggressively hunt infinite/OTK enablers: 0-cost, draw, energy generation, non-exhaust loops
      if (f.isZeroCostPlayable) score += 22
      score += f.drawAmount * 14
      score += f.energyAmount * 15
      if (f.netEnergy > 0) score += f.netEnergy * 16
      if (f.drawAmount > 0 && f.energyAmount > 0) score += 18
      if (f.isZeroCostPlayable && f.drawAmount > 0) score += 26
      if (f.isZeroCostPlayable && f.energyAmount > 0) score += 24
      if (!def.exhaust && f.isComboPiece) score += 14
      if (def.exhaust && f.drawAmount === 0 && f.energyAmount === 0) score -= 6
      if (f.exhaustsHand > 0) score += 10
      // Still need some payoff damage/scaling to kill enemies
      score += f.totalBaseDamage * 0.55
      score += f.grantsOverclock * 5
      score += f.appliesMemoryLeak * 3
      score += f.appliesVulnerable * 5
      score += f.baseBlock * 0.35
      // Strongly dislike heavy 2+ cost non-combo bricks
      if (def.cost >= 2 && f.energyAmount === 0 && f.drawAmount < 2) {
        score -= 16
      }
      // Love multiple copies of non-exhaust combo enablers
      if (!def.exhaust && (f.isZeroCostPlayable || f.netEnergy >= 0) && (f.drawAmount > 0 || f.energyAmount > 0)) {
        score += 10
      }
      break
    }
  }

  return score
}

function chooseDraftCard(run: RunState, policy: PolicyConfig): string | null {
  if (run.rewardCards.length === 0) return null

  let bestCard: CardDefinition | null = null
  let bestScore = -Infinity

  for (const card of run.rewardCards) {
    const score = scoreCardForDraft(card, policy, run)
    if (score > bestScore) {
      bestScore = score
      bestCard = card
    }
  }

  // Combo Hunter skips aggressively to stay lean and maximize draw cycles
  const skipThreshold = policy.id === 'combo_hunter'
    ? (run.deck.length >= 13 ? 16 : 6)
    : (run.deck.length >= policy.idealMaxDeckSize ? 10 : 3)

  if (!bestCard || bestScore < skipThreshold) {
    return null
  }
  return bestCard.id
}

function chooseNextMapNode(run: RunState, policy: PolicyConfig): string {
  const selectableIds = getSelectableNodeIds(run.map)
  if (selectableIds.length === 0) {
    throw new Error(`No selectable map nodes on floor ${run.floor} (seed ${run.seed})`)
  }
  if (selectableIds.length === 1) return selectableIds[0]

  const nodeById = new Map<string, MapNode>()
  for (const n of run.map.nodes) nodeById.set(n.id, n)

  const hpRatio = run.playerHp / Math.max(1, run.playerMaxHp)
  let bestId = selectableIds[0]
  let bestScore = -Infinity

  for (const id of selectableIds) {
    const node = nodeById.get(id)
    if (!node) continue
    let score = 0

    switch (node.type) {
      case 'boss':
        score = 100
        break
      case 'treasure':
        score = 45
        break
      case 'rest':
        if (hpRatio < 0.5) score = 60
        else if (hpRatio < 0.72) score = 38
        else if (policy.id === 'combo_hunter') score = 34 // loves removing starters
        else score = 22
        break
      case 'event':
        score = policy.id === 'combo_hunter' ? 32 : 26
        break
      case 'combat':
        score = 24
        break
      case 'elite':
        if (hpRatio < 0.55) score = 5
        else if (run.floor <= 1) score = 18
        else if (hpRatio >= 0.72) score = 36
        else score = 22
        break
    }

    // Small deterministic tie-breaker favoring nodes with more forward options
    score += node.connections.length * 0.5

    if (score > bestScore) {
      bestScore = score
      bestId = id
    }
  }

  return bestId
}

function handleRestNode(run: RunState, policy: PolicyConfig): RunState {
  const hpRatio = run.playerHp / Math.max(1, run.playerMaxHp)
  const healThreshold = policy.id === 'combo_hunter' ? 0.52 : 0.68

  if (hpRatio >= healThreshold && run.deck.length > 6) {
    // Prefer removing least-synergistic starter card
    const starterCandidates = run.deck.filter((c) => {
      const def = getCardDef(c.defId)
      return def.rarity === 'starter'
    })

    if (starterCandidates.length > 0) {
      let removeCard: CardInstance = starterCandidates[0]
      let worstPriority = -Infinity

      for (const c of starterCandidates) {
        const f = analyzeCard(getCardDef(c.defId))
        let removePriority = 0
        if (policy.id === 'overclock_aggro') {
          if (f.baseBlock > 0 && f.grantsOverclock === 0) removePriority = 10
          else if (f.totalBaseDamage > 0) removePriority = 5
          else removePriority = 1
        } else if (policy.id === 'firewall_fortress' || policy.id === 'memory_leak_dot') {
          if (f.totalBaseDamage > 0 && f.baseBlock === 0) removePriority = 10
          else if (f.grantsOverclock > 0) removePriority = 7
          else removePriority = 2
        } else {
          // Combo hunter removes 1-cost non-draw/non-energy starters aggressively
          if (f.baseBlock > 0 && f.grantsOverclock === 0) removePriority = 10
          else if (f.totalBaseDamage > 0) removePriority = 9
          else removePriority = 6
        }
        if (removePriority > worstPriority) {
          worstPriority = removePriority
          removeCard = c
        }
      }

      return restRemoveCard(run, removeCard.uid)
    }
  }

  return restHeal(run)
}

function handleEventNode(run: RunState, policy: PolicyConfig): RunState {
  if (!run.activeEvent || run.activeEvent.choices.length === 0) {
    return returnToMap(run)
  }

  let bestChoiceId = run.activeEvent.choices[0].id
  let bestScore = -Infinity

  for (const choice of run.activeEvent.choices) {
    const eff = choice.effect
    let score = 0

    if (eff.damage && eff.damage >= run.playerHp - 4) {
      score -= 1000 // never suicide in an event
    } else if (eff.damage) {
      const hpRatio = run.playerHp / Math.max(1, run.playerMaxHp)
      score -= eff.damage * (hpRatio < 0.55 ? 2.8 : 1.1)
    }

    if (eff.heal) {
      const missing = run.playerMaxHp - run.playerHp
      score += Math.min(missing, eff.heal) * 1.6
    }
    if (eff.gainRelic) score += 32
    if (eff.removeRandomStarter) {
      score += policy.id === 'combo_hunter' ? 30 : 18
    }
    if (eff.gainCardRarity) {
      if (eff.gainCardRarity === 'rare') score += 20
      else if (eff.gainCardRarity === 'uncommon') score += 12
      else score += 6
    }
    if (eff.gainGold) score += eff.gainGold * 0.15

    if (score > bestScore) {
      bestScore = score
      bestChoiceId = choice.id
    }
  }

  let next = resolveEventChoice(run, bestChoiceId)
  if (next.screen === 'event') {
    next = returnToMap(next)
  }
  return next
}

// ---------------------------------------------------------------------------
// Combat AI Tactics
// ---------------------------------------------------------------------------

function estimateEnemyIncomingDamage(enemy: EnemyInstance, combat: CombatState): number {
  if (enemy.hp <= 0) return 0
  const intent = enemy.intent
  if (!intent.damage || intent.damage <= 0) return 0

  let dmg = intent.damage + (enemy.statuses.overclock ?? 0) * 2
  if ((enemy.statuses.weak ?? 0) > 0) dmg = Math.floor(dmg * 0.75)
  if ((combat.playerStatuses.vulnerable ?? 0) > 0) dmg = Math.floor(dmg * 1.5)
  return Math.max(0, dmg) * (intent.hits ?? 1)
}

function estimateTotalIncomingDamage(combat: CombatState): number {
  let total = 0
  for (const e of combat.enemies) {
    total += estimateEnemyIncomingDamage(e, combat)
  }
  return total
}

function estimateCardDamageOnEnemy(
  f: CardFeatures,
  combat: CombatState,
  enemy: EnemyInstance,
): number {
  let perHit = 0
  if (f.hasDamageEqualBlock) {
    perHit += Math.floor(combat.playerBlock * f.damageEqualBlockMult)
  }
  if (f.baseDamage > 0 || f.damageScalingStatus) {
    let base = f.baseDamage
    if (f.damageScalingStatus) {
      const statusKey = f.damageScalingStatus as keyof CombatState['playerStatuses']
      const selfStacks = combat.playerStatuses[statusKey] ?? 0
      const enemyStacks = enemy.statuses[statusKey] ?? 0
      const stacks =
        f.damageScalingStatus === 'memory_leak' || f.damageScalingStatus === 'vulnerable'
          ? enemyStacks
          : selfStacks
      base += stacks * (f.damageScalingMult / Math.max(1, f.hits))
    }
    perHit += base
  }
  if (perHit <= 0) return 0

  perHit += (combat.playerStatuses.overclock ?? 0) * 2
  if ((combat.playerStatuses.weak ?? 0) > 0) perHit = Math.floor(perHit * 0.75)
  if ((enemy.statuses.vulnerable ?? 0) > 0) perHit = Math.floor(perHit * 1.5)

  return Math.max(0, perHit) * f.hits
}

function estimateTotalAffordableDamage(combat: CombatState): number {
  const living = combat.enemies.filter((e) => e.hp > 0)
  if (living.length === 0) return 0
  const primary = living[0]

  const playableAttacks = combat.hand
    .map((c) => ({ c, def: getCardDef(c.defId), f: analyzeCard(getCardDef(c.defId)) }))
    .filter(({ def, f }) => !def.unplayable && (f.totalBaseDamage > 0 || f.hasDamageEqualBlock))
    .map(({ def, f }) => {
      const dmg = f.isAoe
        ? living.reduce((sum, e) => sum + estimateCardDamageOnEnemy(f, combat, e), 0)
        : estimateCardDamageOnEnemy(f, combat, primary)
      return { cost: def.cost, dmg }
    })
    .sort((a, b) => b.dmg / Math.max(0.25, b.cost) - a.dmg / Math.max(0.25, a.cost))

  let energy = combat.playerEnergy
  let total = 0
  for (const atk of playableAttacks) {
    if (atk.cost <= energy) {
      energy -= atk.cost
      total += atk.dmg
    }
  }
  return total
}

function pickTargetEnemy(
  combat: CombatState,
  f: CardFeatures,
  policy: PolicyConfig,
): EnemyInstance | undefined {
  const living = combat.enemies.filter((e) => e.hp > 0)
  if (living.length === 0) return undefined
  if (living.length === 1) return living[0]

  // For Memory Leak doubling, target enemy with most existing Memory Leak
  if (f.doublesMemoryLeak) {
    return [...living].sort(
      (a, b) => (b.statuses.memory_leak ?? 0) - (a.statuses.memory_leak ?? 0) || b.hp - a.hp,
    )[0]
  }

  // For pure Memory Leak application, target highest-HP enemy so DoT gets full value
  if (f.appliesMemoryLeak > 0 && f.totalBaseDamage === 0) {
    return [...living].sort((a, b) => b.hp - a.hp)[0]
  }

  // For attacks: if any enemy can be killed immediately by this card, kill the highest-threat one!
  if (f.totalBaseDamage > 0 || f.hasDamageEqualBlock) {
    const killable = living.filter(
      (e) => estimateCardDamageOnEnemy(f, combat, e) >= e.hp + e.block,
    )
    if (killable.length > 0) {
      return [...killable].sort(
        (a, b) => estimateEnemyIncomingDamage(b, combat) - estimateEnemyIncomingDamage(a, combat),
      )[0]
    }
  }

  // For debuffs (weak): target enemy with highest incoming damage
  if (f.appliesWeak > 0 && f.totalBaseDamage === 0) {
    return [...living].sort(
      (a, b) => estimateEnemyIncomingDamage(b, combat) - estimateEnemyIncomingDamage(a, combat),
    )[0]
  }

  // Default focus fire: lowest effective HP (or highest threat for Memory Leak policy)
  if (policy.id === 'memory_leak_dot') {
    return [...living].sort(
      (a, b) => estimateEnemyIncomingDamage(b, combat) - estimateEnemyIncomingDamage(a, combat) || a.hp - b.hp,
    )[0]
  }

  return [...living].sort(
    (a, b) =>
      a.hp + a.block - (b.hp + b.block) ||
      estimateEnemyIncomingDamage(b, combat) - estimateEnemyIncomingDamage(a, combat),
  )[0]
}

function scoreCardPlayInCombat(
  card: CardInstance,
  combat: CombatState,
  policy: PolicyConfig,
  incomingDamage: number,
  lethalAvailable: boolean,
  hasPlayableBlockInHand: boolean,
  hasPlayableLeakInHand: boolean,
): { score: number; targetUid?: string } {
  const def = getCardDef(card.defId)
  const f = analyzeCard(def)
  const living = combat.enemies.filter((e) => e.hp > 0)
  const target = def.target === 'enemy' ? pickTargetEnemy(combat, f, policy) : undefined
  const targetUid = target?.uid

  if (!canPlayCard(combat, card.uid, targetUid)) {
    return { score: -9999, targetUid }
  }

  const neededBlock = Math.max(0, incomingDamage - combat.playerBlock)
  const currentOverclock = combat.playerStatuses.overclock ?? 0
  const hpRatio = combat.playerHp / Math.max(1, combat.playerMaxHp)
  let score = 0

  // --- Special Combo Hunter priority: chain 0-cost, draw, and energy generation relentlessly ---
  if (policy.id === 'combo_hunter') {
    if (f.netEnergy > 0) score += 90 + f.netEnergy * 25
    if (f.energyAmount > 0 && f.energyAmount >= def.cost) score += 60
    if (f.drawAmount > 0 && combat.hand.length < 10) {
      score += (def.cost === 0 ? 85 : 52) + f.drawAmount * 14
    }
    if (def.cost === 0) score += 45
  } else {
    // General energy & draw priority
    if (f.netEnergy > 0) score += 65 + f.netEnergy * 20
    if (f.drawAmount > 0 && combat.hand.length < 9) {
      const remainingEnergyAfter = combat.playerEnergy - def.cost + f.energyAmount
      if (remainingEnergyAfter >= 1 || def.cost === 0) {
        score += 32 + f.drawAmount * 10
      } else {
        score += 4
      }
    }
  }

  // --- Lethal rush ---
  if (lethalAvailable) {
    if (f.totalBaseDamage > 0 || f.hasDamageEqualBlock) {
      const dmg = f.isAoe
        ? living.reduce((s, e) => s + estimateCardDamageOnEnemy(f, combat, e), 0)
        : target
          ? estimateCardDamageOnEnemy(f, combat, target)
          : 0
      score += 55 + dmg * 2.5
    }
    if (f.grantsOverclock > 0 || f.appliesVulnerable > 0) score += 20
  }

  // --- Defense & Firewall ---
  if (f.baseBlock > 0 || f.grantsFirewall > 0) {
    const effBlock =
      f.baseBlock +
      (f.blockScalingStatus === 'firewall'
        ? (combat.playerStatuses.firewall ?? 0) * f.blockScalingMult
        : 0)

    if (neededBlock > 0 && !lethalAvailable) {
      const usefulness = Math.min(effBlock, neededBlock)
      const urgency = incomingDamage >= combat.playerHp ? 4.2 : hpRatio < 0.5 ? 2.8 : 2.1
      score += usefulness * urgency
      if (f.grantsFirewall > 0) score += f.grantsFirewall * (policy.id === 'firewall_fortress' ? 14 : 9)
    } else {
      // No immediate incoming damage needed
      if (f.grantsFirewall > 0) {
        score += f.grantsFirewall * (policy.id === 'firewall_fortress' ? 13 : 6)
      } else if (policy.id === 'firewall_fortress') {
        score += effBlock * 0.7 // block feeds damage_equal_block / firewall retain
      } else if (def.cost === 0) {
        score += 8
      } else {
        score += effBlock * 0.15
      }
    }
  }

  if (f.doublesFirewall) {
    const fw = combat.playerStatuses.firewall ?? 0
    score += fw > 0 ? fw * 9 : -15
  }

  if (f.grantsThorns > 0) {
    score += f.grantsThorns * (incomingDamage > 0 ? 7 : 4)
  }

  if (f.appliesWeak > 0 && incomingDamage > 0) {
    score += Math.min(incomingDamage * 0.25, 12) * 1.6
  }

  // --- Offense ---
  if (f.totalBaseDamage > 0 || f.hasDamageEqualBlock) {
    let totalDmg = 0
    let kills = 0
    if (f.isAoe) {
      for (const e of living) {
        const d = estimateCardDamageOnEnemy(f, combat, e)
        totalDmg += Math.min(d, e.hp + e.block)
        if (d >= e.hp + e.block) kills++
      }
    } else if (target) {
      const d = estimateCardDamageOnEnemy(f, combat, target)
      totalDmg = Math.min(d, target.hp + target.block)
      if (d >= target.hp + target.block) kills = 1
    }

    score += totalDmg * 1.45 + kills * 24

    // Delay damage_equal_block if we have playable block cards in hand to pump it first
    if (f.hasDamageEqualBlock) {
      if (combat.playerBlock === 0) score -= 22
      else if (hasPlayableBlockInHand && combat.playerEnergy > def.cost) score -= 14
      else score += combat.playerBlock * 0.6
    }
  }

  // --- Overclock management (watch thermal self-damage threshold >= 4) ---
  if (f.grantsOverclock > 0) {
    const nextOverclock = currentOverclock + f.grantsOverclock
    const aggroMult = policy.id === 'overclock_aggro' ? 1.3 : 1.0
    score += f.grantsOverclock * 9 * aggroMult
    if (nextOverclock >= 4 && !lethalAvailable) {
      if (combat.playerHp <= 18) score -= 24
      else if (hpRatio < 0.45) score -= 10
    }
  }
  if (f.doublesOverclock) {
    if (currentOverclock === 0) score -= 18
    else score += currentOverclock * 8 - (currentOverclock * 2 >= 4 && hpRatio < 0.4 ? 14 : 0)
  }

  // --- Memory Leak DoT ---
  if (f.appliesMemoryLeak > 0) {
    const targetsAffected = f.appliesMemoryLeakAoe ? living.length : 1
    const dotMult = policy.id === 'memory_leak_dot' ? 1.35 : 1.0
    // Extra priority before doubling cards
    score += f.appliesMemoryLeak * targetsAffected * 4.2 * dotMult
  }
  if (f.doublesMemoryLeak) {
    const targetLeak = target ? (target.statuses.memory_leak ?? 0) : 0
    if (targetLeak === 0) {
      score -= 25
    } else if (hasPlayableLeakInHand && combat.playerEnergy > def.cost) {
      score -= 8 // apply leak first, then double
    } else {
      score += targetLeak * 5.2
    }
  }

  if (f.appliesVulnerable > 0 && target && (target.statuses.vulnerable ?? 0) === 0) {
    score += 14
  }

  // --- Sustain & Cleanse ---
  if (f.healAmount > 0) {
    const missing = combat.playerMaxHp - combat.playerHp
    score += Math.min(missing, f.healAmount) * 2.2
  }
  if (f.cleansesStatus) {
    const hasBadStatus =
      (combat.playerStatuses.memory_leak ?? 0) > 0 ||
      (combat.playerStatuses.vulnerable ?? 0) > 0 ||
      (combat.playerStatuses.weak ?? 0) > 0 ||
      (currentOverclock >= 4 && hpRatio < 0.55)
    score += hasBadStatus ? 22 : -6
  }
  if (f.selfDamage > 0) {
    if (f.selfDamage >= combat.playerHp) score -= 1000
    else score -= f.selfDamage * (hpRatio < 0.4 ? 2.5 : 0.8)
  }

  // Slight efficiency normalization by cost
  if (def.cost === 0) score += 6
  else if (def.cost >= 2 && neededBlock > 0 && f.baseBlock === 0 && !lethalAvailable) {
    score -= 6
  }

  return { score, targetUid }
}

// ---------------------------------------------------------------------------
// Telemetry & Run Execution
// ---------------------------------------------------------------------------

interface CardAccumulator {
  cardId: string
  name: string
  rarity: CardDefinition['rarity']
  draftPicks: number
  runsInFinalDeck: number
  winsWithCardInFinalDeck: number
  totalPlays: number
  runsPlayedIn: number
  highTurnInvolvements: number // count of >=18-card or infiniteGuard turns containing this card
  highTurnPlays: number
}

interface ArchetypeAccumulator {
  name: string
  runs: number
  wins: number
  totalFloor: number
  totalCombats: number
  totalCombatTurns: number
  infiniteLoopsDetected: number
  maxCardsSingleTurn: number
  totalFinalDeckSize: number
}

interface SimulationSummary {
  telemetry: BalanceTelemetry
  archetypeDetails: ArchetypeAccumulator[]
  cardStats: CardAccumulator[]
  totalCombats: number
  totalCombatTurns: number
  highComboTurnsDetected: number // >= 18 cards/turn
  flaggedInfiniteCards: Array<{ cardId: string; name: string; highTurnInvolvements: number; highTurnPlays: number }>
  flaggedOverpoweredCards: Array<{ cardId: string; name: string; picks: number; winRate: number; delta: number }>
  flaggedArchetypes: Array<{ name: string; winRate: number; reason: string }>
}

function runSingleSimulation(
  seed: number,
  policy: PolicyConfig,
  cardMap: Map<string, CardAccumulator>,
  archAcc: ArchetypeAccumulator,
): {
  won: boolean
  floor: number
  combats: number
  combatTurns: number
  infiniteLoops: number
  highComboTurns: number
  maxCardsTurn: number
} {
  let run = createNewRun(seed)
  run = startRunFromTitle(run, seed)

  let combatsCount = 0
  let combatTurnsCount = 0
  let infiniteLoopsInRun = 0
  let highComboTurnsInRun = 0
  let maxCardsTurnInRun = 0
  const playedInThisRun = new Set<string>()

  let safetySteps = 0
  const MAX_RUN_STEPS = 500

  while (run.screen !== 'victory' && run.screen !== 'defeat' && safetySteps < MAX_RUN_STEPS) {
    safetySteps++

    if (run.screen === 'map') {
      const nextNodeId = chooseNextMapNode(run, policy)
      run = enterMapNode(run, nextNodeId)
      continue
    }

    if (run.screen === 'combat') {
      combatsCount++
      let turnsInThisCombat = 0
      let infiniteInThisCombat = false

      while (run.screen === 'combat' && run.combat && turnsInThisCombat < MAX_TURNS_PER_COMBAT) {
        turnsInThisCombat++
        combatTurnsCount++

        let cardsPlayedThisTurn = 0
        const turnCardCounts = new Map<string, number>()
        let trippedGuardThisTurn = false

        while (
          run.screen === 'combat' &&
          run.combat &&
          run.combat.phase === 'player_turn' &&
          cardsPlayedThisTurn < MAX_PLAYS_PER_TURN_SAFETY
        ) {
          const combat = run.combat
          const wasGuardBefore = combat.infiniteGuardTriggered

          const incomingDamage = estimateTotalIncomingDamage(combat)
          const totalEnemyEffectiveHp = combat.enemies
            .filter((e) => e.hp > 0)
            .reduce((s, e) => s + e.hp + e.block, 0)
          const lethalAvailable = estimateTotalAffordableDamage(combat) >= totalEnemyEffectiveHp

          let hasPlayableBlockInHand = false
          let hasPlayableLeakInHand = false
          for (const h of combat.hand) {
            const hd = getCardDef(h.defId)
            if (hd.unplayable || hd.cost > combat.playerEnergy) continue
            const hf = analyzeCard(hd)
            if (hf.baseBlock > 0 && !hf.hasDamageEqualBlock) hasPlayableBlockInHand = true
            if (hf.appliesMemoryLeak > 0) hasPlayableLeakInHand = true
          }

          let bestCard: CardInstance | null = null
          let bestTargetUid: string | undefined
          let bestScore = -Infinity

          for (const card of combat.hand) {
            const res = scoreCardPlayInCombat(
              card,
              combat,
              policy,
              incomingDamage,
              lethalAvailable,
              hasPlayableBlockInHand,
              hasPlayableLeakInHand,
            )
            if (res.score > bestScore) {
              bestScore = res.score
              bestCard = card
              bestTargetUid = res.targetUid
            }
          }

          // Stop playing if nothing playable or best move is strongly negative (e.g., self-lethal)
          if (!bestCard || bestScore <= -50) {
            break
          }

          const beforeHandLen = combat.hand.length
          const beforeEnergy = combat.playerEnergy
          const beforeCardsPlayed = combat.cardsPlayedTotal
          const playedDefId = bestCard.defId

          run = playCardInRun(run, bestCard.uid, bestTargetUid)

          // Verify state progressed to prevent infinite no-op loop
          if (
            run.screen === 'combat' &&
            run.combat &&
            run.combat.cardsPlayedTotal === beforeCardsPlayed &&
            run.combat.hand.length === beforeHandLen &&
            run.combat.playerEnergy === beforeEnergy
          ) {
            break
          }

          cardsPlayedThisTurn++
          turnCardCounts.set(playedDefId, (turnCardCounts.get(playedDefId) ?? 0) + 1)
          playedInThisRun.add(playedDefId)

          const cAcc = cardMap.get(playedDefId)
          if (cAcc) cAcc.totalPlays++

          if (run.combat?.infiniteGuardTriggered) {
            infiniteInThisCombat = true
            if (!wasGuardBefore) {
              trippedGuardThisTurn = true
            }
          }
          if (run.combat && run.combat.maxCardsPlayedSingleTurn > maxCardsTurnInRun) {
            maxCardsTurnInRun = run.combat.maxCardsPlayedSingleTurn
          }
        }

        if (cardsPlayedThisTurn > maxCardsTurnInRun) {
          maxCardsTurnInRun = cardsPlayedThisTurn
        }
        if (run.stats.maxSingleTurnCards > maxCardsTurnInRun) {
          maxCardsTurnInRun = run.stats.maxSingleTurnCards
        }

        if (trippedGuardThisTurn || cardsPlayedThisTurn >= INFINITE_TURN_THRESHOLD) {
          infiniteInThisCombat = true
        }
        if (trippedGuardThisTurn || cardsPlayedThisTurn >= HIGH_COMBO_FLAG_THRESHOLD) {
          highComboTurnsInRun++
          for (const [cid, cnt] of turnCardCounts.entries()) {
            const cAcc = cardMap.get(cid)
            if (cAcc) {
              cAcc.highTurnInvolvements++
              cAcc.highTurnPlays += cnt
            }
          }
        }

        if (run.screen === 'combat' && run.combat && run.combat.phase === 'player_turn') {
          run = endTurnInRun(run)
        } else {
          break
        }
      }

      if (infiniteInThisCombat) {
        infiniteLoopsInRun++
      }

      // If hard combat turn cap hit without resolving, force defeat for safety
      if (run.screen === 'combat' && turnsInThisCombat >= MAX_TURNS_PER_COMBAT) {
        run = { ...run, screen: 'defeat' }
        break
      }
      continue
    }

    if (run.screen === 'reward') {
      const pickedId = chooseDraftCard(run, policy)
      if (pickedId) {
        const cAcc = cardMap.get(pickedId)
        if (cAcc) cAcc.draftPicks++
      }
      run = pickRewardCard(run, pickedId)
      continue
    }

    if (run.screen === 'treasure') {
      run = claimTreasure(run)
      if (run.screen === 'treasure') {
        run = returnToMap(run)
      }
      continue
    }

    if (run.screen === 'rest') {
      run = handleRestNode(run, policy)
      if (run.screen === 'rest') {
        run = returnToMap(run)
      }
      continue
    }

    if (run.screen === 'event') {
      run = handleEventNode(run, policy)
      continue
    }

    // Fallback: return to map
    run = returnToMap(run)
  }

  const won = run.screen === 'victory'
  const uniqueFinalDeckCards = new Set<string>(run.deck.map((c) => c.defId))
  for (const cid of uniqueFinalDeckCards) {
    const cAcc = cardMap.get(cid)
    if (cAcc) {
      cAcc.runsInFinalDeck++
      if (won) cAcc.winsWithCardInFinalDeck++
    }
  }
  for (const cid of playedInThisRun) {
    const cAcc = cardMap.get(cid)
    if (cAcc) cAcc.runsPlayedIn++
  }

  archAcc.runs++
  if (won) archAcc.wins++
  archAcc.totalFloor += run.floor
  archAcc.totalCombats += combatsCount
  archAcc.totalCombatTurns += combatTurnsCount
  archAcc.infiniteLoopsDetected += infiniteLoopsInRun
  archAcc.maxCardsSingleTurn = Math.max(archAcc.maxCardsSingleTurn, maxCardsTurnInRun)
  archAcc.totalFinalDeckSize += run.deck.length

  return {
    won,
    floor: run.floor,
    combats: combatsCount,
    combatTurns: combatTurnsCount,
    infiniteLoops: infiniteLoopsInRun,
    highComboTurns: highComboTurnsInRun,
    maxCardsTurn: maxCardsTurnInRun,
  }
}

function round(n: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(n * factor) / factor
}

function runAllSimulations(): SimulationSummary {
  const cardMap = new Map<string, CardAccumulator>()
  for (const card of CARDS) {
    cardMap.set(card.id, {
      cardId: card.id,
      name: card.name,
      rarity: card.rarity,
      draftPicks: 0,
      runsInFinalDeck: 0,
      winsWithCardInFinalDeck: 0,
      totalPlays: 0,
      runsPlayedIn: 0,
      highTurnInvolvements: 0,
      highTurnPlays: 0,
    })
  }

  const archetypeDetails: ArchetypeAccumulator[] = []
  let totalWins = 0
  let totalFloor = 0
  let totalCombats = 0
  let totalCombatTurns = 0
  let totalInfiniteLoops = 0
  let totalHighComboTurns = 0
  let globalMaxCardsTurn = 0

  for (const policy of POLICIES) {
    const archAcc: ArchetypeAccumulator = {
      name: policy.name,
      runs: 0,
      wins: 0,
      totalFloor: 0,
      totalCombats: 0,
      totalCombatTurns: 0,
      infiniteLoopsDetected: 0,
      maxCardsSingleTurn: 0,
      totalFinalDeckSize: 0,
    }

    for (let seed = policy.seedStart; seed <= policy.seedEnd; seed++) {
      const res = runSingleSimulation(seed, policy, cardMap, archAcc)
      if (res.won) totalWins++
      totalFloor += res.floor
      totalCombats += res.combats
      totalCombatTurns += res.combatTurns
      totalInfiniteLoops += res.infiniteLoops
      totalHighComboTurns += res.highComboTurns
      if (res.maxCardsTurn > globalMaxCardsTurn) {
        globalMaxCardsTurn = res.maxCardsTurn
      }
    }

    archetypeDetails.push(archAcc)
  }

  const overallWinRate = totalWins / TOTAL_RUNS
  const avgFloorReached = totalFloor / TOTAL_RUNS
  const avgCombatTurns = totalCombats > 0 ? totalCombatTurns / totalCombats : 0

  const cardStats = Array.from(cardMap.values())

  // Flagging rules
  const flaggedInfiniteCards = cardStats
    .filter((c) => c.highTurnInvolvements > 0)
    .map((c) => ({
      cardId: c.cardId,
      name: c.name,
      highTurnInvolvements: c.highTurnInvolvements,
      highTurnPlays: c.highTurnPlays,
    }))
    .sort((a, b) => b.highTurnInvolvements - a.highTurnInvolvements || b.highTurnPlays - a.highTurnPlays)

  const flaggedOverpoweredCards = cardStats
    .filter((c) => c.rarity !== 'starter' && c.runsInFinalDeck >= 25)
    .map((c) => {
      const wr = c.winsWithCardInFinalDeck / c.runsInFinalDeck
      const delta = wr - overallWinRate
      return {
        cardId: c.cardId,
        name: c.name,
        picks: c.runsInFinalDeck,
        winRate: wr,
        delta,
      }
    })
    .filter((c) => c.delta > 0.18 || c.winRate > 0.78)
    .sort((a, b) => b.delta - a.delta)

  const flaggedArchetypes: Array<{ name: string; winRate: number; reason: string }> = []
  for (const a of archetypeDetails) {
    const wr = a.wins / Math.max(1, a.runs)
    if (wr > 0.75) {
      flaggedArchetypes.push({ name: a.name, winRate: wr, reason: 'Win rate > 75% (overtuned)' })
    } else if (wr < 0.15) {
      flaggedArchetypes.push({ name: a.name, winRate: wr, reason: 'Win rate < 15% (undertuned)' })
    }
  }

  const topCards: TopCardTelemetry[] = cardStats
    .filter((c) => c.rarity !== 'starter' && c.runsInFinalDeck >= 10)
    .map((c) => ({
      cardId: c.cardId,
      name: c.name,
      winRateWithCard: round(c.winsWithCardInFinalDeck / c.runsInFinalDeck, 4),
      pickCount: c.runsInFinalDeck,
      avgPlaysPerRun: round(c.totalPlays / Math.max(1, c.runsPlayedIn), 2),
    }))
    .sort((a, b) => b.winRateWithCard - a.winRateWithCard || b.pickCount - a.pickCount)
    .slice(0, 12)

  const archetypeStats: ArchetypeStat[] = archetypeDetails.map((a) => ({
    name: a.name,
    runs: a.runs,
    winRate: round(a.wins / Math.max(1, a.runs), 4),
  }))

  const telemetry: BalanceTelemetry = {
    generatedAt: new Date().toISOString(),
    runsSimulated: TOTAL_RUNS,
    winRate: round(overallWinRate, 4),
    avgFloorReached: round(avgFloorReached, 2),
    avgCombatTurns: round(avgCombatTurns, 2),
    infiniteLoopsDetected: totalInfiniteLoops,
    maxCardsSingleTurn: globalMaxCardsTurn,
    nerfedCards: APPLIED_NERFS,
    topCards,
    archetypeStats,
  }

  return {
    telemetry,
    archetypeDetails,
    cardStats,
    totalCombats,
    totalCombatTurns,
    highComboTurnsDetected: totalHighComboTurns,
    flaggedInfiniteCards,
    flaggedOverpoweredCards,
    flaggedArchetypes,
  }
}

// ---------------------------------------------------------------------------
// Terminal Reporting
// ---------------------------------------------------------------------------

function pct(n: number): string {
  return `${(n * 100).toFixed(1)}%`
}

function signedPct(n: number): string {
  const s = (n * 100).toFixed(1)
  return n >= 0 ? `+${s}%` : `${s}%`
}

function pad(str: string, width: number, right = false): string {
  if (str.length >= width) return str.slice(0, width)
  return right ? ' '.repeat(width - str.length) + str : str + ' '.repeat(width - str.length)
}

function printSummary(summary: SimulationSummary, elapsedMs: number): void {
  const t = summary.telemetry
  const line = '='.repeat(86)
  const thin = '-'.repeat(86)

  console.log(`\n${line}`)
  console.log(`  OVERCLOCK // MONTE CARLO BALANCE SIMULATION (${t.runsSimulated} RUNS in ${(elapsedMs / 1000).toFixed(2)}s)`)
  console.log(line)
  console.log(`  Overall Win Rate        : ${pct(t.winRate)} (${Math.round(t.winRate * t.runsSimulated)} / ${t.runsSimulated})`)
  console.log(`  Avg Floor Reached       : ${t.avgFloorReached.toFixed(2)} / 8.00`)
  console.log(`  Avg Combat Turns        : ${t.avgCombatTurns.toFixed(2)} (${summary.totalCombats} total combats)`)
  console.log(`  Infinite Loops Detected : ${t.infiniteLoopsDetected} combats (guard or >=20 cards/turn)`)
  console.log(`  High-Combo Turns (>=18) : ${summary.highComboTurnsDetected} turns`)
  console.log(`  Max Cards Single Turn   : ${t.maxCardsSingleTurn}`)
  console.log(thin)

  console.log('  ARCHETYPE BREAKDOWN (250 runs each)')
  console.log(
    `  ${pad('Archetype', 20)} ${pad('WinRate', 9, true)} ${pad('AvgFlr', 8, true)} ${pad('AvgTrn', 8, true)} ${pad('InfLoop', 9, true)} ${pad('MaxCard', 9, true)} ${pad('AvgDeck', 9, true)}`,
  )
  for (const a of summary.archetypeDetails) {
    const wr = a.wins / Math.max(1, a.runs)
    const af = a.totalFloor / Math.max(1, a.runs)
    const at = a.totalCombatTurns / Math.max(1, a.totalCombats)
    const ad = a.totalFinalDeckSize / Math.max(1, a.runs)
    console.log(
      `  ${pad(a.name, 20)} ${pad(pct(wr), 9, true)} ${pad(af.toFixed(2), 8, true)} ${pad(at.toFixed(2), 8, true)} ${pad(String(a.infiniteLoopsDetected), 9, true)} ${pad(String(a.maxCardsSingleTurn), 9, true)} ${pad(ad.toFixed(1), 9, true)}`,
    )
  }

  console.log(thin)
  console.log('  DRAFTABLE CARD PERFORMANCE (sorted by Win Rate in Final Deck)')
  console.log(
    `  ${pad('Card ID', 22)} ${pad('Name', 20)} ${pad('InDeck', 7, true)} ${pad('WinRate', 8, true)} ${pad('Delta', 8, true)} ${pad('Plays/R', 8, true)} ${pad('>=18Trn', 8, true)}`,
  )

  const draftable = summary.cardStats
    .filter((c) => c.rarity !== 'starter')
    .sort((a, b) => {
      const wrA = a.runsInFinalDeck > 0 ? a.winsWithCardInFinalDeck / a.runsInFinalDeck : -1
      const wrB = b.runsInFinalDeck > 0 ? b.winsWithCardInFinalDeck / b.runsInFinalDeck : -1
      return wrB - wrA || b.runsInFinalDeck - a.runsInFinalDeck
    })

  for (const c of draftable) {
    const wr = c.runsInFinalDeck > 0 ? c.winsWithCardInFinalDeck / c.runsInFinalDeck : 0
    const delta = c.runsInFinalDeck > 0 ? wr - t.winRate : 0
    const avgPlays = c.totalPlays / Math.max(1, c.runsPlayedIn)
    console.log(
      `  ${pad(c.cardId, 22)} ${pad(c.name, 20)} ${pad(String(c.runsInFinalDeck), 7, true)} ${pad(pct(wr), 8, true)} ${pad(signedPct(delta), 8, true)} ${pad(avgPlays.toFixed(2), 8, true)} ${pad(String(c.highTurnInvolvements), 8, true)}`,
    )
  }

  console.log(thin)
  console.log('  BALANCE AUDIT FLAGS')
  const hasAnyFlag =
    summary.flaggedInfiniteCards.length > 0 ||
    summary.flaggedOverpoweredCards.length > 0 ||
    summary.flaggedArchetypes.length > 0 ||
    t.winRate < 0.2 ||
    t.winRate > 0.75

  if (!hasAnyFlag) {
    console.log('  [PASS] 0 infinite loops, 0 overpowered card outliers, all archetypes healthy.')
  } else {
    if (t.winRate < 0.2 || t.winRate > 0.75) {
      console.log(`  [FLAG] Overall win rate out of healthy [20%-75%] band: ${pct(t.winRate)}`)
    }
    for (const fa of summary.flaggedArchetypes) {
      console.log(`  [FLAG] Archetype "${fa.name}": ${pct(fa.winRate)} — ${fa.reason}`)
    }
    for (const fc of summary.flaggedInfiniteCards.slice(0, 10)) {
      console.log(
        `  [FLAG] Infinite/High-Combo Card "${fc.cardId}" (${fc.name}): involved in ${fc.highTurnInvolvements} turns >=18 cards (${fc.highTurnPlays} plays in those turns)`,
      )
    }
    for (const fo of summary.flaggedOverpoweredCards) {
      console.log(
        `  [FLAG] Overpowered Card "${fo.cardId}" (${fo.name}): ${pct(fo.winRate)} WR (${signedPct(fo.delta)} delta, ${fo.picks} runs)`,
      )
    }
  }
  console.log(`${line}\n`)
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main(): void {
  const startedAt = Date.now()
  const summary = runAllSimulations()
  const elapsedMs = Date.now() - startedAt

  printSummary(summary, elapsedMs)

  const __filename = fileURLToPath(import.meta.url)
  const __dirname = path.dirname(__filename)
  const projectRoot = path.resolve(__dirname, '..')
  const telemetryPath = path.join(projectRoot, 'src', 'data', 'balanceTelemetry.json')

  fs.mkdirSync(path.dirname(telemetryPath), { recursive: true })
  fs.writeFileSync(telemetryPath, `${JSON.stringify(summary.telemetry, null, 2)}\n`, 'utf8')
  console.log(`Wrote telemetry to ${telemetryPath}`)

  // Optional --dump-json <file> for capturing Pass 1 / Pass 2 full diagnostic snapshots
  const dumpIdx = process.argv.indexOf('--dump-json')
  if (dumpIdx !== -1 && process.argv[dumpIdx + 1]) {
    const dumpPath = path.resolve(process.argv[dumpIdx + 1])
    fs.mkdirSync(path.dirname(dumpPath), { recursive: true })
    fs.writeFileSync(dumpPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8')
    console.log(`Wrote full diagnostic dump to ${dumpPath}`)
  }
}

main()
