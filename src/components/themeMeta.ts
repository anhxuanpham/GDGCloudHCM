import type { CardType, StatusId } from '../engine/types'

export function getCardAccentColor(type: CardType): string {
  switch (type) {
    case 'attack':
      return '#e5484d'
    case 'skill':
      return '#2dd4bf'
    case 'power':
      return '#f59e0b'
    case 'status':
      return '#84cc16'
  }
}

export interface StatusMeta {
  id: StatusId
  name: string
  short: string
  color: string
  bg: string
  border: string
  describe: (stacks: number) => string
}

export const STATUS_META: Record<StatusId, StatusMeta> = {
  overclock: {
    id: 'overclock',
    name: 'Overclock',
    short: 'OC',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(245, 158, 11, 0.42)',
    describe: (s) =>
      `+${s * 2} Attack damage. At end of turn, decays by 1${
        s >= 4
          ? ' — OVERHEAT ACTIVE: deals 2 unblocked thermal self-damage!'
          : ' (≥4 stacks triggers 2 self-damage).'
      }`,
  },
  memory_leak: {
    id: 'memory_leak',
    name: 'Memory Leak',
    short: 'LEAK',
    color: '#84cc16',
    bg: 'rgba(132, 204, 22, 0.14)',
    border: 'rgba(132, 204, 22, 0.42)',
    describe: (s) =>
      `At end of turn, loses ${s} HP (bypasses Block) and decays by 1 stack.`,
  },
  firewall: {
    id: 'firewall',
    name: 'Firewall',
    short: 'FW',
    color: '#2dd4bf',
    bg: 'rgba(45, 212, 191, 0.14)',
    border: 'rgba(45, 212, 191, 0.42)',
    describe: (s) =>
      `At start of turn, retains up to ${s * 2} unused Block and gains +${s * 2} Block, then decays by 1.`,
  },
  vulnerable: {
    id: 'vulnerable',
    name: 'Vulnerable',
    short: 'VULN',
    color: '#e5484d',
    bg: 'rgba(229, 72, 77, 0.14)',
    border: 'rgba(229, 72, 77, 0.42)',
    describe: (s) =>
      `Takes +50% Attack damage for ${s} turn${s === 1 ? '' : 's'}. Decays by 1 at end of turn.`,
  },
  weak: {
    id: 'weak',
    name: 'Weak',
    short: 'WEAK',
    color: '#9aa5b4',
    bg: 'rgba(154, 165, 180, 0.14)',
    border: 'rgba(154, 165, 180, 0.35)',
    describe: (s) =>
      `Deals 25% reduced Attack damage for ${s} turn${s === 1 ? '' : 's'}. Decays by 1 at end of turn.`,
  },
  thorns: {
    id: 'thorns',
    name: 'Thorns',
    short: 'THRN',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.12)',
    border: 'rgba(245, 158, 11, 0.36)',
    describe: (s) =>
      `When hit by an Attack, reflects ${s} damage back to the attacker.`,
  },
}
