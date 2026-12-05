import { useMemo, useState } from 'react'
import {
  Crosshair,
  Flame,
  Package,
  Skull,
  Terminal,
  Wrench,
  Check,
} from 'lucide-react'
import { getSelectableNodeIds } from '../engine'
import type { GameMap, MapNode, MapNodeType } from '../engine/types'

interface ProgressionMapProps {
  map: GameMap
  floor: number
  onSelectNode: (nodeId: string) => void
}

interface NodeStyleMeta {
  label: string
  hint: string
  color: string
  bg: string
  border: string
}

const NODE_META: Record<MapNodeType, NodeStyleMeta> = {
  combat: {
    label: 'Hostile Node',
    hint: 'Standard security patrol. Rewards Credits and a Card Draft.',
    color: '#e5484d',
    bg: 'rgba(229, 72, 77, 0.14)',
    border: 'rgba(229, 72, 77, 0.45)',
  },
  elite: {
    label: 'Elite Firewall',
    hint: 'High-threat combat encounter. Drops a Relic, extra Credits, and rare-weighted Draft.',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.16)',
    border: 'rgba(245, 158, 11, 0.52)',
  },
  rest: {
    label: 'Maintenance Bay',
    hint: 'Repair 30% Max HP or permanently Defragment (remove) 1 card from your deck.',
    color: '#22c55e',
    bg: 'rgba(34, 197, 94, 0.14)',
    border: 'rgba(34, 197, 94, 0.45)',
  },
  event: {
    label: 'Data Terminal',
    hint: 'Encrypted subnet event with branching risk/reward tactical choices.',
    color: '#2dd4bf',
    bg: 'rgba(45, 212, 191, 0.14)',
    border: 'rgba(45, 212, 191, 0.45)',
  },
  treasure: {
    label: 'Hardware Cache',
    hint: 'Unattended supply cache containing a Relic and Credits.',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.12)',
    border: 'rgba(245, 158, 11, 0.4)',
  },
  boss: {
    label: 'Core Mainframe',
    hint: 'Final Sector Boss. Defeat the Core Mainframe to complete the breach.',
    color: '#e5484d',
    bg: 'rgba(229, 72, 77, 0.2)',
    border: 'rgba(245, 158, 11, 0.7)',
  },
}

function NodeGlyph({ type, className = 'w-5 h-5' }: { type: MapNodeType; className?: string }) {
  switch (type) {
    case 'combat':
      return <Crosshair className={className} />
    case 'elite':
      return <Flame className={className} />
    case 'rest':
      return <Wrench className={className} />
    case 'event':
      return <Terminal className={className} />
    case 'treasure':
      return <Package className={className} />
    case 'boss':
      return <Skull className={className} />
  }
}

const CANVAS_W = 1040
const CANVAS_H = 440
const PAD_X = 76
const PAD_Y = 72

export function ProgressionMap({
  map,
  floor,
  onSelectNode,
}: ProgressionMapProps) {
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null)

  const selectableSet = useMemo(
    () => new Set(getSelectableNodeIds(map)),
    [map],
  )

  const nodeById = useMemo(() => {
    const lookup = new Map<string, MapNode>()
    for (const node of map.nodes) {
      lookup.set(node.id, node)
    }
    return lookup
  }, [map.nodes])

  // Compute crisp, overlap-free left-to-right coordinates (Floor 1 on left -> Boss on right)
  const positions = useMemo(() => {
    const pos = new Map<string, { px: number; py: number }>()
    const rowsMap = new Map<number, MapNode[]>()
    let maxRow = 0

    for (const n of map.nodes) {
      if (n.row > maxRow) maxRow = n.row
      const arr = rowsMap.get(n.row) ?? []
      arr.push(n)
      rowsMap.set(n.row, arr)
    }

    const rowSpan = Math.max(1, maxRow)
    const usableW = CANVAS_W - PAD_X * 2
    const usableH = CANVAS_H - PAD_Y * 2

    for (const [row, rowNodes] of rowsMap.entries()) {
      const sorted = [...rowNodes].sort((a, b) => a.col - b.col || a.x - b.x)
      const px = PAD_X + (row / rowSpan) * usableW
      const count = sorted.length

      sorted.forEach((node, idx) => {
        let py: number
        if (count === 1) {
          py = CANVAS_H / 2
        } else {
          const t = idx / (count - 1)
          py = PAD_Y + t * usableH
        }
        // Subtle deterministic stagger so edges look organic yet crisp
        const jitterY = count > 1 ? (((row * 17 + idx * 31) % 15) - 7) * 1.4 : 0
        pos.set(node.id, { px, py: py + jitterY })
      })
    }

    return pos
  }, [map.nodes])

  const totalRows = useMemo(() => {
    let maxRow = 0
    for (const n of map.nodes) {
      if (n.row > maxRow) maxRow = n.row
    }
    return maxRow + 1
  }, [map.nodes])

  const hoveredNode = hoveredNodeId ? nodeById.get(hoveredNodeId) ?? null : null
  const defaultFocusNode = useMemo(() => {
    for (const id of selectableSet) {
      const n = nodeById.get(id)
      if (n) return n
    }
    return null
  }, [selectableSet, nodeById])

  const inspectedNode = hoveredNode ?? defaultFocusNode

  // Build edge list
  const edges = useMemo(() => {
    const list: Array<{
      key: string
      from: MapNode
      to: MapNode
      x1: number
      y1: number
      x2: number
      y2: number
      status: 'cleared' | 'reachable' | 'locked'
    }> = []

    for (const from of map.nodes) {
      const p1 = positions.get(from.id)
      if (!p1) continue
      for (const targetId of from.connections) {
        const to = nodeById.get(targetId)
        const p2 = positions.get(targetId)
        if (!to || !p2) continue

        let status: 'cleared' | 'reachable' | 'locked' = 'locked'
        if (from.cleared && (to.visited || to.cleared)) {
          status = 'cleared'
        } else if (
          (map.currentNodeId === from.id && selectableSet.has(to.id)) ||
          (map.currentNodeId === null && selectableSet.has(from.id))
        ) {
          status = 'reachable'
        }

        list.push({
          key: `${from.id}->${to.id}`,
          from,
          to,
          x1: p1.px,
          y1: p1.py,
          x2: p2.px,
          y2: p2.py,
          status,
        })
      }
    }

    return list
  }, [map.nodes, map.currentNodeId, nodeById, positions, selectableSet])

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-6 flex flex-col gap-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#f59e0b]">
            NETWORK TOPOLOGY // SECTOR ROUTING
          </div>
          <h2 className="font-display text-2xl font-bold text-[#eef2f6] m-0 mt-1">
            Select Next Breach Node
          </h2>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs text-[#9aa5b4]">
          <span className="px-2.5 py-1 rounded bg-[#161b22] border border-white/10">
            CURRENT DEPTH: <strong className="text-[#eef2f6]">FLOOR {floor}/{totalRows}</strong>
          </span>
          <span className="px-2.5 py-1 rounded bg-[#161b22] border border-white/10">
            AVAILABLE ROUTES:{' '}
            <strong className="text-[#f59e0b]">{selectableSet.size}</strong>
          </span>
        </div>
      </div>

      {/* Main Map Chassis */}
      <div className="chassis-panel rounded-md p-4 overflow-x-auto">
        <div
          className="relative mx-auto select-none"
          style={{ width: CANVAS_W, height: CANVAS_H }}
        >
          {/* Floor Column Headers */}
          {Array.from({ length: totalRows }).map((_, r) => {
            const x = PAD_X + (r / Math.max(1, totalRows - 1)) * (CANVAS_W - PAD_X * 2)
            const isActiveCol =
              map.nodes.some((n) => n.row === r && selectableSet.has(n.id))
            return (
              <div
                key={r}
                className="absolute top-2 -translate-x-1/2 font-mono text-[11px] tracking-wider"
                style={{
                  left: x,
                  color: isActiveCol ? '#f59e0b' : '#647182',
                }}
              >
                {r === totalRows - 1 ? 'BOSS' : `F${r + 1}`}
              </div>
            )
          })}

          {/* SVG Path Connectors */}
          <svg
            width={CANVAS_W}
            height={CANVAS_H}
            viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
            className="absolute inset-0 pointer-events-none"
          >
            {edges.map((edge) => {
              const dx = (edge.x2 - edge.x1) * 0.48
              const d = `M ${edge.x1} ${edge.y1} C ${edge.x1 + dx} ${edge.y1}, ${edge.x2 - dx} ${edge.y2}, ${edge.x2} ${edge.y2}`

              if (edge.status === 'cleared') {
                return (
                  <path
                    key={edge.key}
                    d={d}
                    fill="none"
                    stroke="#2dd4bf"
                    strokeWidth="2.6"
                    strokeOpacity="0.85"
                  />
                )
              }
              if (edge.status === 'reachable') {
                return (
                  <path
                    key={edge.key}
                    d={d}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="2.4"
                    strokeDasharray="6 4"
                    strokeOpacity="0.92"
                  />
                )
              }
              return (
                <path
                  key={edge.key}
                  d={d}
                  fill="none"
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth="1.5"
                />
              )
            })}
          </svg>

          {/* Interactive Node Medallions */}
          {map.nodes.map((node) => {
            const p = positions.get(node.id)
            if (!p) return null
            const meta = NODE_META[node.type]
            const isSelectable = selectableSet.has(node.id)
            const isCurrent = map.currentNodeId === node.id
            const isBoss = node.type === 'boss'
            const size = isBoss ? 64 : 50

            return (
              <div
                key={node.id}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: p.px, top: p.py }}
              >
                {/* Selectable pulse indicator ring */}
                {isSelectable && (
                  <span
                    className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-[#f59e0b] animate-node-pulse"
                    aria-hidden="true"
                  />
                )}

                <button
                  id={`map-node-${node.id}`}
                  data-testid={`map-node-${node.id}`}
                  type="button"
                  disabled={!isSelectable}
                  onClick={() => isSelectable && onSelectNode(node.id)}
                  onMouseEnter={() => setHoveredNodeId(node.id)}
                  onMouseLeave={() => setHoveredNodeId(null)}
                  onFocus={() => setHoveredNodeId(node.id)}
                  onBlur={() => setHoveredNodeId(null)}
                  aria-label={`Floor ${node.row + 1} ${meta.label}${isSelectable ? ' (Selectable)' : ''}`}
                  style={{
                    width: size,
                    height: size,
                    backgroundColor: node.cleared
                      ? '#152227'
                      : isSelectable
                        ? meta.bg
                        : '#12161e',
                    borderColor: isCurrent
                      ? '#2dd4bf'
                      : isSelectable
                        ? '#f59e0b'
                        : node.cleared
                          ? 'rgba(45, 212, 191, 0.55)'
                          : 'rgba(255, 255, 255, 0.12)',
                    color: node.cleared
                      ? '#2dd4bf'
                      : isSelectable
                        ? meta.color
                        : '#647182',
                  }}
                  className={[
                    'relative rounded-full border-2 flex items-center justify-center transition-transform duration-150',
                    isSelectable
                      ? 'cursor-pointer hover:scale-110 shadow-lg'
                      : 'cursor-default opacity-80',
                  ].join(' ')}
                >
                  {node.cleared ? (
                    <Check className="w-5 h-5 stroke-[2.5]" />
                  ) : (
                    <NodeGlyph
                      type={node.type}
                      className={isBoss ? 'w-7 h-7' : 'w-5 h-5'}
                    />
                  )}
                </button>

                {/* Subtle label beneath Boss or Selectable nodes */}
                {(isSelectable || isBoss || isCurrent) && (
                  <div
                    className="pointer-events-none absolute top-full left-1/2 -translate-x-1/2 mt-1.5 whitespace-nowrap font-mono text-[10px] tracking-wide px-1.5 py-0.5 rounded bg-[#0e1116]/90 border border-white/10"
                    style={{
                      color: isCurrent
                        ? '#2dd4bf'
                        : isSelectable
                          ? '#eef2f6'
                          : '#9aa5b4',
                    }}
                  >
                    {isCurrent ? 'CURRENT' : node.label}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Bottom Info Bar: Node Legend + Inspected Node Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Legend */}
        <div className="lg:col-span-7 chassis-panel rounded-md p-3.5 flex flex-wrap items-center gap-x-5 gap-y-2">
          {(Object.entries(NODE_META) as [MapNodeType, NodeStyleMeta][]).map(
            ([type, meta]) => (
              <div key={type} className="flex items-center gap-2 text-xs text-[#9aa5b4]">
                <span
                  className="w-6 h-6 rounded-full flex items-center justify-center border"
                  style={{
                    color: meta.color,
                    backgroundColor: meta.bg,
                    borderColor: meta.border,
                  }}
                >
                  <NodeGlyph type={type} className="w-3.5 h-3.5" />
                </span>
                <span>{meta.label}</span>
              </div>
            ),
          )}
        </div>

        {/* Hovered / Next Node Tactical Details */}
        <div className="lg:col-span-5 chassis-panel rounded-md p-3.5 flex items-center gap-3">
          {inspectedNode ? (
            <>
              <div
                className="w-10 h-10 rounded-full border flex items-center justify-center shrink-0"
                style={{
                  color: NODE_META[inspectedNode.type].color,
                  backgroundColor: NODE_META[inspectedNode.type].bg,
                  borderColor: NODE_META[inspectedNode.type].border,
                }}
              >
                <NodeGlyph type={inspectedNode.type} className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display font-semibold text-sm text-[#eef2f6]">
                    {inspectedNode.label}
                  </span>
                  <span className="font-mono text-[10px] text-[#647182]">
                    FLOOR {inspectedNode.row + 1}
                  </span>
                  {selectableSet.has(inspectedNode.id) && (
                    <span className="font-mono text-[10px] text-[#f59e0b]">
                      · CLICK TO ENTER
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#9aa5b4] m-0 mt-0.5 leading-snug">
                  {NODE_META[inspectedNode.type].hint}
                </p>
              </div>
            </>
          ) : (
            <span className="text-xs text-[#647182] font-mono">
              Hover any node to inspect tactical data.
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
