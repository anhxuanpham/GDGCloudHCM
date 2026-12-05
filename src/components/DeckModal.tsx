import { useMemo, useState } from 'react'
import { Layers, X } from 'lucide-react'
import { getCardDef } from '../engine'
import type { CardInstance, CardType, CombatState } from '../engine/types'
import type { PileViewKind } from './BattleArena'
import { CardView } from './CardView'

interface DeckModalProps {
  deck: CardInstance[]
  combat: CombatState | null
  initialPile: PileViewKind
  onClose: () => void
}

type TypeFilter = 'all' | CardType

export function DeckModal({
  deck,
  combat,
  initialPile,
  onClose,
}: DeckModalProps) {
  const [activePile, setActivePile] = useState<PileViewKind>(
    combat ? initialPile : 'deck',
  )
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')

  const pileCards = useMemo(() => {
    if (!combat || activePile === 'deck') return deck
    switch (activePile) {
      case 'draw':
        return combat.drawPile
      case 'discard':
        return combat.discardPile
      case 'exhaust':
        return combat.exhaustPile
    }
  }, [activePile, combat, deck])

  const filtered = useMemo(() => {
    return pileCards
      .map((inst) => ({ inst, def: getCardDef(inst.defId) }))
      .filter(({ def }) => typeFilter === 'all' || def.type === typeFilter)
      .sort((a, b) => a.def.cost - b.def.cost || a.def.name.localeCompare(b.def.name))
  }, [pileCards, typeFilter])

  const pileTabs: Array<{ id: PileViewKind; label: string; count: number }> = [
    { id: 'deck', label: 'Master Deck', count: deck.length },
    ...(combat
      ? [
          { id: 'draw' as const, label: 'Draw Pile', count: combat.drawPile.length },
          {
            id: 'discard' as const,
            label: 'Discard Pile',
            count: combat.discardPile.length,
          },
          {
            id: 'exhaust' as const,
            label: 'Exhaust Pile',
            count: combat.exhaustPile.length,
          },
        ]
      : []),
  ]

  const filterTabs: Array<{ id: TypeFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'attack', label: 'Attack' },
    { id: 'skill', label: 'Skill' },
    { id: 'power', label: 'Power' },
    { id: 'status', label: 'Status' },
  ]

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Deck Inspector"
    >
      <div
        className="w-full max-w-5xl max-h-[86vh] chassis-elevated rounded-md flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-[#2dd4bf]" />
            <h2 className="font-display text-lg font-bold text-[#eef2f6] m-0">
              Deck Inspector
            </h2>
            <span className="font-mono text-xs text-[#647182]">
              ({filtered.length} shown)
            </span>
          </div>

          <button
            id="close-deck-modal-btn"
            type="button"
            onClick={onClose}
            className="btn-tactile w-8 h-8 rounded bg-[#161b22] hover:bg-[#252e3c] border border-white/10 flex items-center justify-center text-[#9aa5b4] hover:text-[#eef2f6] cursor-pointer"
            aria-label="Close deck inspector"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pile Tabs & Type Filter Bar */}
        <div className="px-6 py-3 bg-[#131820] border-b border-white/8 flex flex-wrap items-center justify-between gap-3">
          {/* Pile Selector */}
          <div className="flex flex-wrap items-center gap-1.5">
            {pileTabs.map((tab) => {
              const active = activePile === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActivePile(tab.id)}
                  className={`btn-tactile px-3 py-1.5 rounded font-mono text-xs cursor-pointer border ${
                    active
                      ? 'bg-[#2dd4bf]/15 border-[#2dd4bf]/55 text-[#eef2f6]'
                      : 'bg-[#181e27] border-white/8 text-[#9aa5b4] hover:text-[#eef2f6]'
                  }`}
                >
                  {tab.label}{' '}
                  <span className="text-[11px] opacity-80">({tab.count})</span>
                </button>
              )
            })}
          </div>

          {/* Type Filters */}
          <div className="flex items-center gap-1">
            {filterTabs.map((ft) => {
              const active = typeFilter === ft.id
              return (
                <button
                  key={ft.id}
                  type="button"
                  onClick={() => setTypeFilter(ft.id)}
                  className={`btn-tactile px-2.5 py-1 rounded font-mono text-[11px] uppercase tracking-wider cursor-pointer border ${
                    active
                      ? 'bg-[#f59e0b]/15 border-[#f59e0b]/55 text-[#f59e0b]'
                      : 'bg-transparent border-white/8 text-[#647182] hover:text-[#eef2f6]'
                  }`}
                >
                  {ft.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Card Grid */}
        <div className="p-6 overflow-y-auto flex-1">
          {filtered.length === 0 ? (
            <div className="py-16 text-center font-mono text-sm text-[#647182]">
              No cards match this pile &amp; filter.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 justify-items-center">
              {filtered.map(({ inst, def }) => (
                <CardView key={inst.uid} card={def} compact playable />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
