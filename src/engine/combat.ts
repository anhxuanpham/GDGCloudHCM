import type {
  CardInstance,
  CombatEvent,
  CombatEventType,
  CombatState,
  EnemyInstance,
  StatusId,
  StatusMap,
} from './types'
import { getCardDef } from './cards'
import { computeNextEnemyIntent } from './enemies'
import { randInt, shuffle } from './rng'

export const INFINITE_LOOP_CARD_LIMIT = 30
const MAX_HAND_SIZE = 10
const BASE_DRAW_COUNT = 5
const BASE_MAX_ENERGY = 3

const ENEMY_SCALING_STATUSES: ReadonlySet<StatusId> = new Set([
  'memory_leak',
  'vulnerable',
  'weak',
])

function cloneStatusMap(statuses: StatusMap): StatusMap {
  const out: StatusMap = {}
  for (const key of Object.keys(statuses) as StatusId[]) {
    const val = statuses[key]
    if (val && val > 0) {
      out[key] = val
    }
  }
  return out
}

function cloneEnemy(enemy: EnemyInstance): EnemyInstance {
  return {
    ...enemy,
    statuses: cloneStatusMap(enemy.statuses),
    intent: { ...enemy.intent },
  }
}

function cloneCombat(combat: CombatState): CombatState {
  return {
    ...combat,
    playerStatuses: cloneStatusMap(combat.playerStatuses),
    drawPile: combat.drawPile.map((c) => ({ ...c })),
    hand: combat.hand.map((c) => ({ ...c })),
    discardPile: combat.discardPile.map((c) => ({ ...c })),
    exhaustPile: combat.exhaustPile.map((c) => ({ ...c })),
    enemies: combat.enemies.map(cloneEnemy),
    relics: combat.relics.slice(),
    events: combat.events.slice(),
  }
}

function addEvent(
  state: CombatState,
  type: CombatEventType,
  text: string,
  extra?: Partial<Omit<CombatEvent, 'id' | 'turn' | 'type' | 'text'>>,
): void {
  const id = `evt_${state.nextUid}`
  state.nextUid += 1
  state.events.push({
    id,
    turn: state.turn,
    type,
    text,
    ...extra,
  })
}

function addStatus(statuses: StatusMap, status: StatusId, amount: number): number {
  if (amount <= 0) return statuses[status] ?? 0
  const next = (statuses[status] ?? 0) + amount
  statuses[status] = next
  return next
}

function decStatus(statuses: StatusMap, status: StatusId, amount = 1): number {
  const cur = statuses[status] ?? 0
  if (cur <= 0) return 0
  const next = cur - amount
  if (next <= 0) {
    delete statuses[status]
    return 0
  }
  statuses[status] = next
  return next
}

function hasRelic(state: CombatState, relicId: string): boolean {
  return state.relics.includes(relicId)
}

function drawCards(state: CombatState, count: number): number {
  let drawn = 0
  for (let i = 0; i < count; i++) {
    if (state.hand.length >= MAX_HAND_SIZE) {
      break
    }
    if (state.drawPile.length === 0) {
      if (state.discardPile.length === 0) {
        break
      }
      const [reshuffled, nextRng] = shuffle(state.discardPile, state.rngState)
      state.rngState = nextRng
      state.drawPile = reshuffled
      state.discardPile = []
    }
    const card = state.drawPile.shift()
    if (card) {
      state.hand.push(card)
      drawn += 1
    }
  }
  return drawn
}

function healPlayer(state: CombatState, amount: number, source: string): number {
  if (amount <= 0 || state.playerHp <= 0) return 0
  const before = state.playerHp
  state.playerHp = Math.min(state.playerMaxHp, state.playerHp + amount)
  const actual = state.playerHp - before
  if (actual > 0) {
    addEvent(state, 'heal', `Restored ${actual} HP.`, {
      source,
      target: 'player',
      value: actual,
    })
  }
  return actual
}

function damagePlayer(
  state: CombatState,
  rawAmount: number,
  opts: { bypassBlock?: boolean; source: string; status?: StatusId; eventType?: CombatEventType },
): number {
  if (rawAmount <= 0 || state.playerHp <= 0) return 0
  let remaining = rawAmount
  if (!opts.bypassBlock && state.playerBlock > 0) {
    const blocked = Math.min(state.playerBlock, remaining)
    state.playerBlock -= blocked
    remaining -= blocked
  }
  if (remaining > 0) {
    state.playerHp = Math.max(0, state.playerHp - remaining)
  }
  const evtType = opts.eventType ?? 'damage'
  const label = opts.bypassBlock
    ? `Player took ${remaining} piercing damage${opts.status ? ` (${opts.status})` : ''}.`
    : remaining > 0
      ? `Player took ${remaining} damage (${rawAmount - remaining} blocked).`
      : `Player blocked ${rawAmount} damage.`
  addEvent(state, evtType, label, {
    source: opts.source,
    target: 'player',
    value: remaining > 0 ? remaining : rawAmount,
    status: opts.status,
  })
  return remaining
}

function handleEnemyKilled(state: CombatState, enemy: EnemyInstance): void {
  addEvent(state, 'enemy_defeated', `${enemy.name} neutralized!`, {
    target: enemy.uid,
  })
  if (hasRelic(state, 'vampiric_bus')) {
    addEvent(state, 'relic_trigger', 'Vampiric Bus triggers: +5 HP.', {
      source: 'vampiric_bus',
      target: 'player',
      value: 5,
    })
    healPlayer(state, 5, 'vampiric_bus')
  }
}

function damageEnemy(
  state: CombatState,
  enemy: EnemyInstance,
  rawAmount: number,
  opts: { bypassBlock?: boolean; source: string; status?: StatusId; isAttack?: boolean },
): number {
  if (rawAmount <= 0 || enemy.hp <= 0) return 0
  let remaining = rawAmount
  if (!opts.bypassBlock && enemy.block > 0) {
    const blocked = Math.min(enemy.block, remaining)
    enemy.block -= blocked
    remaining -= blocked
  }
  if (remaining > 0) {
    enemy.hp = Math.max(0, enemy.hp - remaining)
  }
  const text =
    remaining > 0
      ? `${enemy.name} took ${remaining} damage.`
      : `${enemy.name} blocked ${rawAmount} damage.`
  addEvent(state, 'damage', text, {
    source: opts.source,
    target: enemy.uid,
    value: remaining > 0 ? remaining : rawAmount,
    status: opts.status,
  })

  // Thorns retaliation on attack hits
  if (opts.isAttack) {
    const enemyThorns = enemy.statuses.thorns ?? 0
    if (enemyThorns > 0) {
      damagePlayer(state, enemyThorns, {
        source: enemy.uid,
        status: 'thorns',
      })
    }
  }

  if (enemy.hp <= 0) {
    handleEnemyKilled(state, enemy)
  }

  return remaining
}

function triggerCombatEndRelics(state: CombatState): void {
  if (hasRelic(state, 'nanobot_repair') && state.playerHp > 0) {
    addEvent(state, 'relic_trigger', 'Nanobot Repair triggers: +8 HP.', {
      source: 'nanobot_repair',
      target: 'player',
      value: 8,
    })
    healPlayer(state, 8, 'nanobot_repair')
  }
}

function checkCombatResolution(state: CombatState): boolean {
  if (state.phase === 'victory' || state.phase === 'defeat') return true
  if (state.playerHp <= 0) {
    state.phase = 'defeat'
    addEvent(state, 'info', 'Chassis integrity critical. System offline.')
    return true
  }
  const anyAlive = state.enemies.some((e) => e.hp > 0)
  if (!anyAlive) {
    state.phase = 'victory'
    triggerCombatEndRelics(state)
    addEvent(state, 'info', 'All hostiles eliminated. Node cleared.')
    return true
  }
  return false
}

function startPlayerTurnInternal(state: CombatState, isFirstTurn: boolean): void {
  state.phase = 'player_turn'
  state.cardsPlayedThisTurn = 0

  // Firewall retention & start-of-turn block (skip retention on Turn 1 since combat_start relics may grant Block)
  if (!isFirstTurn) {
    const fw = state.playerStatuses.firewall ?? 0
    if (fw > 0) {
      const cap = fw * 2
      const retained = Math.min(state.playerBlock, cap)
      const gained = cap
      state.playerBlock = retained + gained
      decStatus(state.playerStatuses, 'firewall', 1)
      addEvent(
        state,
        'block',
        `Firewall retained ${retained} and generated ${gained} Block.`,
        { target: 'player', value: gained, status: 'firewall' },
      )
    } else {
      state.playerBlock = 0
    }
  }

  state.playerEnergy = state.playerMaxEnergy

  let extraDraw = 0
  if (hasRelic(state, 'surge_protector')) {
    state.playerBlock += 4
    addEvent(state, 'relic_trigger', 'Surge Protector grants +4 Block.', {
      source: 'surge_protector',
      target: 'player',
      value: 4,
    })
  }
  if (hasRelic(state, 'quantum_scheduler')) {
    state.playerEnergy += 1
    extraDraw += 1
    addEvent(state, 'relic_trigger', 'Quantum Scheduler grants +1 Energy and +1 Draw.', {
      source: 'quantum_scheduler',
      target: 'player',
      value: 1,
    })
  }

  drawCards(state, BASE_DRAW_COUNT + extraDraw)
  addEvent(state, 'turn_start', `Turn ${state.turn} initiated.`)
}

export function getEffectiveDamage(
  combat: CombatState,
  baseDamage: number,
  scalingStatus?: StatusId,
  scalingMultiplier?: number,
  targetEnemy?: EnemyInstance,
): number {
  let dmg = baseDamage

  if (scalingStatus && scalingMultiplier) {
    const stacks = ENEMY_SCALING_STATUSES.has(scalingStatus)
      ? (targetEnemy?.statuses[scalingStatus] ?? 0)
      : (combat.playerStatuses[scalingStatus] ?? 0)
    dmg += stacks * scalingMultiplier
  }

  dmg += (combat.playerStatuses.overclock ?? 0) * 2

  if ((combat.playerStatuses.weak ?? 0) > 0) {
    dmg = Math.floor(dmg * 0.75)
  }

  if ((targetEnemy?.statuses.vulnerable ?? 0) > 0) {
    dmg = Math.floor(dmg * 1.5)
  }

  return Math.max(0, dmg)
}

export function getEffectiveBlock(
  combat: CombatState,
  baseBlock: number,
  scalingStatus?: StatusId,
  scalingMultiplier?: number,
): number {
  let blk = baseBlock
  if (scalingStatus && scalingMultiplier) {
    blk += (combat.playerStatuses[scalingStatus] ?? 0) * scalingMultiplier
  }
  return Math.max(0, blk)
}

export function createCombat(opts: {
  seed: number
  rngState: number
  playerHp: number
  playerMaxHp: number
  deck: CardInstance[]
  relics: string[]
  enemies: EnemyInstance[]
  nextUid?: number
}): CombatState {
  const innateCards: CardInstance[] = []
  const normalCards: CardInstance[] = []
  for (const card of opts.deck) {
    const def = getCardDef(card.defId)
    if (def.innate) {
      innateCards.push({ ...card })
    } else {
      normalCards.push({ ...card })
    }
  }

  const [shuffledNormal, rng1] = shuffle(normalCards, opts.rngState)
  const [shuffledInnate, rng2] = shuffle(innateCards, rng1)

  const state: CombatState = {
    seed: opts.seed,
    rngState: rng2,
    turn: 1,
    phase: 'player_turn',
    playerHp: opts.playerHp,
    playerMaxHp: opts.playerMaxHp,
    playerBlock: 0,
    playerEnergy: BASE_MAX_ENERGY,
    playerMaxEnergy: BASE_MAX_ENERGY,
    playerStatuses: {},
    drawPile: [...shuffledInnate, ...shuffledNormal],
    hand: [],
    discardPile: [],
    exhaustPile: [],
    enemies: opts.enemies.map(cloneEnemy),
    relics: opts.relics.slice(),
    cardsPlayedThisTurn: 0,
    cardsPlayedTotal: 0,
    maxCardsPlayedSingleTurn: 0,
    infiniteGuardTriggered: false,
    events: [],
    nextUid: opts.nextUid ?? 1000,
  }

  // Combat-start relics
  if (hasRelic(state, 'copper_heatsink')) {
    addStatus(state.playerStatuses, 'overclock', 1)
    state.playerBlock += 5
    addEvent(
      state,
      'relic_trigger',
      'Copper Heatsink activates: +1 Overclock, +5 Block.',
      { source: 'copper_heatsink', target: 'player', value: 1, status: 'overclock' },
    )
  }
  if (hasRelic(state, 'cryo_core')) {
    addStatus(state.playerStatuses, 'firewall', 3)
    addStatus(state.playerStatuses, 'thorns', 2)
    addEvent(
      state,
      'relic_trigger',
      'Cryo Core activates: +3 Firewall, +2 Thorns.',
      { source: 'cryo_core', target: 'player', value: 3, status: 'firewall' },
    )
  }

  startPlayerTurnInternal(state, true)
  return state
}

export function canPlayCard(
  combat: CombatState,
  cardUid: string,
  targetEnemyUid?: string,
): boolean {
  if (combat.phase !== 'player_turn') return false
  if (combat.cardsPlayedThisTurn >= INFINITE_LOOP_CARD_LIMIT) return false

  const card = combat.hand.find((c) => c.uid === cardUid)
  if (!card) return false

  const def = getCardDef(card.defId)
  if (def.unplayable) return false
  if (combat.playerEnergy < def.cost) return false

  if (def.target === 'enemy') {
    if (targetEnemyUid) {
      const target = combat.enemies.find((e) => e.uid === targetEnemyUid && e.hp > 0)
      if (!target) return false
    } else {
      const anyAlive = combat.enemies.some((e) => e.hp > 0)
      if (!anyAlive) return false
    }
  }

  return true
}

export function playCard(
  combat: CombatState,
  cardUid: string,
  targetEnemyUid?: string,
): CombatState {
  if (!canPlayCard(combat, cardUid, targetEnemyUid)) {
    return combat
  }

  const state = cloneCombat(combat)
  const handIdx = state.hand.findIndex((c) => c.uid === cardUid)
  if (handIdx === -1) return combat

  const card = state.hand.splice(handIdx, 1)[0]!
  const def = getCardDef(card.defId)

  let primaryTarget: EnemyInstance | undefined
  if (def.target === 'enemy') {
    primaryTarget = targetEnemyUid
      ? state.enemies.find((e) => e.uid === targetEnemyUid && e.hp > 0)
      : state.enemies.find((e) => e.hp > 0)
    if (!primaryTarget) {
      return combat
    }
  }

  state.playerEnergy -= def.cost
  state.cardsPlayedThisTurn += 1
  state.cardsPlayedTotal += 1
  if (state.cardsPlayedThisTurn > state.maxCardsPlayedSingleTurn) {
    state.maxCardsPlayedSingleTurn = state.cardsPlayedThisTurn
  }

  addEvent(state, 'card_played', `Played ${def.name}.`, {
    source: card.uid,
    target: primaryTarget?.uid ?? (def.target === 'self' ? 'player' : 'all_enemies'),
  })

  if (state.cardsPlayedThisTurn >= INFINITE_LOOP_CARD_LIMIT) {
    state.infiniteGuardTriggered = true
    addEvent(
      state,
      'info',
      `Cycle limiter tripped (${INFINITE_LOOP_CARD_LIMIT} cards this turn).`,
    )
  }

  const applyStatusToEnemy = (enemy: EnemyInstance, status: StatusId, amount: number): void => {
    if (enemy.hp <= 0 || amount <= 0) return
    let total = amount
    if (status === 'memory_leak' && hasRelic(state, 'packet_sniffer')) {
      total += 1
      addEvent(state, 'relic_trigger', 'Packet Sniffer amplifies Memory Leak (+1).', {
        source: 'packet_sniffer',
        target: enemy.uid,
        value: 1,
        status: 'memory_leak',
      })
    }
    addStatus(enemy.statuses, status, total)
    addEvent(state, 'status', `Applied ${total} ${status.replace('_', ' ')} to ${enemy.name}.`, {
      source: card.uid,
      target: enemy.uid,
      value: total,
      status,
    })
  }

  // Execute data-driven card effects
  for (const effect of def.effects) {
    if (state.playerHp <= 0) break

    switch (effect.kind) {
      case 'damage': {
        const hits = effect.hits ?? 1
        for (let h = 0; h < hits; h++) {
          if (state.playerHp <= 0) break
          const targets =
            def.target === 'all_enemies'
              ? state.enemies.filter((e) => e.hp > 0)
              : primaryTarget && primaryTarget.hp > 0
                ? [primaryTarget]
                : []
          for (const target of targets) {
            if (state.playerHp <= 0) break
            const dmg = getEffectiveDamage(
              state,
              effect.amount,
              effect.scalingStatus,
              effect.scalingMultiplier,
              target,
            )
            damageEnemy(state, target, dmg, {
              source: card.uid,
              isAttack: def.type === 'attack',
            })
          }
        }
        break
      }

      case 'damage_equal_block': {
        const base = Math.floor(state.playerBlock * (effect.multiplier ?? 1))
        const targets =
          def.target === 'all_enemies'
            ? state.enemies.filter((e) => e.hp > 0)
            : primaryTarget && primaryTarget.hp > 0
              ? [primaryTarget]
              : []
        for (const target of targets) {
          if (state.playerHp <= 0) break
          const dmg = getEffectiveDamage(state, base, undefined, undefined, target)
          damageEnemy(state, target, dmg, {
            source: card.uid,
            isAttack: def.type === 'attack',
          })
        }
        break
      }

      case 'block': {
        const blk = getEffectiveBlock(
          state,
          effect.amount,
          effect.scalingStatus,
          effect.scalingMultiplier,
        )
        if (blk > 0) {
          state.playerBlock += blk
          addEvent(state, 'block', `Gained ${blk} Block.`, {
            source: card.uid,
            target: 'player',
            value: blk,
          })
        }
        break
      }

      case 'draw': {
        const drawn = drawCards(state, effect.amount)
        if (drawn > 0) {
          addEvent(state, 'info', `Drew ${drawn} card${drawn === 1 ? '' : 's'}.`, {
            source: card.uid,
            value: drawn,
          })
        }
        break
      }

      case 'energy': {
        state.playerEnergy += effect.amount
        addEvent(state, 'info', `Gained +${effect.amount} Energy.`, {
          source: card.uid,
          target: 'player',
          value: effect.amount,
        })
        break
      }

      case 'apply_status': {
        if (effect.target === 'self') {
          addStatus(state.playerStatuses, effect.status, effect.amount)
          addEvent(
            state,
            'status',
            `Gained ${effect.amount} ${effect.status.replace('_', ' ')}.`,
            {
              source: card.uid,
              target: 'player',
              value: effect.amount,
              status: effect.status,
            },
          )
        } else if (effect.target === 'target') {
          if (primaryTarget && primaryTarget.hp > 0) {
            applyStatusToEnemy(primaryTarget, effect.status, effect.amount)
          }
        } else {
          for (const enemy of state.enemies) {
            if (enemy.hp > 0) {
              applyStatusToEnemy(enemy, effect.status, effect.amount)
            }
          }
        }
        break
      }

      case 'heal': {
        healPlayer(state, effect.amount, card.uid)
        break
      }

      case 'self_damage': {
        damagePlayer(state, effect.amount, {
          bypassBlock: true,
          source: card.uid,
        })
        break
      }

      case 'double_status': {
        if (effect.target === 'self') {
          const cur = state.playerStatuses[effect.status] ?? 0
          if (cur > 0) {
            addStatus(state.playerStatuses, effect.status, cur)
            addEvent(
              state,
              'status',
              `Doubled ${effect.status.replace('_', ' ')} to ${cur * 2}.`,
              {
                source: card.uid,
                target: 'player',
                value: cur,
                status: effect.status,
              },
            )
          }
        } else if (primaryTarget && primaryTarget.hp > 0) {
          const cur = primaryTarget.statuses[effect.status] ?? 0
          if (cur > 0) {
            applyStatusToEnemy(primaryTarget, effect.status, cur)
          }
        }
        break
      }

      case 'cleanse_status': {
        if (effect.status) {
          const had = state.playerStatuses[effect.status] ?? 0
          if (had > 0) {
            delete state.playerStatuses[effect.status]
            addEvent(
              state,
              'status',
              `Cleansed ${had} ${effect.status.replace('_', ' ')}.`,
              {
                source: card.uid,
                target: 'player',
                value: had,
                status: effect.status,
              },
            )
          }
        } else {
          const debuffs: StatusId[] = ['memory_leak', 'vulnerable', 'weak']
          for (const d of debuffs) {
            delete state.playerStatuses[d]
          }
          addEvent(state, 'status', 'Cleansed negative statuses.', {
            source: card.uid,
            target: 'player',
          })
        }
        break
      }

      case 'add_card_to_discard': {
        const count = effect.count ?? 1
        for (let i = 0; i < count; i++) {
          const newUid = `card_${state.nextUid}`
          state.nextUid += 1
          state.discardPile.push({ uid: newUid, defId: effect.cardId })
        }
        addEvent(state, 'info', `Added ${count} card(s) to discard pile.`, {
          source: card.uid,
          value: count,
        })
        break
      }

      case 'exhaust_random_hand': {
        let exhaustedCount = 0
        for (let i = 0; i < effect.count; i++) {
          if (state.hand.length === 0) break
          const [idx, nextRng] = randInt(state.rngState, 0, state.hand.length - 1)
          state.rngState = nextRng
          const [removed] = state.hand.splice(idx, 1)
          if (removed) {
            state.exhaustPile.push(removed)
            exhaustedCount += 1
          }
        }
        if (exhaustedCount > 0) {
          addEvent(state, 'info', `Exhausted ${exhaustedCount} card(s) from hand.`, {
            source: card.uid,
            value: exhaustedCount,
          })
          if (effect.blockPerExhausted) {
            const blk = exhaustedCount * effect.blockPerExhausted
            state.playerBlock += blk
            addEvent(state, 'block', `Gained ${blk} Block from exhaust.`, {
              source: card.uid,
              target: 'player',
              value: blk,
            })
          }
          if (effect.drawPerExhausted) {
            drawCards(state, exhaustedCount * effect.drawPerExhausted)
          }
        }
        break
      }
    }
  }

  // on_attack relics
  if (def.type === 'attack' && hasRelic(state, 'overvolt_coil') && state.playerHp > 0) {
    const bonusTargets =
      def.target === 'all_enemies'
        ? state.enemies.filter((e) => e.hp > 0)
        : primaryTarget && primaryTarget.hp > 0
          ? [primaryTarget]
          : []
    if (bonusTargets.length > 0) {
      addEvent(state, 'relic_trigger', 'Overvolt Coil discharges +2 bonus damage.', {
        source: 'overvolt_coil',
        value: 2,
      })
      for (const target of bonusTargets) {
        damageEnemy(state, target, 2, { source: 'overvolt_coil', isAttack: false })
      }
    }
  }

  // on_card_play relics
  if (hasRelic(state, 'clock_divider') && state.cardsPlayedThisTurn === 4) {
    state.playerEnergy += 1
    addEvent(state, 'relic_trigger', 'Clock Divider triggers on 4th card: +1 Energy.', {
      source: 'clock_divider',
      target: 'player',
      value: 1,
    })
  }

  // Place card in exhaust or discard
  if (def.exhaust || def.type === 'power') {
    state.exhaustPile.push(card)
  } else {
    state.discardPile.push(card)
  }

  checkCombatResolution(state)
  return state
}

export function endPlayerTurn(combat: CombatState): CombatState {
  if (combat.phase !== 'player_turn') {
    return combat
  }

  const state = cloneCombat(combat)
  addEvent(state, 'turn_end', `Turn ${state.turn} ended.`)

  // turn_end relics
  if (hasRelic(state, 'thermal_paste') && state.cardsPlayedThisTurn >= 3) {
    addStatus(state.playerStatuses, 'firewall', 1)
    state.playerBlock += 3
    addEvent(
      state,
      'relic_trigger',
      'Thermal Paste triggers: +1 Firewall, +3 Block.',
      { source: 'thermal_paste', target: 'player', value: 3, status: 'firewall' },
    )
  }

  // Discard non-retain cards
  const retainedHand: CardInstance[] = []
  for (const card of state.hand) {
    const def = getCardDef(card.defId)
    if (def.retain) {
      retainedHand.push(card)
    } else {
      state.discardPile.push(card)
    }
  }
  state.hand = retainedHand

  // Player end-of-turn status ticks
  const oc = state.playerStatuses.overclock ?? 0
  if (oc >= 4) {
    damagePlayer(state, 2, {
      bypassBlock: true,
      source: 'overclock',
      status: 'overclock',
      eventType: 'overheat',
    })
    decStatus(state.playerStatuses, 'overclock', 1)
  } else if (oc > 0) {
    decStatus(state.playerStatuses, 'overclock', 1)
  }

  const playerLeak = state.playerStatuses.memory_leak ?? 0
  if (playerLeak > 0 && state.playerHp > 0) {
    damagePlayer(state, playerLeak, {
      bypassBlock: true,
      source: 'memory_leak',
      status: 'memory_leak',
    })
    decStatus(state.playerStatuses, 'memory_leak', 1)
  }

  decStatus(state.playerStatuses, 'vulnerable', 1)
  decStatus(state.playerStatuses, 'weak', 1)

  if (checkCombatResolution(state)) {
    return state
  }

  // Enemy turn
  state.phase = 'enemy_turn'

  for (const enemy of state.enemies) {
    if (enemy.hp <= 0 || state.playerHp <= 0) continue

    // Enemy start-of-turn Firewall handling
    const enemyFw = enemy.statuses.firewall ?? 0
    if (enemyFw > 0) {
      const cap = enemyFw * 2
      enemy.block = Math.min(enemy.block, cap) + cap
      decStatus(enemy.statuses, 'firewall', 1)
      addEvent(state, 'block', `${enemy.name} Firewall generates ${cap} Block.`, {
        source: enemy.uid,
        target: enemy.uid,
        value: cap,
        status: 'firewall',
      })
    } else {
      enemy.block = 0
    }

    const intent = enemy.intent
    addEvent(state, 'enemy_action', `${enemy.name} executes ${intent.label}.`, {
      source: enemy.uid,
    })

    if (intent.block && intent.block > 0) {
      enemy.block += intent.block
      addEvent(state, 'block', `${enemy.name} gained ${intent.block} Block.`, {
        source: enemy.uid,
        target: enemy.uid,
        value: intent.block,
      })
    }

    if (intent.selfStatus && intent.selfStatusAmount) {
      addStatus(enemy.statuses, intent.selfStatus, intent.selfStatusAmount)
      addEvent(
        state,
        'status',
        `${enemy.name} gained ${intent.selfStatusAmount} ${intent.selfStatus.replace('_', ' ')}.`,
        {
          source: enemy.uid,
          target: enemy.uid,
          value: intent.selfStatusAmount,
          status: intent.selfStatus,
        },
      )
    }

    if (intent.damage && intent.damage > 0) {
      const hits = intent.hits ?? 1
      for (let h = 0; h < hits; h++) {
        if (state.playerHp <= 0 || enemy.hp <= 0) break
        let dmg = intent.damage + (enemy.statuses.overclock ?? 0) * 2
        if ((enemy.statuses.weak ?? 0) > 0) {
          dmg = Math.floor(dmg * 0.75)
        }
        if ((state.playerStatuses.vulnerable ?? 0) > 0) {
          dmg = Math.floor(dmg * 1.5)
        }
        dmg = Math.max(0, dmg)

        damagePlayer(state, dmg, { source: enemy.uid })

        const playerThorns = state.playerStatuses.thorns ?? 0
        if (playerThorns > 0 && enemy.hp > 0) {
          damageEnemy(state, enemy, playerThorns, {
            source: 'player',
            status: 'thorns',
            isAttack: false,
          })
        }
      }
    }

    if (intent.status && intent.statusAmount && state.playerHp > 0 && enemy.hp > 0) {
      addStatus(state.playerStatuses, intent.status, intent.statusAmount)
      addEvent(
        state,
        'status',
        `${enemy.name} inflicted ${intent.statusAmount} ${intent.status.replace('_', ' ')}.`,
        {
          source: enemy.uid,
          target: 'player',
          value: intent.statusAmount,
          status: intent.status,
        },
      )
    }

    if (state.playerHp <= 0) break

    // Enemy end-of-turn status ticks
    if (enemy.hp > 0) {
      const enemyLeak = enemy.statuses.memory_leak ?? 0
      if (enemyLeak > 0) {
        damageEnemy(state, enemy, enemyLeak, {
          bypassBlock: true,
          source: 'memory_leak',
          status: 'memory_leak',
          isAttack: false,
        })
        decStatus(enemy.statuses, 'memory_leak', 1)
      }
    }

    if (enemy.hp > 0) {
      decStatus(enemy.statuses, 'overclock', 1)
      decStatus(enemy.statuses, 'vulnerable', 1)
      decStatus(enemy.statuses, 'weak', 1)
      enemy.turnIndex += 1
      const computed = computeNextEnemyIntent(enemy, state, state.rngState)
      enemy.intent = computed.intent
      state.rngState = computed.rngState
    }
  }

  if (checkCombatResolution(state)) {
    return state
  }

  // Advance to next player turn
  state.turn += 1
  startPlayerTurnInternal(state, false)
  return state
}
