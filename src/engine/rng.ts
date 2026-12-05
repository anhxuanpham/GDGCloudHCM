/**
 * Deterministic PRNG utilities (Mulberry32) for reproducible runs, map layouts,
 * card shuffling, enemy intents, and Monte Carlo balance simulations.
 */

export function nextRandom(rngState: number): [number, number] {
  const next = (rngState + 0x6d2b79f5) | 0
  let t = Math.imul(next ^ (next >>> 15), 1 | next)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296
  return [value, next >>> 0]
}

export function randInt(rngState: number, min: number, max: number): [number, number] {
  const [r, next] = nextRandom(rngState)
  if (max <= min) {
    return [min, next]
  }
  const value = min + Math.floor(r * (max - min + 1))
  return [value, next]
}

export function shuffle<T>(items: readonly T[], rngState: number): [T[], number] {
  const copy = items.slice()
  let state = rngState
  for (let i = copy.length - 1; i > 0; i--) {
    const [j, next] = randInt(state, 0, i)
    state = next
    const tmp = copy[i]!
    copy[i] = copy[j]!
    copy[j] = tmp
  }
  return [copy, state]
}

export function pickRandom<T>(items: readonly T[], rngState: number): [T, number] {
  if (items.length === 0) {
    throw new Error('pickRandom called on empty array')
  }
  const [idx, next] = randInt(rngState, 0, items.length - 1)
  return [items[idx]!, next]
}
