import { Award, Coins, SkipForward } from 'lucide-react'
import type { CardDefinition, RelicDefinition } from '../engine/types'
import { RelicIcon } from './Artwork'
import { CardView } from './CardView'

interface CardDraftModalProps {
  rewardCards: CardDefinition[]
  rewardGold: number
  rewardRelic: RelicDefinition | null
  onPickCard: (cardId: string | null) => void
}

export function CardDraftModal({
  rewardCards,
  rewardGold,
  rewardRelic,
  onPickCard,
}: CardDraftModalProps) {
  return (
    <div className="min-h-[calc(100vh-56px)] w-full flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-4xl chassis-panel rounded-md p-6 sm:p-8 flex flex-col gap-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-4">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#22c55e]">
              HOSTILE NEUTRALIZED // SALVAGE PROTOCOL
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#eef2f6] m-0 mt-1">
              Encounter Cleared
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-[#11161d] border border-[#f59e0b]/35 font-mono text-sm text-[#eef2f6]">
              <Coins className="w-4 h-4 text-[#f59e0b]" />
              <span>+{rewardGold} Credits</span>
            </div>
          </div>
        </div>

        {/* Elite Relic Drop Banner */}
        {rewardRelic && (
          <div className="rounded-md bg-[#121821] border border-[#f59e0b]/40 p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded bg-[#f59e0b]/15 border border-[#f59e0b]/50 flex items-center justify-center text-[#f59e0b] shrink-0">
              <RelicIcon iconKey={rewardRelic.iconKey} className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Award className="w-3.5 h-3.5 text-[#f59e0b]" />
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#f59e0b]">
                  RELIC ACQUIRED · {rewardRelic.rarity}
                </span>
              </div>
              <div className="font-display font-semibold text-base text-[#eef2f6]">
                {rewardRelic.name}
              </div>
              <p className="text-xs text-[#9aa5b4] m-0 mt-0.5">
                {rewardRelic.description}
              </p>
            </div>
          </div>
        )}

        {/* Card Draft Choices */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-wider text-[#9aa5b4]">
              Select 1 Module to Install into Deck
            </span>
            <span className="font-mono text-[11px] text-[#647182]">
              CLICK A CARD TO DRAFT
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 py-3">
            {rewardCards.map((card) => (
              <div
                key={card.id}
                className="transition-transform duration-150 hover:-translate-y-2"
              >
                <CardView
                  id={`draft-card-${card.id}`}
                  testId={`draft-card-${card.id}`}
                  card={card}
                  playable
                  onClick={() => onPickCard(card.id)}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Skip Option */}
        <div className="flex items-center justify-between pt-3 border-t border-white/8">
          <p className="text-xs text-[#647182] m-0">
            Keeping your deck lean improves draw consistency.
          </p>
          <button
            id="skip-draft-btn"
            data-testid="skip-draft-btn"
            type="button"
            onClick={() => onPickCard(null)}
            className="btn-tactile h-10 px-5 rounded bg-[#1e2530] hover:bg-[#27303f] border border-white/14 text-xs font-mono font-semibold text-[#eef2f6] inline-flex items-center gap-2 cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5 text-[#f59e0b]" />
            <span>Skip (+15 Credits)</span>
          </button>
        </div>
      </div>
    </div>
  )
}
