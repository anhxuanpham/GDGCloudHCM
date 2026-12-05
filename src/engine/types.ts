/**
 * Canonical shared TypeScript contracts for OVERCLOCK // Procedural Roguelike Deckbuilder.
 *
 * All game engine modules, UI components, and the Monte Carlo balance simulator
 * build against the types defined in this file.
 */

export type CardType = 'attack' | 'skill' | 'power' | 'status'

export type CardRarity = 'starter' | 'common' | 'uncommon' | 'rare'

export type CardTarget = 'enemy' | 'all_enemies' | 'self'

/**
 * Canonical status effect identifiers and rules:
 *
 * - `overclock`: Each stack adds +2 damage to all Attack cards. At the end of
 *   the player's turn, if stacks >= 4, take 2 thermal self-damage (unblocked)
 *   and decay by 1; otherwise decay by 1.
 * - `memory_leak`: At the end of the afflicted entity's turn, lose HP equal to
 *   stacks (bypasses Block) and decrement stacks by 1.
 * - `firewall`: At the start of the entity's turn, gain Block equal to
 *   `stacks * 2` and retain up to `stacks * 2` unused Block from the previous
 *   turn; then decay by 1 stack.
 * - `vulnerable`: Takes 50% increased Attack damage (rounded down). Decays by
 *   1 at end of turn.
 * - `weak`: Deals 25% reduced Attack damage (rounded down). Decays by 1 at end
 *   of turn.
 * - `thorns`: When hit by an Attack, deals damage equal to stacks back to the
 *   attacker.
 */
export type StatusId =
  | 'overclock'
  | 'memory_leak'
  | 'firewall'
  | 'vulnerable'
  | 'weak'
  | 'thorns'

/** Active status stack counts keyed by StatusId. Zero or missing means inactive. */
export type StatusMap = Partial<Record<StatusId, number>>

/**
 * Data-driven discriminated union describing atomic effects executed when a card is played.
 */
export type CardEffect =
  | {
      kind: 'damage'
      amount: number
      hits?: number
      scalingStatus?: StatusId
      scalingMultiplier?: number
    }
  | {
      kind: 'block'
      amount: number
      scalingStatus?: StatusId
      scalingMultiplier?: number
    }
  | {
      kind: 'draw'
      amount: number
    }
  | {
      kind: 'energy'
      amount: number
    }
  | {
      kind: 'apply_status'
      status: StatusId
      amount: number
      target: 'self' | 'target' | 'all_enemies'
    }
  | {
      kind: 'heal'
      amount: number
    }
  | {
      kind: 'self_damage'
      amount: number
    }
  | {
      kind: 'double_status'
      status: StatusId
      target: 'self' | 'target'
    }
  | {
      kind: 'cleanse_status'
      status?: StatusId
    }
  | {
      kind: 'damage_equal_block'
      multiplier?: number
    }
  | {
      kind: 'add_card_to_discard'
      cardId: string
      count?: number
    }
  | {
      kind: 'exhaust_random_hand'
      count: number
      drawPerExhausted?: number
      blockPerExhausted?: number
    }

export interface CardDefinition {
  id: string
  name: string
  type: CardType
  rarity: CardRarity
  cost: number
  target: CardTarget
  description: string
  effects: CardEffect[]
  exhaust?: boolean
  innate?: boolean
  retain?: boolean
  unplayable?: boolean
  tags?: string[]
  artKey: string
}

export interface CardInstance {
  uid: string
  defId: string
}

export type RelicTrigger =
  | 'combat_start'
  | 'turn_start'
  | 'turn_end'
  | 'on_card_play'
  | 'on_attack'
  | 'on_status_applied'
  | 'on_enemy_killed'
  | 'combat_end'

export type RelicRarity = 'starter' | 'common' | 'uncommon' | 'rare' | 'boss'

export interface RelicDefinition {
  id: string
  name: string
  rarity: RelicRarity
  description: string
  trigger: RelicTrigger
  iconKey: string
  value?: number
  statusId?: StatusId
}

export type EnemyIntentType =
  | 'attack'
  | 'multi_attack'
  | 'defend'
  | 'buff'
  | 'debuff'
  | 'attack_debuff'
  | 'heavy_charge'

export interface EnemyIntent {
  type: EnemyIntentType
  label: string
  damage?: number
  hits?: number
  block?: number
  status?: StatusId
  statusAmount?: number
  selfStatus?: StatusId
  selfStatusAmount?: number
}

export type EnemyTier = 'normal' | 'elite' | 'boss'

export interface EnemyDefinition {
  id: string
  name: string
  title: string
  tier: EnemyTier
  maxHp: number
  artKey: string
  flavor: string
  intentPattern: EnemyIntent[]
  aiProfile?: string
}

export interface EnemyInstance {
  uid: string
  defId: string
  name: string
  title: string
  tier: EnemyTier
  hp: number
  maxHp: number
  block: number
  statuses: StatusMap
  intent: EnemyIntent
  turnIndex: number
  artKey: string
}

export type CombatEventType =
  | 'card_played'
  | 'damage'
  | 'block'
  | 'status'
  | 'heal'
  | 'enemy_action'
  | 'relic_trigger'
  | 'overheat'
  | 'enemy_defeated'
  | 'turn_start'
  | 'turn_end'
  | 'info'

export interface CombatEvent {
  id: string
  turn: number
  type: CombatEventType
  source?: string
  target?: string
  value?: number
  status?: StatusId
  text: string
}

export type CombatPhase = 'player_turn' | 'enemy_turn' | 'victory' | 'defeat'

export interface CombatState {
  seed: number
  rngState: number
  turn: number
  phase: CombatPhase
  playerHp: number
  playerMaxHp: number
  playerBlock: number
  playerEnergy: number
  playerMaxEnergy: number
  playerStatuses: StatusMap
  drawPile: CardInstance[]
  hand: CardInstance[]
  discardPile: CardInstance[]
  exhaustPile: CardInstance[]
  enemies: EnemyInstance[]
  relics: string[]
  cardsPlayedThisTurn: number
  cardsPlayedTotal: number
  maxCardsPlayedSingleTurn: number
  infiniteGuardTriggered: boolean
  events: CombatEvent[]
  nextUid: number
}

export type MapNodeType =
  | 'combat'
  | 'elite'
  | 'rest'
  | 'treasure'
  | 'event'
  | 'boss'

export interface MapNode {
  id: string
  row: number
  col: number
  type: MapNodeType
  label: string
  x: number
  y: number
  connections: string[]
  visited: boolean
  cleared: boolean
}

export interface GameMap {
  seed: number
  rows: number
  nodes: MapNode[]
  currentNodeId: string | null
  bossNodeId: string
}

export type RunScreen =
  | 'title'
  | 'map'
  | 'combat'
  | 'reward'
  | 'rest'
  | 'event'
  | 'treasure'
  | 'victory'
  | 'defeat'

export interface EventChoiceEffect {
  heal?: number
  damage?: number
  gainRelic?: boolean
  gainCardRarity?: CardRarity
  removeRandomStarter?: boolean
  gainGold?: number
}

export interface EventChoice {
  id: string
  label: string
  description: string
  outcomeText: string
  effect: EventChoiceEffect
}

export interface RunEvent {
  id: string
  title: string
  description: string
  choices: EventChoice[]
}

export interface RunStats {
  combatsWon: number
  elitesWon: number
  cardsPlayed: number
  totalDamageDealt: number
  maxSingleTurnCards: number
}

export interface RunState {
  seed: number
  rngState: number
  screen: RunScreen
  floor: number
  playerHp: number
  playerMaxHp: number
  gold: number
  deck: CardInstance[]
  relics: string[]
  map: GameMap
  combat: CombatState | null
  rewardCards: CardDefinition[]
  rewardRelic: RelicDefinition | null
  rewardGold: number
  activeEvent: RunEvent | null
  eventResultText: string | null
  stats: RunStats
  nextUid: number
}

export interface NerfedCardRecord {
  cardId: string
  cardName: string
  change: string
  reason: string
}

export interface TopCardTelemetry {
  cardId: string
  name: string
  winRateWithCard: number
  pickCount: number
  avgPlaysPerRun: number
}

export interface ArchetypeStat {
  name: string
  runs: number
  winRate: number
}

export interface BalanceTelemetry {
  generatedAt: string
  runsSimulated: number
  winRate: number
  avgFloorReached: number
  avgCombatTurns: number
  infiniteLoopsDetected: number
  maxCardsSingleTurn: number
  nerfedCards: NerfedCardRecord[]
  topCards: TopCardTelemetry[]
  archetypeStats: ArchetypeStat[]
}
