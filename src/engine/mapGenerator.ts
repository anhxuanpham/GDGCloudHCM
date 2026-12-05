import type { GameMap, MapNode, MapNodeType } from './types'
import { nextRandom, pickRandom, randInt } from './rng'

const NODE_LABELS: Record<MapNodeType, string> = {
  combat: 'Hostile Node',
  elite: 'Elite Firewall',
  rest: 'Cryo Dock',
  treasure: 'Data Cache',
  event: 'Dark Terminal',
  boss: 'Ring-0 Core',
}

function chooseRowNodeTypes(
  row: number,
  totalRows: number,
  count: number,
  rngState: number,
): [MapNodeType[], number] {
  let state = rngState

  if (row === 0) {
    return [Array.from({ length: count }, () => 'combat'), state]
  }
  if (row === totalRows - 1) {
    return [['boss'], state]
  }
  if (row === totalRows - 2) {
    return [Array.from({ length: count }, () => 'rest'), state]
  }

  const types: MapNodeType[] = []

  // Guarantee meaningful variety across middle rows
  if (row === 1) {
    const pool: MapNodeType[] = ['combat', 'combat', 'event']
    for (let i = 0; i < count; i++) {
      const [picked, next] = pickRandom(pool, state)
      state = next
      types.push(picked)
    }
    if (!types.includes('combat')) {
      types[0] = 'combat'
    }
    return [types, state]
  }

  if (row === 3) {
    // Mid-run treasure + elite opportunity
    const pool: MapNodeType[] = ['combat', 'event', 'elite', 'treasure']
    for (let i = 0; i < count; i++) {
      const [picked, next] = pickRandom(pool, state)
      state = next
      types.push(picked)
    }
    if (!types.includes('treasure')) {
      types[Math.floor(count / 2)] = 'treasure'
    }
    if (!types.includes('combat')) {
      types[0] = 'combat'
    }
    return [types, state]
  }

  const pool: MapNodeType[] =
    row === 2
      ? ['combat', 'combat', 'event', 'elite', 'rest']
      : ['combat', 'elite', 'event', 'rest', 'treasure']

  for (let i = 0; i < count; i++) {
    const [picked, next] = pickRandom(pool, state)
    state = next
    types.push(picked)
  }

  // Ensure at least one combat or elite on mid/late rows
  if (!types.includes('combat') && !types.includes('elite')) {
    types[0] = 'combat'
  }
  if (row >= 4 && !types.includes('elite') && count >= 3) {
    types[count - 1] = 'elite'
  }

  return [types, state]
}

export function generateMap(seed: number, rows = 8): GameMap {
  let state = (seed ^ 0x9e3779b9) >>> 0
  const rowNodes: MapNode[][] = []

  for (let r = 0; r < rows; r++) {
    let count: number
    if (r === 0) {
      count = 3
    } else if (r === rows - 1) {
      count = 1
    } else if (r === rows - 2) {
      const [c, next] = randInt(state, 2, 3)
      state = next
      count = c
    } else {
      const [c, next] = randInt(state, 3, 4)
      state = next
      count = c
    }

    const [types, nextState] = chooseRowNodeTypes(r, rows, count, state)
    state = nextState

    const yBase = rows > 1 ? 0.08 + (r / (rows - 1)) * 0.84 : 0.5
    const nodesInRow: MapNode[] = []

    for (let c = 0; c < count; c++) {
      const xBase = count === 1 ? 0.5 : 0.16 + (c / (count - 1)) * 0.68
      const [jx, s1] = nextRandom(state)
      const [jy, s2] = nextRandom(s1)
      state = s2

      const xJitter = count === 1 ? 0 : (jx - 0.5) * 0.045
      const yJitter = r === 0 || r === rows - 1 ? 0 : (jy - 0.5) * 0.025
      const type = types[c]!

      nodesInRow.push({
        id: `n_${r}_${c}`,
        row: r,
        col: c,
        type,
        label: NODE_LABELS[type],
        x: Number(Math.min(0.92, Math.max(0.08, xBase + xJitter)).toFixed(4)),
        y: Number(Math.min(0.94, Math.max(0.06, yBase + yJitter)).toFixed(4)),
        connections: [],
        visited: false,
        cleared: false,
      })
    }

    rowNodes.push(nodesInRow)
  }

  // Build non-crossing forward DAG edges between row r and row r+1
  for (let r = 0; r < rows - 1; r++) {
    const curr = rowNodes[r]!
    const next = rowNodes[r + 1]!
    const n = curr.length
    const m = next.length

    const edgeSet: Array<[number, number]> = []
    const hasEdge = (i: number, j: number): boolean =>
      edgeSet.some(([a, b]) => a === i && b === j)
    const crossesExisting = (i: number, j: number): boolean =>
      edgeSet.some(([a, b]) => (a < i && b > j) || (a > i && b < j))

    const addEdge = (i: number, j: number): void => {
      if (i < 0 || i >= n || j < 0 || j >= m) return
      if (hasEdge(i, j) || crossesExisting(i, j)) return
      edgeSet.push([i, j])
    }

    // 1. Ensure every source node has at least one monotonic outgoing edge
    for (let i = 0; i < n; i++) {
      const targetIdx =
        m === 1 ? 0 : n === 1 ? i : Math.round((i / (n - 1)) * (m - 1))
      addEdge(i, targetIdx)
    }

    // 2. Ensure every target node has at least one incoming edge
    for (let j = 0; j < m; j++) {
      const hasIncoming = edgeSet.some(([, b]) => b === j)
      if (!hasIncoming) {
        const srcIdx =
          n === 1 ? 0 : m === 1 ? 0 : Math.round((j / (m - 1)) * (n - 1))
        addEdge(srcIdx, j)
      }
    }

    // 3. Add optional non-crossing diagonal branches for player routing choices
    for (let i = 0; i < n; i++) {
      const [roll, nextS] = nextRandom(state)
      state = nextS
      if (roll < 0.55) {
        const base = m === 1 ? 0 : n === 1 ? 0 : Math.round((i / (n - 1)) * (m - 1))
        const [dirRoll, nextS2] = nextRandom(state)
        state = nextS2
        const candidates = dirRoll < 0.5 ? [base + 1, base - 1] : [base - 1, base + 1]
        for (const cand of candidates) {
          if (cand >= 0 && cand < m && !hasEdge(i, cand) && !crossesExisting(i, cand)) {
            addEdge(i, cand)
            break
          }
        }
      }
    }

    // Sort connections left-to-right and commit to nodes
    for (let i = 0; i < n; i++) {
      const targets = edgeSet
        .filter(([a]) => a === i)
        .map(([, b]) => b)
        .sort((a, b) => a - b)
      curr[i]!.connections = targets.map((b) => next[b]!.id)
    }
  }

  const allNodes = rowNodes.flat()
  const bossNode = rowNodes[rows - 1]![0]!

  return {
    seed,
    rows,
    nodes: allNodes,
    currentNodeId: null,
    bossNodeId: bossNode.id,
  }
}

export function getSelectableNodeIds(map: GameMap): string[] {
  if (map.currentNodeId === null) {
    return map.nodes.filter((n) => n.row === 0).map((n) => n.id)
  }
  const current = map.nodes.find((n) => n.id === map.currentNodeId)
  if (!current || !current.cleared) {
    return []
  }
  return current.connections.slice()
}
