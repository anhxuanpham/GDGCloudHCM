import { Flame, Shield, Droplets, AlertTriangle, TrendingDown, Crosshair } from 'lucide-react'
import type { StatusId, StatusMap } from '../engine/types'
import { STATUS_META } from './themeMeta'

export function StatusIcon({ id, className = 'w-3.5 h-3.5' }: { id: StatusId; className?: string }) {
  switch (id) {
    case 'overclock':
      return <Flame className={className} />
    case 'memory_leak':
      return <Droplets className={className} />
    case 'firewall':
      return <Shield className={className} />
    case 'vulnerable':
      return <AlertTriangle className={className} />
    case 'weak':
      return <TrendingDown className={className} />
    case 'thorns':
      return <Crosshair className={className} />
  }
}

export function StatusStrip({
  statuses,
  align = 'left',
}: {
  statuses: StatusMap
  align?: 'left' | 'center'
}) {
  const entries = (Object.entries(statuses) as [StatusId, number | undefined][]).filter(
    ([, val]) => typeof val === 'number' && val > 0,
  ) as [StatusId, number][]

  if (entries.length === 0) {
    return <div className="h-6" />
  }

  return (
    <div
      className={`flex flex-wrap gap-1.5 min-h-[24px] ${
        align === 'center' ? 'justify-center' : 'justify-start'
      }`}
    >
      {entries.map(([statusId, stacks]) => {
        const meta = STATUS_META[statusId]
        const isOverheat = statusId === 'overclock' && stacks >= 4
        return (
          <div
            key={statusId}
            className={`group relative inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-mono font-medium select-none cursor-help ${
              isOverheat ? 'animate-overheat-pulse' : ''
            }`}
            style={{
              color: meta.color,
              backgroundColor: meta.bg,
              border: `1px solid ${meta.border}`,
            }}
          >
            <StatusIcon id={statusId} className="w-3 h-3 shrink-0" />
            <span>{meta.short}</span>
            <span className="font-semibold text-[#eef2f6]">{stacks}</span>

            {/* Rich hover popover */}
            <div
              role="tooltip"
              className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-56 p-2.5 rounded bg-[#141922] border border-white/15 shadow-2xl text-left font-sans"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-display font-semibold text-xs" style={{ color: meta.color }}>
                  {meta.name}
                </span>
                <span className="font-mono text-[11px] text-[#9aa5b4]">×{stacks}</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#cfd6e0] m-0">
                {meta.describe(stacks)}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
