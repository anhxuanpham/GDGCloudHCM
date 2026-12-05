import type { RunEvent } from './types'
import { pickRandom } from './rng'

/**
 * 6 distinct cyber-terminal encounter events with meaningful risk/reward choices.
 */
export const RUN_EVENTS: RunEvent[] = [
  {
    id: 'abandoned_server_rack',
    title: 'Abandoned Server Rack',
    description:
      'A humming Tier-4 blade chassis sits half-melted in an unindexed corridor. Its encrypted ROM bays still blink amber.',
    choices: [
      {
        id: 'salvage_hardware',
        label: 'Hot-Swap Hardware Module',
        description: 'Take 8 shock damage. Gain a random Relic.',
        outcomeText: 'Arcing capacitors sear your rig, but you extract an intact relic module.',
        effect: { damage: 8, gainRelic: true },
      },
      {
        id: 'strip_firmware',
        label: 'Extract Rare Firmware',
        description: 'Add a random Rare card to your deck and gain 20 Credits.',
        outcomeText: 'You decrypt a clean firmware image and pocket the loose bus credits.',
        effect: { gainCardRarity: 'rare', gainGold: 20 },
      },
      {
        id: 'coolant_siphon',
        label: 'Siphon Coolant Loop',
        description: 'Restore 16 HP.',
        outcomeText: 'Fresh dielectric coolant flushes your chassis back into nominal thermals.',
        effect: { heal: 16 },
      },
    ],
  },
  {
    id: 'black_market_daemon',
    title: 'Black-Market Compiler',
    description:
      'A hooded maintenance daemon projects a flickering terminal offering illegal bytecode optimization.',
    choices: [
      {
        id: 'purge_legacy_code',
        label: 'Strip Legacy Subroutine',
        description: 'Remove a random Starter card from your deck. Take 5 damage.',
        outcomeText: 'The daemon shears away bloated starter code with a sharp voltage spike.',
        effect: { removeRandomStarter: true, damage: 5 },
      },
      {
        id: 'buy_uncommon_patch',
        label: 'Download Uncommon Patch',
        description: 'Gain a random Uncommon card and 30 Credits.',
        outcomeText: 'A crisp tactical exploit streams directly into your combat deck.',
        effect: { gainCardRarity: 'uncommon', gainGold: 30 },
      },
      {
        id: 'decline_and_patch',
        label: 'Run Self-Diagnostics',
        description: 'Restore 12 HP.',
        outcomeText: 'You decline the shady daemon and patch micro-fractures along your armor.',
        effect: { heal: 12 },
      },
    ],
  },
  {
    id: 'overclocked_substation',
    title: 'Overclocked Substation',
    description:
      'High-frequency bus bars crackle with spare current. A diagnostic jack hangs invitingly beside a warning placard.',
    choices: [
      {
        id: 'tap_bus_bars',
        label: 'Direct Bus Tap',
        description: 'Take 10 damage. Gain a random Rare card and 45 Credits.',
        outcomeText: 'Your chassis shudders from the surge, recording a potent high-voltage routine.',
        effect: { damage: 10, gainCardRarity: 'rare', gainGold: 45 },
      },
      {
        id: 'stabilize_grid',
        label: 'Stabilize Capacitor Bank',
        description: 'Restore 14 HP and gain 15 Credits.',
        outcomeText: 'Balancing the substation load bleeds gentle repair energy into your cells.',
        effect: { heal: 14, gainGold: 15 },
      },
    ],
  },
  {
    id: 'quarantined_sandbox',
    title: 'Quarantined Sandbox',
    description:
      'Inside an air-gapped glass vault, three synthetic viruses cycle endlessly across an amber CRT display.',
    choices: [
      {
        id: 'harvest_payload',
        label: 'Capture Live Payload',
        description: 'Take 6 damage. Gain a random Uncommon card and remove 1 Starter card.',
        outcomeText: 'A stray thread nips your shielding, overwriting obsolete starter instructions.',
        effect: { damage: 6, gainCardRarity: 'uncommon', removeRandomStarter: true },
      },
      {
        id: 'sell_telemetry',
        label: 'Log Telemetry & Leave',
        description: 'Gain 40 Credits.',
        outcomeText: 'You snapshot the sandbox signatures and bank the bounty credits safely.',
        effect: { gainGold: 40 },
      },
    ],
  },
  {
    id: 'cryo_maintenance_bay',
    title: 'Cryo Maintenance Bay',
    description:
      'An automated repair gantry wakes as you step through the bulkhead. Its robotic arms await authorization.',
    choices: [
      {
        id: 'full_chassis_wash',
        label: 'Authorize Full Chassis Flush',
        description: 'Restore 22 HP.',
        outcomeText: 'Sub-zero mist seals ruptured conduits and restores substantial integrity.',
        effect: { heal: 22 },
      },
      {
        id: 'recalibrate_deck',
        label: 'Precision Deck Trim',
        description: 'Remove a random Starter card and restore 8 HP.',
        outcomeText: 'The gantry prunes redundant starter logic and seals minor hull burns.',
        effect: { removeRandomStarter: true, heal: 8 },
      },
    ],
  },
  {
    id: 'corrupted_vault_node',
    title: 'Corrupted Vault Node',
    description:
      'A locked corporate ledger terminal flashes a decaying checksum. One brute-force attempt remains before lock-out.',
    choices: [
      {
        id: 'crack_vault',
        label: 'Brute-Force Hardware Seal',
        description: 'Take 9 damage. Gain a random Relic and 25 Credits.',
        outcomeText: 'Counter-intrusion spikes bite through your shielding, but the vault pops open.',
        effect: { damage: 9, gainRelic: true, gainGold: 25 },
      },
      {
        id: 'skim_cache',
        label: 'Skim Unencrypted Cache',
        description: 'Gain 35 Credits and a random Common card.',
        outcomeText: 'You quietly lift the outer cache without tripping the security tripwire.',
        effect: { gainGold: 35, gainCardRarity: 'common' },
      },
      {
        id: 'abort_safely',
        label: 'Harvest Standby Cells',
        description: 'Restore 10 HP.',
        outcomeText: 'You skip the encrypted core and draw clean charge from the emergency UPS.',
        effect: { heal: 10 },
      },
    ],
  },
]

export function pickRunEvent(rngState: number): { event: RunEvent; rngState: number } {
  const [event, nextState] = pickRandom(RUN_EVENTS, rngState)
  return { event, rngState: nextState }
}
