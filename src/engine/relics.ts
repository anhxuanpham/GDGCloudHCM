import type { RelicDefinition } from './types'

/**
 * 10 unique cybernetic hardware relics covering all rarities and combat triggers.
 */
export const RELICS: RelicDefinition[] = [
  {
    id: 'copper_heatsink',
    name: 'Copper Heatsink',
    rarity: 'starter',
    description: 'At the start of combat, gain 1 Overclock and 5 Block.',
    trigger: 'combat_start',
    iconKey: 'heatsink',
    value: 1,
    statusId: 'overclock',
  },
  {
    id: 'surge_protector',
    name: 'Surge Protector',
    rarity: 'common',
    description: 'At the start of each turn, gain 4 Block.',
    trigger: 'turn_start',
    iconKey: 'shield',
    value: 4,
  },
  {
    id: 'thermal_paste',
    name: 'Thermal Paste',
    rarity: 'common',
    description: 'At the end of your turn, if you played at least 3 cards, gain 1 Firewall and 3 Block.',
    trigger: 'turn_end',
    iconKey: 'paste',
    value: 1,
    statusId: 'firewall',
  },
  {
    id: 'vampiric_bus',
    name: 'Vampiric Bus',
    rarity: 'common',
    description: 'Whenever you defeat an enemy, heal 5 HP.',
    trigger: 'on_enemy_killed',
    iconKey: 'drain',
    value: 5,
  },
  {
    id: 'packet_sniffer',
    name: 'Packet Sniffer',
    rarity: 'uncommon',
    description: 'Whenever you apply Memory Leak to an enemy, apply +1 additional Memory Leak.',
    trigger: 'on_status_applied',
    iconKey: 'virus',
    value: 1,
    statusId: 'memory_leak',
  },
  {
    id: 'overvolt_coil',
    name: 'Overvolt Coil',
    rarity: 'uncommon',
    description: 'Whenever you play an Attack card, deal 2 bonus damage to the target.',
    trigger: 'on_attack',
    iconKey: 'bolt',
    value: 2,
  },
  {
    id: 'clock_divider',
    name: 'Clock Divider',
    rarity: 'uncommon',
    description: 'On the 4th card you play each turn, gain +1 Energy.',
    trigger: 'on_card_play',
    iconKey: 'cycle',
    value: 4,
  },
  {
    id: 'nanobot_repair',
    name: 'Nanobot Repair',
    rarity: 'rare',
    description: 'At the end of combat, restore 8 HP.',
    trigger: 'combat_end',
    iconKey: 'repair',
    value: 8,
  },
  {
    id: 'cryo_core',
    name: 'Cryo Core',
    rarity: 'rare',
    description: 'At the start of combat, gain 3 Firewall and 2 Thorns.',
    trigger: 'combat_start',
    iconKey: 'core',
    value: 3,
    statusId: 'firewall',
  },
  {
    id: 'quantum_scheduler',
    name: 'Quantum Scheduler',
    rarity: 'boss',
    description: 'At the start of each turn, gain +1 Energy and draw 1 extra card.',
    trigger: 'turn_start',
    iconKey: 'quantum',
    value: 1,
  },
]

export const RELIC_BY_ID: Record<string, RelicDefinition> = Object.fromEntries(
  RELICS.map((relic) => [relic.id, relic]),
)

export function getRelicDef(id: string): RelicDefinition {
  const def = RELIC_BY_ID[id]
  if (!def) {
    throw new Error(`Unknown relic definition id: ${id}`)
  }
  return def
}
