import { Check, Coins, Package } from 'lucide-react'
import type { RelicDefinition } from '../engine/types'
import { RelicIcon } from './Artwork'

interface TreasureScreenProps {
  relic: RelicDefinition | null
  gold: number
  onClaim: () => void
}

export function TreasureScreen({ relic, gold, onClaim }: TreasureScreenProps) {
  return (
    <div className="min-h-[calc(100vh-56px)] w-full flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-xl chassis-panel rounded-md p-6 sm:p-8 flex flex-col gap-6">
        <div className="flex items-center gap-3 border-b border-white/8 pb-4">
          <div className="w-10 h-10 rounded bg-[#f59e0b]/15 border border-[#f59e0b]/45 flex items-center justify-center text-[#f59e0b]">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#f59e0b]">
              UNSECURED VAULT // HARDWARE CACHE
            </div>
            <h2 className="font-display text-2xl font-bold text-[#eef2f6] m-0">
              Supply Cache Decrypted
            </h2>
          </div>
        </div>

        {/* Relic Reveal */}
        {relic ? (
          <div className="chassis-inset rounded-md p-5 flex items-start gap-4 border border-[#f59e0b]/30">
            <div className="w-14 h-14 rounded bg-[#f59e0b]/15 border border-[#f59e0b]/50 flex items-center justify-center text-[#f59e0b] shrink-0">
              <RelicIcon iconKey={relic.iconKey} className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#f59e0b]">
                HARDWARE RELIC · {relic.rarity}
              </div>
              <h3 className="font-display text-lg font-bold text-[#eef2f6] m-0">
                {relic.name}
              </h3>
              <p className="text-sm text-[#9aa5b4] leading-relaxed m-0">
                {relic.description}
              </p>
            </div>
          </div>
        ) : (
          <div className="chassis-inset rounded-md p-5 text-sm text-[#9aa5b4]">
            All catalog hardware relics already installed — converted cache to
            bonus Credits.
          </div>
        )}

        {/* Credits Row */}
        <div className="flex items-center justify-between px-4 py-3 rounded bg-[#12171f] border border-white/8 font-mono text-sm">
          <span className="text-[#9aa5b4]">SALVAGED CREDITS</span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#f59e0b]">
            <Coins className="w-4 h-4" />+{gold}
          </span>
        </div>

        <button
          id="claim-treasure-btn"
          data-testid="claim-treasure-btn"
          type="button"
          onClick={onClaim}
          className="btn-tactile h-12 w-full rounded bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0e1116] font-display font-bold text-sm tracking-[0.08em] uppercase inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Check className="w-4 h-4 stroke-[2.5]" />
          <span>Claim Cache &amp; Return to Map</span>
        </button>
      </div>
    </div>
  )
}
