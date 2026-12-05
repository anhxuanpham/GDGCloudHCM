import type { CombatState, EnemyDefinition, EnemyInstance, EnemyIntent } from './types'
import { pickRandom, randInt } from './rng'

/**
 * 10 distinct cyber-construct enemies: 6 normal, 3 elite, and 1 multi-phase Boss.
 */
export const ENEMIES: EnemyDefinition[] = [
  // =========================================================================
  // NORMAL ENEMIES (6)
  // =========================================================================
  {
    id: 'scrap_drone',
    name: 'Scrap Drone',
    title: 'Patrol Unit',
    tier: 'normal',
    maxHp: 36,
    artKey: 'drone',
    flavor: 'A jittery maintenance quad-rotor welded with scrap arc-emitters.',
    intentPattern: [
      { type: 'attack', label: 'Arc Rivet', damage: 9, hits: 1 },
      {
        type: 'defend',
        label: 'Overdrive Shell',
        block: 6,
        selfStatus: 'overclock',
        selfStatusAmount: 1,
      },
      { type: 'attack', label: 'Buzzsaw Dive', damage: 10, hits: 1 },
    ],
  },
  {
    id: 'bit_mite',
    name: 'Bit Mite',
    title: 'Heap Parasite',
    tier: 'normal',
    maxHp: 32,
    artKey: 'mite',
    flavor: 'Chews straight through unguarded memory pages, leaving bleeding pointers.',
    intentPattern: [
      {
        type: 'attack_debuff',
        label: 'Pointer Bite',
        damage: 7,
        hits: 1,
        status: 'memory_leak',
        statusAmount: 2,
      },
      { type: 'attack', label: 'Buffer Gnaw', damage: 9, hits: 1 },
      {
        type: 'debuff',
        label: 'Heap Rot',
        status: 'memory_leak',
        statusAmount: 3,
      },
    ],
  },
  {
    id: 'firewall_turret',
    name: 'Firewall Turret',
    title: 'Static Bastion',
    tier: 'normal',
    maxHp: 44,
    artKey: 'turret',
    flavor: 'Bolted into the corridor floor with reactive armor plates.',
    intentPattern: [
      {
        type: 'defend',
        label: 'Raise Bulkhead',
        block: 8,
        selfStatus: 'firewall',
        selfStatusAmount: 2,
      },
      { type: 'attack', label: 'Packet Cannon', damage: 11, hits: 1 },
      {
        type: 'defend',
        label: 'Reactive Spikes',
        block: 6,
        selfStatus: 'thorns',
        selfStatusAmount: 2,
      },
    ],
  },
  {
    id: 'volt_hound',
    name: 'Volt Hound',
    title: 'Arc Stalker',
    tier: 'normal',
    maxHp: 42,
    artKey: 'hound',
    flavor: 'Hunts intruding processes in twin bursts of high-voltage plasma.',
    intentPattern: [
      { type: 'multi_attack', label: 'Twin Fang', damage: 5, hits: 2 },
      {
        type: 'buff',
        label: 'Coil Charge',
        selfStatus: 'overclock',
        selfStatusAmount: 2,
      },
      { type: 'attack', label: 'Lunge Bolt', damage: 11, hits: 1 },
    ],
  },
  {
    id: 'cipher_wraith',
    name: 'Cipher Wraith',
    title: 'Signal Ghost',
    tier: 'normal',
    maxHp: 40,
    artKey: 'wraith',
    flavor: 'Corrupts targeting heuristics and scrambles enemy armor ratings.',
    intentPattern: [
      {
        type: 'attack_debuff',
        label: 'Static Scramble',
        damage: 8,
        hits: 1,
        status: 'weak',
        statusAmount: 1,
      },
      {
        type: 'attack_debuff',
        label: 'Key Sunder',
        damage: 8,
        hits: 1,
        status: 'vulnerable',
        statusAmount: 1,
      },
      {
        type: 'defend',
        label: 'Phase Cloak',
        block: 8,
        status: 'memory_leak',
        statusAmount: 2,
      },
    ],
  },
  {
    id: 'clock_spider',
    name: 'Clock Spider',
    title: 'Cycle Weaver',
    tier: 'normal',
    maxHp: 48,
    artKey: 'spider',
    flavor: 'Strikes synchronously on every rising clock edge.',
    intentPattern: [
      { type: 'multi_attack', label: 'Tri-Tick', damage: 4, hits: 3 },
      {
        type: 'defend',
        label: 'Sync Carapace',
        block: 7,
        selfStatus: 'overclock',
        selfStatusAmount: 1,
      },
      { type: 'attack', label: 'Interrupt Spike', damage: 12, hits: 1 },
    ],
  },

  // =========================================================================
  // ELITE ENEMIES (3)
  // =========================================================================
  {
    id: 'sentinel_prime',
    name: 'Sentinel Prime',
    title: 'Aegis Enforcer',
    tier: 'elite',
    maxHp: 94,
    artKey: 'sentinel',
    flavor: 'Armored security warden that punishes passive defense with corrosive probes.',
    aiProfile: 'sentinel_adaptive',
    intentPattern: [
      {
        type: 'defend',
        label: 'Bastion Lock',
        block: 12,
        selfStatus: 'firewall',
        selfStatusAmount: 2,
      },
      { type: 'attack', label: 'Aegis Slam', damage: 16, hits: 1 },
      {
        type: 'attack_debuff',
        label: 'Armor Breaker',
        damage: 12,
        hits: 1,
        status: 'vulnerable',
        statusAmount: 2,
      },
      {
        type: 'buff',
        label: 'Thorns Matrix',
        block: 8,
        selfStatus: 'thorns',
        selfStatusAmount: 2,
      },
    ],
  },
  {
    id: 'thermal_hydra',
    name: 'Thermal Hydra',
    title: 'Multi-Core Ravager',
    tier: 'elite',
    maxHp: 88,
    artKey: 'hydra',
    flavor: 'Three overclocked thermal heads sharing a single unstable power bus.',
    aiProfile: 'hydra_berserk',
    intentPattern: [
      { type: 'multi_attack', label: 'Dual Vent', damage: 6, hits: 2 },
      {
        type: 'buff',
        label: 'Core Surge',
        selfStatus: 'overclock',
        selfStatusAmount: 2,
      },
      { type: 'multi_attack', label: 'Tri-Arc Volley', damage: 5, hits: 3 },
      { type: 'defend', label: 'Radiator Shell', block: 12 },
    ],
  },
  {
    id: 'worm_architect',
    name: 'Worm Architect',
    title: 'Zero-Day Weaver',
    tier: 'elite',
    maxHp: 86,
    artKey: 'architect',
    flavor: 'Injects recursive memory leaks and feeds on fragmented stacks.',
    aiProfile: 'worm_corruptor',
    intentPattern: [
      {
        type: 'attack_debuff',
        label: 'Inject Payload',
        damage: 10,
        hits: 1,
        status: 'memory_leak',
        statusAmount: 3,
      },
      {
        type: 'debuff',
        label: 'Stack Throttle',
        block: 10,
        status: 'weak',
        statusAmount: 2,
      },
      {
        type: 'attack_debuff',
        label: 'Recursive Bite',
        damage: 14,
        hits: 1,
        status: 'memory_leak',
        statusAmount: 2,
      },
    ],
  },

  // =========================================================================
  // FINAL BOSS (1)
  // =========================================================================
  {
    id: 'kernel_overlord',
    name: 'Kernel Overlord',
    title: 'Ring-0 Sovereign',
    tier: 'boss',
    maxHp: 170,
    artKey: 'overlord',
    flavor: 'The apex scheduler governing every cycle in the facility. Shifts into Kernel Panic below 50% integrity.',
    aiProfile: 'boss_kernel_overlord',
    intentPattern: [
      {
        type: 'attack_debuff',
        label: 'System Scan',
        damage: 13,
        hits: 1,
        status: 'memory_leak',
        statusAmount: 2,
      },
      {
        type: 'defend',
        label: 'Ring-0 Shield',
        block: 14,
        selfStatus: 'firewall',
        selfStatusAmount: 2,
      },
      { type: 'multi_attack', label: 'Bus Barrage', damage: 8, hits: 2 },
      {
        type: 'attack_debuff',
        label: 'Corrupt Interrupt',
        damage: 12,
        hits: 1,
        status: 'vulnerable',
        statusAmount: 2,
      },
    ],
  },
]

export const ENEMY_BY_ID: Record<string, EnemyDefinition> = Object.fromEntries(
  ENEMIES.map((enemy) => [enemy.id, enemy]),
)

function spawnEnemy(
  def: EnemyDefinition,
  hpScale: number,
  uid: string,
): EnemyInstance {
  const maxHp = Math.max(12, Math.round(def.maxHp * hpScale))
  return {
    uid,
    defId: def.id,
    name: def.name,
    title: def.title,
    tier: def.tier,
    hp: maxHp,
    maxHp,
    block: 0,
    statuses: {},
    intent: { ...def.intentPattern[0]! },
    turnIndex: 0,
    artKey: def.artKey,
  }
}

export function getEncounterForNode(
  nodeType: 'combat' | 'elite' | 'boss',
  row: number,
  rngState: number,
  nextUid: number,
): { enemies: EnemyInstance[]; rngState: number; nextUid: number } {
  let state = rngState
  let uidCounter = nextUid

  const makeUid = (): string => {
    const id = `enemy_${uidCounter}`
    uidCounter += 1
    return id
  }

  if (nodeType === 'boss') {
    const bossDef = ENEMY_BY_ID['kernel_overlord']!
    return {
      enemies: [spawnEnemy(bossDef, 1, makeUid())],
      rngState: state,
      nextUid: uidCounter,
    }
  }

  if (nodeType === 'elite') {
    const elites = ENEMIES.filter((e) => e.tier === 'elite')
    const [picked, next] = pickRandom(elites, state)
    state = next
    const scale = 1 + Math.max(0, row - 2) * 0.06
    return {
      enemies: [spawnEnemy(picked, scale, makeUid())],
      rngState: state,
      nextUid: uidCounter,
    }
  }

  // Normal combat scaling by floor row (rows 0..5)
  const scale = 1.0 + row * 0.08

  if (row === 0) {
    const earlyPool = ['scrap_drone', 'bit_mite', 'cipher_wraith']
    const [id, next] = pickRandom(earlyPool, state)
    state = next
    return {
      enemies: [spawnEnemy(ENEMY_BY_ID[id]!, 1.0, makeUid())],
      rngState: state,
      nextUid: uidCounter,
    }
  }

  if (row <= 2) {
    const [roll, next] = randInt(state, 0, 2)
    state = next
    if (roll === 0) {
      // Pair of lighter enemies
      const [idA, s1] = pickRandom(['scrap_drone', 'bit_mite'], state)
      const [idB, s2] = pickRandom(['bit_mite', 'cipher_wraith'], s1)
      state = s2
      return {
        enemies: [
          spawnEnemy(ENEMY_BY_ID[idA]!, 0.85, makeUid()),
          spawnEnemy(ENEMY_BY_ID[idB]!, 0.85, makeUid()),
        ],
        rngState: state,
        nextUid: uidCounter,
      }
    }
    const midPool = ['volt_hound', 'firewall_turret', 'clock_spider', 'cipher_wraith']
    const [id, s1] = pickRandom(midPool, state)
    state = s1
    return {
      enemies: [spawnEnemy(ENEMY_BY_ID[id]!, scale + 0.08, makeUid())],
      rngState: state,
      nextUid: uidCounter,
    }
  }

  // Later normal rooms (rows 3..5): 2 enemies with distinct roles
  const frontPool = ['firewall_turret', 'volt_hound', 'clock_spider']
  const backPool = ['scrap_drone', 'bit_mite', 'cipher_wraith']
  const [frontId, s1] = pickRandom(frontPool, state)
  const [backId, s2] = pickRandom(backPool, s1)
  state = s2

  return {
    enemies: [
      spawnEnemy(ENEMY_BY_ID[frontId]!, scale * 0.86, makeUid()),
      spawnEnemy(ENEMY_BY_ID[backId]!, scale * 0.82, makeUid()),
    ],
    rngState: state,
    nextUid: uidCounter,
  }
}

export function computeNextEnemyIntent(
  enemy: EnemyInstance,
  combat: CombatState,
  rngState: number,
): { intent: EnemyIntent; rngState: number } {
  const def = ENEMY_BY_ID[enemy.defId]
  if (!def) {
    return {
      intent: { type: 'attack', label: 'Strike', damage: 8, hits: 1 },
      rngState,
    }
  }

  const nextTurn = enemy.turnIndex
  const playerFirewall = combat.playerStatuses.firewall ?? 0
  const playerLeak = combat.playerStatuses.memory_leak ?? 0
  const hpRatio = enemy.hp / Math.max(1, enemy.maxHp)

  // Multi-phase Final Boss AI
  if (def.aiProfile === 'boss_kernel_overlord') {
    if (hpRatio < 0.5) {
      // Phase 2: Kernel Panic / Overclock Phase
      if (playerFirewall >= 3 && nextTurn % 2 === 1) {
        return {
          intent: {
            type: 'attack_debuff',
            label: 'Memory Purge',
            damage: 14,
            hits: 1,
            status: 'memory_leak',
            statusAmount: 4,
          },
          rngState,
        }
      }
      const phase2Cycle = nextTurn % 3
      if (phase2Cycle === 0) {
        return {
          intent: {
            type: 'heavy_charge',
            label: 'Kernel Panic',
            block: 10,
            selfStatus: 'overclock',
            selfStatusAmount: 2,
          },
          rngState,
        }
      }
      if (phase2Cycle === 1) {
        return {
          intent: {
            type: 'attack_debuff',
            label: 'Fatal Exception',
            damage: 19,
            hits: 1,
            status: 'memory_leak',
            statusAmount: 2,
          },
          rngState,
        }
      }
      return {
        intent: {
          type: 'multi_attack',
          label: 'Core Shredder',
          damage: 8,
          hits: 3,
        },
        rngState,
      }
    }

    // Phase 1 adaptive check: punish heavy Firewall stacking
    if (playerFirewall >= 3 && nextTurn % 2 === 0) {
      return {
        intent: {
          type: 'attack_debuff',
          label: 'Siphon Leak',
          damage: 11,
          hits: 1,
          status: 'memory_leak',
          statusAmount: 4,
        },
        rngState,
      }
    }
  }

  // Elite adaptive AI profiles
  if (def.aiProfile === 'sentinel_adaptive') {
    if (playerFirewall >= 3 && nextTurn % 2 === 1) {
      return {
        intent: {
          type: 'attack_debuff',
          label: 'Bypass Probe',
          damage: 11,
          hits: 1,
          status: 'memory_leak',
          statusAmount: 4,
        },
        rngState,
      }
    }
    if (hpRatio < 0.45 && nextTurn % 3 === 0) {
      return {
        intent: {
          type: 'heavy_charge',
          label: 'Emergency Fortify',
          block: 14,
          selfStatus: 'overclock',
          selfStatusAmount: 2,
        },
        rngState,
      }
    }
  }

  if (def.aiProfile === 'hydra_berserk') {
    if (hpRatio < 0.5 && nextTurn % 2 === 0) {
      return {
        intent: {
          type: 'multi_attack',
          label: 'Meltdown Volley',
          damage: 6,
          hits: 3,
        },
        rngState,
      }
    }
  }

  if (def.aiProfile === 'worm_corruptor') {
    if (playerLeak >= 4 && nextTurn % 2 === 1) {
      return {
        intent: {
          type: 'attack_debuff',
          label: 'Exploit Overflow',
          damage: 15,
          hits: 1,
          status: 'vulnerable',
          statusAmount: 1,
        },
        rngState,
      }
    }
  }

  // Default deterministic pattern with slight jitter on normal enemies after turn 3
  const [jitter, nextState] = randInt(rngState, 0, 9)
  let idx = nextTurn % def.intentPattern.length
  if (def.tier === 'normal' && nextTurn >= 3 && jitter === 0) {
    idx = (idx + 1) % def.intentPattern.length
  }

  return {
    intent: { ...def.intentPattern[idx]! },
    rngState: nextState,
  }
}
