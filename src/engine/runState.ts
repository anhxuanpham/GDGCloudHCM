import type {
  CardDefinition,
  CardInstance,
  CardRarity,
  CombatState,
  RelicDefinition,
  RunState,
} from './types'
import { CARDS, STARTER_DECK_IDS, getCardDef, getDraftableCards } from './cards'
import { RELICS } from './relics'
import { getEncounterForNode } from './enemies'
import { createCombat, endPlayerTurn, playCard } from './combat'
import { generateMap, getSelectableNodeIds } from './mapGenerator'
import { pickRunEvent } from './events'
import { nextRandom, pickRandom, randInt } from './rng'

const STARTING_MAX_HP = 75
const STARTING_GOLD = 50
const DEFAULT_MAP_ROWS = 8

function pickUnownedRelic(
  ownedRelicIds: readonly string[],
  rngState: number,
  allowBoss: boolean,
): { relic: RelicDefinition | null; rngState: number } {
  const pool = RELICS.filter(
    (r) =>
      r.rarity !== 'starter' &&
      (allowBoss || r.rarity !== 'boss') &&
      !ownedRelicIds.includes(r.id),
  )
  if (pool.length === 0) {
    const fallback = RELICS.filter(
      (r) => r.rarity !== 'starter' && !ownedRelicIds.includes(r.id),
    )
    if (fallback.length === 0) {
      return { relic: null, rngState }
    }
    const [picked, next] = pickRandom(fallback, rngState)
    return { relic: picked, rngState: next }
  }
  const [picked, next] = pickRandom(pool, rngState)
  return { relic: picked, rngState: next }
}

function generateDraftCards(
  rngState: number,
  isElite: boolean,
  floor: number,
): { cards: CardDefinition[]; rngState: number } {
  let state = rngState
  const draftable = getDraftableCards()
  const commons = draftable.filter((c) => c.rarity === 'common')
  const uncommons = draftable.filter((c) => c.rarity === 'uncommon')
  const rares = draftable.filter((c) => c.rarity === 'rare')

  const rareChance = isElite ? 0.34 : Math.min(0.24, 0.08 + floor * 0.025)
  const uncommonChance = isElite ? 0.44 : 0.36

  const chosen: CardDefinition[] = []
  const chosenIds = new Set<string>()

  for (let i = 0; i < 3; i++) {
    const [roll, nextS] = nextRandom(state)
    state = nextS

    let bucket: CardDefinition[]
    if (roll < rareChance) {
      bucket = rares
    } else if (roll < rareChance + uncommonChance) {
      bucket = uncommons
    } else {
      bucket = commons
    }

    const available = bucket.filter((c) => !chosenIds.has(c.id))
    const pool =
      available.length > 0
        ? available
        : draftable.filter((c) => !chosenIds.has(c.id))
    if (pool.length === 0) break

    const [picked, nextS2] = pickRandom(pool, state)
    state = nextS2
    chosen.push(picked)
    chosenIds.add(picked.id)
  }

  return { cards: chosen, rngState: state }
}

function markCurrentNodeCleared(run: RunState): RunState['map'] {
  if (!run.map.currentNodeId) return run.map
  return {
    ...run.map,
    nodes: run.map.nodes.map((node) =>
      node.id === run.map.currentNodeId
        ? { ...node, visited: true, cleared: true }
        : node,
    ),
  }
}

function syncRunAfterCombat(
  run: RunState,
  nextCombat: CombatState,
  prevEventCount: number,
): RunState {
  const newEvents = nextCombat.events.slice(prevEventCount)
  let addedCardsPlayed = 0
  let addedDamage = 0

  for (const evt of newEvents) {
    if (evt.type === 'card_played') {
      addedCardsPlayed += 1
    } else if (
      evt.type === 'damage' &&
      evt.target &&
      evt.target !== 'player' &&
      evt.value
    ) {
      addedDamage += evt.value
    }
  }

  const nextStats = {
    ...run.stats,
    cardsPlayed: run.stats.cardsPlayed + addedCardsPlayed,
    totalDamageDealt: run.stats.totalDamageDealt + addedDamage,
    maxSingleTurnCards: Math.max(
      run.stats.maxSingleTurnCards,
      nextCombat.maxCardsPlayedSingleTurn,
    ),
  }

  const baseUpdated: RunState = {
    ...run,
    rngState: nextCombat.rngState,
    playerHp: nextCombat.playerHp,
    combat: nextCombat,
    stats: nextStats,
    nextUid: nextCombat.nextUid,
  }

  if (nextCombat.phase === 'defeat') {
    return {
      ...baseUpdated,
      screen: 'defeat',
    }
  }

  if (nextCombat.phase === 'victory') {
    const currentNode = run.map.nodes.find((n) => n.id === run.map.currentNodeId)
    const clearedMap = markCurrentNodeCleared(baseUpdated)
    const isBoss = currentNode?.type === 'boss'
    const isElite = currentNode?.type === 'elite'

    const victoryStats = {
      ...nextStats,
      combatsWon: nextStats.combatsWon + 1,
      elitesWon: nextStats.elitesWon + (isElite ? 1 : 0),
    }

    if (isBoss) {
      return {
        ...baseUpdated,
        map: clearedMap,
        stats: victoryStats,
        screen: 'victory',
      }
    }

    const [goldAmt, rng1] = randInt(
      nextCombat.rngState,
      isElite ? 40 : 18,
      isElite ? 58 : 30,
    )
    const draft = generateDraftCards(rng1, isElite, run.floor)
    let rngState = draft.rngState

    let rewardRelic: RelicDefinition | null = null
    let nextRelics = run.relics
    if (isElite) {
      const relicPick = pickUnownedRelic(run.relics, rngState, run.floor >= 5)
      rewardRelic = relicPick.relic
      rngState = relicPick.rngState
      if (rewardRelic && !nextRelics.includes(rewardRelic.id)) {
        nextRelics = [...nextRelics, rewardRelic.id]
      }
    }

    return {
      ...baseUpdated,
      rngState,
      gold: run.gold + goldAmt,
      relics: nextRelics,
      map: clearedMap,
      rewardCards: draft.cards,
      rewardRelic,
      rewardGold: goldAmt,
      stats: victoryStats,
      screen: 'reward',
    }
  }

  return baseUpdated
}

export function createNewRun(seed?: number): RunState {
  const normalizedSeed =
    seed !== undefined ? (Math.floor(seed) >>> 0) || 1 : ((Date.now() & 0x7fffffff) || 1337)

  let uidCounter = 1
  const deck: CardInstance[] = STARTER_DECK_IDS.map((defId) => {
    const uid = `card_${uidCounter}`
    uidCounter += 1
    return { uid, defId }
  })

  const map = generateMap(normalizedSeed, DEFAULT_MAP_ROWS)

  return {
    seed: normalizedSeed,
    rngState: (normalizedSeed ^ 0x51f15e1d) >>> 0,
    screen: 'title',
    floor: 0,
    playerHp: STARTING_MAX_HP,
    playerMaxHp: STARTING_MAX_HP,
    gold: STARTING_GOLD,
    deck,
    relics: ['copper_heatsink'],
    map,
    combat: null,
    rewardCards: [],
    rewardRelic: null,
    rewardGold: 0,
    activeEvent: null,
    eventResultText: null,
    stats: {
      combatsWon: 0,
      elitesWon: 0,
      cardsPlayed: 0,
      totalDamageDealt: 0,
      maxSingleTurnCards: 0,
    },
    nextUid: uidCounter,
  }
}

export function startRunFromTitle(run: RunState, seed?: number): RunState {
  if (seed !== undefined && ((Math.floor(seed) >>> 0) || 1) !== run.seed) {
    const fresh = createNewRun(seed)
    return {
      ...fresh,
      screen: 'map',
    }
  }
  return {
    ...run,
    screen: 'map',
  }
}

export function enterMapNode(run: RunState, nodeId: string): RunState {
  if (run.screen !== 'map') return run

  const selectable = getSelectableNodeIds(run.map)
  if (!selectable.includes(nodeId)) return run

  const node = run.map.nodes.find((n) => n.id === nodeId)
  if (!node) return run

  const updatedMap: RunState['map'] = {
    ...run.map,
    currentNodeId: nodeId,
    nodes: run.map.nodes.map((n) =>
      n.id === nodeId ? { ...n, visited: true } : n,
    ),
  }

  const nextFloor = node.row + 1

  if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
    const enc = getEncounterForNode(node.type, node.row, run.rngState, run.nextUid)
    const combat = createCombat({
      seed: run.seed,
      rngState: enc.rngState,
      playerHp: run.playerHp,
      playerMaxHp: run.playerMaxHp,
      deck: run.deck,
      relics: run.relics,
      enemies: enc.enemies,
      nextUid: enc.nextUid,
    })

    return {
      ...run,
      rngState: combat.rngState,
      floor: nextFloor,
      map: updatedMap,
      combat,
      rewardCards: [],
      rewardRelic: null,
      rewardGold: 0,
      activeEvent: null,
      eventResultText: null,
      screen: 'combat',
      nextUid: combat.nextUid,
    }
  }

  if (node.type === 'rest') {
    return {
      ...run,
      floor: nextFloor,
      map: updatedMap,
      screen: 'rest',
    }
  }

  if (node.type === 'event') {
    const picked = pickRunEvent(run.rngState)
    return {
      ...run,
      rngState: picked.rngState,
      floor: nextFloor,
      map: updatedMap,
      activeEvent: picked.event,
      eventResultText: null,
      screen: 'event',
    }
  }

  // Treasure node
  const relicPick = pickUnownedRelic(run.relics, run.rngState, false)
  const [treasureGold, nextRng] = randInt(relicPick.rngState, 35, 55)
  return {
    ...run,
    rngState: nextRng,
    floor: nextFloor,
    map: updatedMap,
    rewardRelic: relicPick.relic,
    rewardGold: treasureGold,
    screen: 'treasure',
  }
}

export function playCardInRun(
  run: RunState,
  cardUid: string,
  targetEnemyUid?: string,
): RunState {
  if (run.screen !== 'combat' || !run.combat) return run
  const prevLen = run.combat.events.length
  const nextCombat = playCard(run.combat, cardUid, targetEnemyUid)
  if (nextCombat === run.combat) return run
  return syncRunAfterCombat(run, nextCombat, prevLen)
}

export function endTurnInRun(run: RunState): RunState {
  if (run.screen !== 'combat' || !run.combat) return run
  const prevLen = run.combat.events.length
  const nextCombat = endPlayerTurn(run.combat)
  if (nextCombat === run.combat) return run
  return syncRunAfterCombat(run, nextCombat, prevLen)
}

export function pickRewardCard(run: RunState, cardId: string | null): RunState {
  if (run.screen !== 'reward') return run

  let nextDeck = run.deck
  let nextUid = run.nextUid
  let nextGold = run.gold

  if (cardId !== null) {
    getCardDef(cardId)
    nextDeck = [...run.deck, { uid: `card_${nextUid}`, defId: cardId }]
    nextUid += 1
  } else {
    nextGold += 15
  }

  return {
    ...run,
    deck: nextDeck,
    gold: nextGold,
    combat: null,
    rewardCards: [],
    rewardRelic: null,
    rewardGold: 0,
    screen: 'map',
    nextUid,
  }
}

export function claimTreasure(run: RunState): RunState {
  if (run.screen !== 'treasure') return run

  let nextRelics = run.relics
  if (run.rewardRelic && !nextRelics.includes(run.rewardRelic.id)) {
    nextRelics = [...nextRelics, run.rewardRelic.id]
  }

  return {
    ...run,
    gold: run.gold + run.rewardGold,
    relics: nextRelics,
    map: markCurrentNodeCleared(run),
    rewardRelic: null,
    rewardGold: 0,
    screen: 'map',
  }
}

export function restHeal(run: RunState): RunState {
  if (run.screen !== 'rest') return run
  const healAmt = Math.round(run.playerMaxHp * 0.3)
  return {
    ...run,
    playerHp: Math.min(run.playerMaxHp, run.playerHp + healAmt),
    map: markCurrentNodeCleared(run),
    screen: 'map',
  }
}

export function restRemoveCard(run: RunState, cardUid: string): RunState {
  if (run.screen !== 'rest') return run
  const exists = run.deck.some((c) => c.uid === cardUid)
  if (!exists) return run

  const nextDeck = run.deck.filter((c) => c.uid !== cardUid)
  return {
    ...run,
    deck: nextDeck.length > 0 ? nextDeck : run.deck,
    map: markCurrentNodeCleared(run),
    screen: 'map',
  }
}

export function resolveEventChoice(run: RunState, choiceId: string): RunState {
  if (run.screen !== 'event' || !run.activeEvent) return run

  const choice = run.activeEvent.choices.find((c) => c.id === choiceId)
  if (!choice) return run

  let rngState = run.rngState
  let playerHp = run.playerHp
  let gold = run.gold
  let deck = run.deck.slice()
  let relics = run.relics.slice()
  let nextUid = run.nextUid

  const { effect } = choice
  const notes: string[] = [choice.outcomeText]

  if (effect.damage && effect.damage > 0) {
    playerHp = Math.max(0, playerHp - effect.damage)
    notes.push(`(-${effect.damage} HP)`)
  }

  if (effect.heal && effect.heal > 0 && playerHp > 0) {
    const before = playerHp
    playerHp = Math.min(run.playerMaxHp, playerHp + effect.heal)
    notes.push(`(+${playerHp - before} HP)`)
  }

  if (effect.gainGold && effect.gainGold > 0) {
    gold += effect.gainGold
    notes.push(`(+${effect.gainGold} Credits)`)
  }

  if (effect.gainRelic) {
    const pick = pickUnownedRelic(relics, rngState, false)
    rngState = pick.rngState
    if (pick.relic) {
      relics.push(pick.relic.id)
      notes.push(`(Relic: ${pick.relic.name})`)
    }
  }

  if (effect.gainCardRarity) {
    const rarity: CardRarity = effect.gainCardRarity
    const pool = CARDS.filter((c) => c.rarity === rarity)
    if (pool.length > 0) {
      const [picked, nextRng] = pickRandom(pool, rngState)
      rngState = nextRng
      deck.push({ uid: `card_${nextUid}`, defId: picked.id })
      nextUid += 1
      notes.push(`(Card: ${picked.name})`)
    }
  }

  if (effect.removeRandomStarter) {
    const starters = deck.filter((c) => getCardDef(c.defId).rarity === 'starter')
    if (starters.length > 0 && deck.length > 1) {
      const [picked, nextRng] = pickRandom(starters, rngState)
      rngState = nextRng
      deck = deck.filter((c) => c.uid !== picked.uid)
      notes.push(`(Removed: ${getCardDef(picked.defId).name})`)
    }
  }

  const clearedMap = markCurrentNodeCleared(run)
  if (playerHp <= 0) {
    return {
      ...run,
      rngState,
      playerHp: 0,
      gold,
      deck,
      relics,
      map: clearedMap,
      eventResultText: notes.join(' '),
      screen: 'defeat',
      nextUid,
    }
  }

  return {
    ...run,
    rngState,
    playerHp,
    gold,
    deck,
    relics,
    map: clearedMap,
    eventResultText: notes.join(' '),
    nextUid,
  }
}

export function returnToMap(run: RunState): RunState {
  if (run.screen === 'victory' || run.screen === 'defeat') return run
  return {
    ...run,
    map: markCurrentNodeCleared(run),
    combat: null,
    rewardCards: [],
    rewardRelic: null,
    rewardGold: 0,
    activeEvent: null,
    eventResultText: null,
    screen: 'map',
  }
}
