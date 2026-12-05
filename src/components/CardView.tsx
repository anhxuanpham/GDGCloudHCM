import { getEffectiveBlock, getEffectiveDamage } from '../engine'
import type {
  CardDefinition,
  CardRarity,
  CombatState,
  EnemyInstance,
} from '../engine/types'
import { CardArt } from './Artwork'
import { getCardAccentColor } from './themeMeta'

interface CardViewProps {
  card: CardDefinition
  combat?: CombatState
  targetEnemy?: EnemyInstance
  playable?: boolean
  selected?: boolean
  disabled?: boolean
  compact?: boolean
  shortcutKey?: string
  id?: string
  testId?: string
  onClick?: () => void
  className?: string
}

function getRarityColor(rarity: CardRarity): string {
  switch (rarity) {
    case 'starter':
      return '#647182'
    case 'common':
      return '#9aa5b4'
    case 'uncommon':
      return '#2dd4bf'
    case 'rare':
      return '#f59e0b'
  }
}

interface DynamicNumbers {
  damage?: { base: number; effective: number; hits: number }
  block?: { base: number; effective: number }
}

function computeDynamicNumbers(
  card: CardDefinition,
  combat?: CombatState,
  targetEnemy?: EnemyInstance,
): DynamicNumbers {
  if (!combat) return {}
  const result: DynamicNumbers = {}

  for (const eff of card.effects) {
    if (eff.kind === 'damage' && !result.damage) {
      const effective = getEffectiveDamage(
        combat,
        eff.amount,
        eff.scalingStatus,
        eff.scalingMultiplier,
        targetEnemy,
      )
      result.damage = {
        base: eff.amount,
        effective,
        hits: eff.hits ?? 1,
      }
    } else if (eff.kind === 'block' && !result.block) {
      const effective = getEffectiveBlock(
        combat,
        eff.amount,
        eff.scalingStatus,
        eff.scalingMultiplier,
      )
      result.block = {
        base: eff.amount,
        effective,
      }
    } else if (eff.kind === 'damage_equal_block' && !result.damage) {
      const mult = eff.multiplier ?? 1
      const raw = Math.floor(combat.playerBlock * mult)
      const effective = getEffectiveDamage(combat, raw, undefined, undefined, targetEnemy)
      result.damage = {
        base: raw,
        effective,
        hits: 1,
      }
    }
  }

  return result
}

export function CardView({
  card,
  combat,
  targetEnemy,
  playable = true,
  selected = false,
  disabled = false,
  compact = false,
  shortcutKey,
  id,
  testId,
  onClick,
  className = '',
}: CardViewProps) {
  const accent = getCardAccentColor(card.type)
  const rarityColor = getRarityColor(card.rarity)
  const dynamic = computeDynamicNumbers(card, combat, targetEnemy)

  const cantAfford = combat ? !card.unplayable && card.cost > combat.playerEnergy : false
  const isInteractive = Boolean(onClick) && !disabled && playable && !card.unplayable

  const keywords: string[] = []
  if (card.innate) keywords.push('INNATE')
  if (card.retain) keywords.push('RETAIN')
  if (card.exhaust) keywords.push('EXHAUST')
  if (card.unplayable) keywords.push('UNPLAYABLE')

  const damageModified =
    dynamic.damage && dynamic.damage.effective !== dynamic.damage.base
  const blockModified =
    dynamic.block && dynamic.block.effective !== dynamic.block.base

  return (
    <button
      id={id}
      data-testid={testId}
      type="button"
      onClick={isInteractive ? onClick : undefined}
      disabled={!isInteractive && Boolean(onClick)}
      className={[
        'deck-card relative text-left rounded-md flex flex-col justify-between overflow-hidden select-none',
        compact ? 'w-[152px] h-[214px] p-2.5' : 'w-[172px] h-[244px] p-3',
        isInteractive
          ? 'deck-card-playable cursor-pointer'
          : 'opacity-65 cursor-not-allowed',
        selected ? 'ring-1 ring-[#f59e0b] border-[#f59e0b]/70' : '',
        className,
      ].join(' ')}
    >
      {/* Top semantic hardware LED bar */}
      <div
        className="absolute top-0 left-0 right-0 h-[3px]"
        style={{ backgroundColor: accent }}
      />

      {/* Header: Energy Cost Badge + Card Name */}
      <div className="flex items-start gap-2 pt-0.5">
        <div
          className="shrink-0 w-7 h-7 rounded flex items-center justify-center font-mono text-sm font-semibold border"
          style={{
            backgroundColor: card.unplayable
              ? '#10141b'
              : cantAfford
                ? 'rgba(229, 72, 77, 0.16)'
                : '#0e1116',
            borderColor: cantAfford
              ? 'rgba(229, 72, 77, 0.6)'
              : 'rgba(255, 255, 255, 0.18)',
            color: card.unplayable
              ? '#647182'
              : cantAfford
                ? '#e5484d'
                : '#f59e0b',
          }}
        >
          {card.unplayable ? '—' : card.cost}
        </div>

        <div className="min-w-0 flex-1 pt-0.5">
          <div className="font-display font-semibold text-[13px] leading-tight text-[#eef2f6] truncate">
            {card.name}
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span
              className="font-mono text-[9px] uppercase tracking-wider font-medium"
              style={{ color: accent }}
            >
              {card.type}
            </span>
            <span className="text-[#475569] text-[9px]">·</span>
            <span
              className="font-mono text-[9px] uppercase tracking-wider"
              style={{ color: rarityColor }}
            >
              {card.rarity}
            </span>
          </div>
        </div>
      </div>

      {/* Bespoke Geometric Art Frame */}
      <div
        className={`chassis-inset rounded-sm my-2 flex items-center justify-center overflow-hidden ${
          compact ? 'h-[64px]' : 'h-[78px]'
        }`}
      >
        <CardArt artKey={card.artKey} type={card.type} className="w-full h-full" />
      </div>

      {/* Description & Live Calculated Combat Output */}
      <div className="flex-1 flex flex-col justify-between gap-1.5 min-h-0">
        <p
          className={`${
            compact ? 'text-[11px]' : 'text-[11.5px]'
          } leading-[1.35] text-[#cbd5e1] m-0`}
        >
          {card.description}
        </p>

        {/* Live effective damage/block readout when in combat and modified (or scaling) */}
        {(damageModified || blockModified || (combat && card.effects.some((e) => e.kind === 'damage_equal_block'))) && (
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
            {dynamic.damage && (
              <span
                className="px-1.5 py-0.5 rounded bg-[#0e1116] border"
                style={{
                  borderColor:
                    dynamic.damage.effective >= dynamic.damage.base
                      ? 'rgba(245, 158, 11, 0.45)'
                      : 'rgba(154, 165, 180, 0.35)',
                  color:
                    dynamic.damage.effective > dynamic.damage.base
                      ? '#f59e0b'
                      : dynamic.damage.effective < dynamic.damage.base
                        ? '#9aa5b4'
                        : '#e5484d',
                }}
              >
                DMG {dynamic.damage.effective}
                {dynamic.damage.hits > 1 ? `×${dynamic.damage.hits}` : ''}
              </span>
            )}
            {dynamic.block && blockModified && (
              <span className="px-1.5 py-0.5 rounded bg-[#0e1116] border border-[#2dd4bf]/45 text-[#2dd4bf]">
                BLK {dynamic.block.effective}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Footer Keywords & Keyboard Shortcut */}
      <div className="flex items-center justify-between gap-1 pt-1.5 mt-1 border-t border-white/6 min-h-[20px]">
        <div className="flex flex-wrap items-center gap-1">
          {keywords.map((kw) => (
            <span
              key={kw}
              className="font-mono text-[9px] tracking-wider px-1 py-0.5 rounded-xs bg-white/5 text-[#9aa5b4] border border-white/8"
            >
              {kw}
            </span>
          ))}
        </div>

        {shortcutKey && (
          <span className="font-mono text-[10px] text-[#647182] bg-[#0e1116] border border-white/10 px-1.5 py-0.5 rounded-xs leading-none shrink-0">
            {shortcutKey}
          </span>
        )}
      </div>
    </button>
  )
}
