import type { CardType, EnemyTier } from '../engine/types'
import { getCardAccentColor } from './themeMeta'

/**
 * Deterministic string hash so any artKey or iconKey produces a crisp,
 * repeatable geometric hardware motif if not matched by a named emblem.
 */
function hashKey(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/**
 * Bespoke geometric SVG emblem for each card artKey.
 */
export function CardArt({
  artKey,
  type,
  className = 'w-full h-full',
}: {
  artKey: string
  type: CardType
  className?: string
}) {
  const accent = getCardAccentColor(type)
  const key = artKey.toLowerCase()
  const seed = hashKey(key)

  const renderGlyph = () => {
    // Blades / Strikes / Slashes / Execution
    if (
      key.includes('strike') ||
      key.includes('slash') ||
      key.includes('blade') ||
      key.includes('cut') ||
      key.includes('exec') ||
      key.includes('cleave')
    ) {
      return (
        <g>
          <polygon
            points="22,62 66,18 76,22 36,62"
            fill={accent}
            fillOpacity="0.22"
            stroke={accent}
            strokeWidth="2"
          />
          <line x1="20" y1="64" x2="78" y2="16" stroke="#eef2f6" strokeWidth="2.2" />
          <line x1="34" y1="66" x2="74" y2="34" stroke={accent} strokeWidth="1.5" strokeDasharray="4 3" />
          <circle cx="24" cy="60" r="3.5" fill={accent} />
        </g>
      )
    }

    // Multi-hit / Burst / Barrage / Volley / Rapid / Flurry
    if (
      key.includes('burst') ||
      key.includes('barrage') ||
      key.includes('volley') ||
      key.includes('rapid') ||
      key.includes('flurry') ||
      key.includes('scatter') ||
      key.includes('multi') ||
      key.includes('shrapnel') ||
      key.includes('packet')
    ) {
      return (
        <g>
          <polygon points="18,26 42,26 36,34 18,34" fill={accent} fillOpacity="0.3" stroke={accent} strokeWidth="1.6" />
          <polygon points="34,40 74,40 66,48 34,48" fill={accent} fillOpacity="0.45" stroke={accent} strokeWidth="1.8" />
          <polygon points="24,54 58,54 52,62 24,62" fill={accent} fillOpacity="0.3" stroke={accent} strokeWidth="1.6" />
          <circle cx="78" cy="44" r="3" fill="#eef2f6" />
          <circle cx="64" cy="58" r="2.2" fill={accent} />
          <circle cx="48" cy="30" r="2.2" fill={accent} />
        </g>
      )
    }

    // Firewall / Shield / Bastion / Block / Guard / Defend / Armor
    if (
      key.includes('shield') ||
      key.includes('firewall') ||
      key.includes('defend') ||
      key.includes('guard') ||
      key.includes('aegis') ||
      key.includes('wall') ||
      key.includes('bastion') ||
      key.includes('plate') ||
      key.includes('armor') ||
      key.includes('shell') ||
      key.includes('fortress')
    ) {
      return (
        <g>
          <polygon
            points="48,14 74,24 70,54 48,68 26,54 22,24"
            fill={accent}
            fillOpacity="0.16"
            stroke={accent}
            strokeWidth="2"
          />
          <polygon
            points="48,23 65,30 62,50 48,59 34,50 31,30"
            fill="none"
            stroke="#eef2f6"
            strokeOpacity="0.55"
            strokeWidth="1.4"
          />
          <line x1="48" y1="23" x2="48" y2="59" stroke={accent} strokeWidth="1.5" />
          <line x1="33" y1="40" x2="63" y2="40" stroke={accent} strokeWidth="1.5" />
        </g>
      )
    }

    // Overclock / Surge / Thermal / Voltage / Clock / Core / Reactor / Amp
    if (
      key.includes('overclock') ||
      key.includes('surge') ||
      key.includes('volt') ||
      key.includes('thermal') ||
      key.includes('heat') ||
      key.includes('clock') ||
      key.includes('core') ||
      key.includes('reactor') ||
      key.includes('turbo') ||
      key.includes('amp') ||
      key.includes('spark') ||
      key.includes('boost')
    ) {
      return (
        <g>
          <circle cx="48" cy="41" r="22" fill={accent} fillOpacity="0.1" stroke={accent} strokeWidth="1.6" strokeDasharray="6 4" />
          <polygon
            points="52,16 34,43 47,43 43,66 63,38 50,38"
            fill={accent}
            fillOpacity="0.35"
            stroke="#eef2f6"
            strokeWidth="1.8"
          />
        </g>
      )
    }

    // Memory Leak / Virus / Corrupt / Venom / Acid / Malware / Drain / Bug / Glitch
    if (
      key.includes('leak') ||
      key.includes('virus') ||
      key.includes('corrupt') ||
      key.includes('malware') ||
      key.includes('poison') ||
      key.includes('acid') ||
      key.includes('worm') ||
      key.includes('inject') ||
      key.includes('glitch') ||
      key.includes('bug') ||
      key.includes('drain') ||
      key.includes('melt')
    ) {
      return (
        <g>
          <path
            d="M48 16 L66 42 A18 18 0 1 1 30 42 Z"
            fill={accent}
            fillOpacity="0.2"
            stroke={accent}
            strokeWidth="2"
          />
          <line x1="36" y1="46" x2="60" y2="46" stroke="#eef2f6" strokeWidth="1.5" />
          <line x1="40" y1="53" x2="56" y2="53" stroke={accent} strokeWidth="1.5" />
          <circle cx="44" cy="38" r="2.2" fill="#eef2f6" />
          <circle cx="53" cy="34" r="1.8" fill={accent} />
        </g>
      )
    }

    // Draw / Scan / Cycle / Cache / Fetch / Compile / Sync / Data / Query / Protocol
    if (
      key.includes('draw') ||
      key.includes('scan') ||
      key.includes('cycle') ||
      key.includes('cache') ||
      key.includes('fetch') ||
      key.includes('sync') ||
      key.includes('compile') ||
      key.includes('data') ||
      key.includes('query') ||
      key.includes('loop') ||
      key.includes('recycle') ||
      key.includes('purge') ||
      key.includes('vent') ||
      key.includes('cool')
    ) {
      return (
        <g>
          <rect x="24" y="22" width="48" height="38" rx="3" fill={accent} fillOpacity="0.12" stroke={accent} strokeWidth="1.8" />
          <line x1="32" y1="33" x2="64" y2="33" stroke="#eef2f6" strokeWidth="2" />
          <line x1="32" y1="41" x2="56" y2="41" stroke={accent} strokeWidth="1.8" />
          <line x1="32" y1="49" x2="48" y2="49" stroke="#9aa5b4" strokeWidth="1.6" />
          <circle cx="62" cy="49" r="3" fill={accent} />
        </g>
      )
    }

    // Thorns / Spike / Counter / Reflect / Beam / Railgun / Cannon / Laser / Pierce
    if (
      key.includes('thorn') ||
      key.includes('spike') ||
      key.includes('counter') ||
      key.includes('reflect') ||
      key.includes('rail') ||
      key.includes('beam') ||
      key.includes('cannon') ||
      key.includes('laser') ||
      key.includes('pierce') ||
      key.includes('lance') ||
      key.includes('bash') ||
      key.includes('ram')
    ) {
      return (
        <g>
          <polygon
            points="48,14 55,34 76,41 55,48 48,68 41,48 20,41 41,34"
            fill={accent}
            fillOpacity="0.22"
            stroke={accent}
            strokeWidth="1.8"
          />
          <circle cx="48" cy="41" r="6" fill="#0e1116" stroke="#eef2f6" strokeWidth="1.8" />
        </g>
      )
    }

    // Deterministic procedural hardware chip/circuit glyph fallback
    const variant = seed % 4
    if (variant === 0) {
      return (
        <g>
          <polygon
            points="48,16 72,29 72,53 48,66 24,53 24,29"
            fill={accent}
            fillOpacity="0.16"
            stroke={accent}
            strokeWidth="1.8"
          />
          <polygon
            points="48,26 62,34 62,48 48,56 34,48 34,34"
            fill="none"
            stroke="#eef2f6"
            strokeWidth="1.4"
          />
          <circle cx="48" cy="41" r="4" fill={accent} />
        </g>
      )
    }
    if (variant === 1) {
      return (
        <g>
          <rect x="28" y="21" width="40" height="40" rx="2" fill={accent} fillOpacity="0.14" stroke={accent} strokeWidth="1.8" />
          <line x1="18" y1="31" x2="28" y2="31" stroke="#9aa5b4" strokeWidth="1.8" />
          <line x1="18" y1="41" x2="28" y2="41" stroke={accent} strokeWidth="1.8" />
          <line x1="18" y1="51" x2="28" y2="51" stroke="#9aa5b4" strokeWidth="1.8" />
          <line x1="68" y1="31" x2="78" y2="31" stroke="#9aa5b4" strokeWidth="1.8" />
          <line x1="68" y1="41" x2="78" y2="41" stroke={accent} strokeWidth="1.8" />
          <line x1="68" y1="51" x2="78" y2="51" stroke="#9aa5b4" strokeWidth="1.8" />
          <polygon points="48,29 58,41 48,53 38,41" fill={accent} fillOpacity="0.35" stroke="#eef2f6" strokeWidth="1.5" />
        </g>
      )
    }
    if (variant === 2) {
      return (
        <g>
          <circle cx="48" cy="41" r="22" fill="none" stroke={accent} strokeOpacity="0.5" strokeWidth="1.5" />
          <circle cx="48" cy="41" r="13" fill={accent} fillOpacity="0.2" stroke={accent} strokeWidth="1.8" />
          <line x1="48" y1="13" x2="48" y2="25" stroke="#eef2f6" strokeWidth="1.8" />
          <line x1="48" y1="57" x2="48" y2="69" stroke="#eef2f6" strokeWidth="1.8" />
          <line x1="20" y1="41" x2="32" y2="41" stroke="#eef2f6" strokeWidth="1.8" />
          <line x1="64" y1="41" x2="76" y2="41" stroke="#eef2f6" strokeWidth="1.8" />
          <circle cx="48" cy="41" r="3" fill="#eef2f6" />
        </g>
      )
    }
    return (
      <g>
        <path d="M24,56 L38,24 L54,50 L64,30 L74,56" fill="none" stroke={accent} strokeWidth="2.4" strokeLinejoin="miter" />
        <line x1="20" y1="56" x2="76" y2="56" stroke="#9aa5b4" strokeOpacity="0.45" strokeWidth="1.4" />
        <circle cx="38" cy="24" r="3" fill="#eef2f6" />
        <circle cx="64" cy="30" r="3" fill={accent} />
      </g>
    )
  }

  return (
    <svg viewBox="0 0 96 82" className={className} aria-hidden="true">
      {/* Subtle chassis corner brackets */}
      <path d="M6,14 L6,6 L14,6" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
      <path d="M82,6 L90,6 L90,14" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
      <path d="M6,68 L6,76 L14,76" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
      <path d="M82,76 L90,76 L90,68" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
      {renderGlyph()}
    </svg>
  )
}

/**
 * Custom Player Cyber-Rig silhouette SVG for Title Screen & Battle Arena.
 */
export function PlayerRigArt({
  overheating = false,
  shielded = false,
  className = 'w-44 h-44',
}: {
  overheating?: boolean
  shielded?: boolean
  className?: string
}) {
  const coreColor = overheating ? '#f59e0b' : '#2dd4bf'
  return (
    <svg viewBox="0 0 180 180" className={className} aria-hidden="true">
      {/* Subtle shadow base */}
      <ellipse cx="90" cy="162" rx="54" ry="8" fill="#000000" fillOpacity="0.45" />

      {/* Optional Firewall Hex Shield */}
      {shielded && (
        <polygon
          points="90,14 156,48 156,126 90,160 24,126 24,48"
          fill="#2dd4bf"
          fillOpacity="0.06"
          stroke="#2dd4bf"
          strokeOpacity="0.55"
          strokeWidth="1.8"
          strokeDasharray="8 5"
        />
      )}

      {/* Dorsal heatsink fins */}
      <polygon points="56,38 72,22 76,46" fill="#232b37" stroke="#3c485a" strokeWidth="1.5" />
      <polygon points="124,38 108,22 104,46" fill="#232b37" stroke="#3c485a" strokeWidth="1.5" />

      {/* Lower bipedal chassis struts */}
      <polygon points="62,126 76,126 68,156 52,156" fill="#1a212b" stroke="#394657" strokeWidth="1.6" />
      <polygon points="104,126 118,126 128,156 112,156" fill="#1a212b" stroke="#394657" strokeWidth="1.6" />

      {/* Heavy shoulder pauldrons */}
      <polygon points="34,62 60,48 64,92 38,98" fill="#212936" stroke="#475569" strokeWidth="1.6" />
      <polygon points="146,62 120,48 116,92 142,98" fill="#212936" stroke="#475569" strokeWidth="1.6" />

      {/* Left arm deck-cannon */}
      <rect x="24" y="88" width="18" height="38" rx="2" fill="#151b24" stroke="#475569" strokeWidth="1.6" />
      <rect x="28" y="96" width="10" height="4" fill={coreColor} />

      {/* Right arm tactical blade emitter */}
      <polygon points="138,88 154,88 160,130 144,124" fill="#151b24" stroke="#475569" strokeWidth="1.6" />
      <line x1="150" y1="96" x2="155" y2="124" stroke="#e5484d" strokeWidth="2.2" />

      {/* Main armored torso */}
      <polygon
        points="58,48 122,48 130,96 114,128 66,128 50,96"
        fill="#1a212c"
        stroke="#526277"
        strokeWidth="1.8"
      />

      {/* Head / Optical Visor */}
      <polygon points="72,30 108,30 114,50 66,50" fill="#252e3c" stroke="#64748b" strokeWidth="1.6" />
      <rect x="74" y="38" width="32" height="6" rx="1" fill="#0b0e13" />
      <rect x="77" y="39.5" width="26" height="3" rx="0.5" fill={coreColor} />

      {/* Central Reactor Core */}
      <polygon
        points="90,64 108,78 102,102 78,102 72,78"
        fill="#0e1116"
        stroke={coreColor}
        strokeWidth="2"
      />
      <polygon
        points="90,71 100,80 96,95 84,95 80,80"
        fill={coreColor}
        fillOpacity={overheating ? '0.65' : '0.35'}
      />
      <circle cx="90" cy="84" r="4" fill="#eef2f6" />

      {/* Chest status LEDs */}
      <rect x="64" y="57" width="8" height="3" fill={overheating ? '#e5484d' : '#f59e0b'} />
      <rect x="108" y="57" width="8" height="3" fill={overheating ? '#e5484d' : '#2dd4bf'} />
    </svg>
  )
}

/**
 * Bespoke geometric cyber-construct SVG illustrations per Enemy artKey / tier.
 */
export function EnemyArt({
  artKey,
  tier,
  className = 'w-28 h-28',
}: {
  artKey: string
  tier: EnemyTier
  className?: string
}) {
  const key = artKey.toLowerCase()
  const seed = hashKey(key)
  const accent =
    tier === 'boss' ? '#f59e0b' : tier === 'elite' ? '#e5484d' : '#94a3b8'
  const eyeColor = tier === 'boss' ? '#e5484d' : tier === 'elite' ? '#f59e0b' : '#e5484d'

  const renderConstruct = () => {
    // Boss / Mainframe / Overlord / Kernel / Sovereign / Core
    if (
      tier === 'boss' ||
      key.includes('boss') ||
      key.includes('mainframe') ||
      key.includes('kernel') ||
      key.includes('overlord') ||
      key.includes('sovereign') ||
      key.includes('warden')
    ) {
      return (
        <g>
          {/* Crown monolith struts */}
          <polygon points="32,34 48,14 58,38" fill="#1f2733" stroke="#f59e0b" strokeWidth="1.6" />
          <polygon points="128,34 112,14 102,38" fill="#1f2733" stroke="#f59e0b" strokeWidth="1.6" />
          <polygon points="80,8 92,30 68,30" fill="#273140" stroke="#e5484d" strokeWidth="1.8" />
          {/* Floating armored wings */}
          <polygon points="12,56 38,44 34,104 16,96" fill="#181f29" stroke="#475569" strokeWidth="1.6" />
          <polygon points="148,56 122,44 126,104 144,96" fill="#181f29" stroke="#475569" strokeWidth="1.6" />
          <line x1="20" y1="68" x2="32" y2="68" stroke="#f59e0b" strokeWidth="2" />
          <line x1="128" y1="68" x2="140" y2="68" stroke="#f59e0b" strokeWidth="2" />
          {/* Central Citadel Chassis */}
          <polygon
            points="44,36 116,36 124,84 104,132 56,132 36,84"
            fill="#151b24"
            stroke="#f59e0b"
            strokeWidth="2"
          />
          {/* Inner Reactor Eye */}
          <polygon points="80,50 104,74 80,98 56,74" fill="#0b0e13" stroke="#e5484d" strokeWidth="2" />
          <polygon points="80,60 94,74 80,88 66,74" fill="#e5484d" fillOpacity="0.45" />
          <circle cx="80" cy="74" r="5" fill="#eef2f6" />
          {/* Lower exhaust teeth */}
          <rect x="60" y="114" width="8" height="10" fill="#f59e0b" />
          <rect x="76" y="114" width="8" height="10" fill="#e5484d" />
          <rect x="92" y="114" width="8" height="10" fill="#f59e0b" />
        </g>
      )
    }

    // Drone / Scout / Probe / Wasp / Sweeper
    if (
      key.includes('drone') ||
      key.includes('scout') ||
      key.includes('probe') ||
      key.includes('wasp') ||
      key.includes('fly') ||
      key.includes('sweeper') ||
      key.includes('crawler')
    ) {
      return (
        <g>
          {/* Rotor pods */}
          <line x1="26" y1="46" x2="54" y2="62" stroke="#64748b" strokeWidth="2.5" />
          <line x1="134" y1="46" x2="106" y2="62" stroke="#64748b" strokeWidth="2.5" />
          <rect x="14" y="40" width="24" height="8" rx="2" fill="#232c3a" stroke={accent} strokeWidth="1.5" />
          <rect x="122" y="40" width="24" height="8" rx="2" fill="#232c3a" stroke={accent} strokeWidth="1.5" />
          {/* Hex pod body */}
          <polygon
            points="80,38 112,58 106,100 80,118 54,100 48,58"
            fill="#19212c"
            stroke="#526277"
            strokeWidth="1.8"
          />
          {/* Targeting optics */}
          <circle cx="80" cy="76" r="16" fill="#0b0e13" stroke={eyeColor} strokeWidth="2" />
          <circle cx="80" cy="76" r="7" fill={eyeColor} fillOpacity="0.5" />
          <circle cx="80" cy="76" r="3" fill="#eef2f6" />
          {/* Underslung blaster */}
          <rect x="74" y="118" width="12" height="16" fill="#252f3d" stroke={accent} strokeWidth="1.4" />
        </g>
      )
    }

    // Turret / Sentinel / Bastion / Wall / Golem / Tank / Firewall
    if (
      key.includes('turret') ||
      key.includes('sentinel') ||
      key.includes('golem') ||
      key.includes('tank') ||
      key.includes('bastion') ||
      key.includes('guard') ||
      key.includes('wall') ||
      key.includes('shield') ||
      key.includes('brute') ||
      key.includes('juggernaut')
    ) {
      return (
        <g>
          {/* Heavy armored base */}
          <polygon points="30,116 130,116 140,138 20,138" fill="#171d27" stroke="#475569" strokeWidth="1.8" />
          {/* Twin cannon barrels */}
          <rect x="18" y="64" width="26" height="12" fill="#222b38" stroke={accent} strokeWidth="1.6" />
          <rect x="116" y="64" width="26" height="12" fill="#222b38" stroke={accent} strokeWidth="1.6" />
          {/* Armored tower */}
          <polygon
            points="44,34 116,34 124,116 36,116"
            fill="#1c2430"
            stroke="#64748b"
            strokeWidth="2"
          />
          {/* Visor slit */}
          <rect x="52" y="54" width="56" height="14" rx="2" fill="#0b0e13" stroke={eyeColor} strokeWidth="1.6" />
          <rect x="58" y="59" width="44" height="4" fill={eyeColor} />
          {/* Reactive shield plates */}
          <line x1="56" y1="86" x2="104" y2="86" stroke="#2dd4bf" strokeWidth="2.2" />
          <line x1="64" y1="98" x2="96" y2="98" stroke="#2dd4bf" strokeOpacity="0.6" strokeWidth="2" />
        </g>
      )
    }

    // Thermal Hydra (3-headed overclocked elite)
    if (key.includes('hydra')) {
      return (
        <g>
          {/* Three thermal necks & heads */}
          <polyline points="62,92 40,56 26,44" fill="none" stroke="#f59e0b" strokeWidth="5" />
          <polyline points="80,86 80,44 80,24" fill="none" stroke="#e5484d" strokeWidth="6" />
          <polyline points="98,92 120,56 134,44" fill="none" stroke="#f59e0b" strokeWidth="5" />
          <polygon points="16,38 36,34 32,52 16,48" fill="#1e2633" stroke="#f59e0b" strokeWidth="1.8" />
          <polygon points="68,18 92,18 88,36 72,36" fill="#1e2633" stroke="#e5484d" strokeWidth="2" />
          <polygon points="144,38 124,34 128,52 144,48" fill="#1e2633" stroke="#f59e0b" strokeWidth="1.8" />
          <circle cx="24" cy="43" r="3" fill="#e5484d" />
          <circle cx="80" cy="27" r="3.5" fill="#f59e0b" />
          <circle cx="136" cy="43" r="3" fill="#e5484d" />
          {/* Armored core torso */}
          <polygon points="46,84 114,84 122,126 38,126" fill="#171e29" stroke="#f59e0b" strokeWidth="2" />
          <rect x="64" y="96" width="32" height="16" rx="2" fill="#0b0e13" stroke="#e5484d" strokeWidth="1.6" />
          <rect x="70" y="101" width="20" height="6" fill="#f59e0b" />
        </g>
      )
    }

    // Clock Spider / Bit Mite / Worm Architect / Virus / Daemon
    if (
      key.includes('spider') ||
      key.includes('mite') ||
      key.includes('architect') ||
      key.includes('virus') ||
      key.includes('daemon') ||
      key.includes('worm')
    ) {
      const bioColor = key.includes('spider') ? '#f59e0b' : '#84cc16'
      return (
        <g>
          {/* Angular segmented cyber-legs */}
          <polyline points="54,74 22,52 16,86" fill="none" stroke={bioColor} strokeWidth="2.4" />
          <polyline points="106,74 138,52 144,86" fill="none" stroke={bioColor} strokeWidth="2.4" />
          <polyline points="56,92 28,108 32,134" fill="none" stroke="#64748b" strokeWidth="2.2" />
          <polyline points="104,92 132,108 128,134" fill="none" stroke="#64748b" strokeWidth="2.2" />
          {/* Diamond spine core */}
          <polygon
            points="80,22 114,68 80,124 46,68"
            fill="#182029"
            stroke={bioColor}
            strokeWidth="1.8"
          />
          <polygon points="80,44 96,68 80,94 64,68" fill="#0b0e13" stroke={eyeColor} strokeWidth="1.6" />
          <circle cx="80" cy="68" r="5" fill={eyeColor} />
        </g>
      )
    }

    // Volt Hound (quadruped arc-stalker)
    if (key.includes('hound')) {
      return (
        <g>
          {/* Angular hunter legs */}
          <polyline points="48,96 34,132 46,132" fill="none" stroke="#64748b" strokeWidth="3" />
          <polyline points="110,96 124,132 112,132" fill="none" stroke="#64748b" strokeWidth="3" />
          {/* Sleek wedge chassis */}
          <polygon points="28,74 66,52 126,64 114,100 44,98" fill="#19212c" stroke="#f59e0b" strokeWidth="1.8" />
          {/* Arc jaw & eye */}
          <polygon points="18,64 46,56 42,78 22,76" fill="#232c3b" stroke="#e5484d" strokeWidth="1.6" />
          <rect x="26" y="63" width="12" height="4" fill="#e5484d" />
          {/* Dorsal plasma coils */}
          <line x1="68" y1="48" x2="78" y2="62" stroke="#f59e0b" strokeWidth="2.5" />
          <line x1="86" y1="50" x2="96" y2="64" stroke="#f59e0b" strokeWidth="2.5" />
        </g>
      )
    }

    // Cipher Wraith (hovering geometric signal ghost)
    if (key.includes('wraith')) {
      return (
        <g>
          <polygon points="80,18 118,58 102,126 80,108 58,126 42,58" fill="#171f2b" stroke="#2dd4bf" strokeWidth="1.8" />
          <polygon points="80,36 102,60 80,86 58,60" fill="#0b0e13" stroke="#e5484d" strokeWidth="1.6" />
          <line x1="66" y1="60" x2="94" y2="60" stroke="#e5484d" strokeWidth="3" />
          <line x1="42" y1="42" x2="22" y2="54" stroke="#2dd4bf" strokeWidth="1.6" strokeDasharray="4 3" />
          <line x1="118" y1="42" x2="138" y2="54" stroke="#2dd4bf" strokeWidth="1.6" strokeDasharray="4 3" />
        </g>
      )
    }

    // Deterministic procedural cyber-construct fallback (3 distinct silhouettes)
    const variant = seed % 3
    if (variant === 0) {
      return (
        <g>
          <polygon points="34,54 80,22 126,54 114,122 46,122" fill="#1a222d" stroke={accent} strokeWidth="1.8" />
          <polygon points="54,58 106,58 98,92 62,92" fill="#0b0e13" stroke={eyeColor} strokeWidth="1.6" />
          <rect x="64" y="70" width="32" height="6" fill={eyeColor} />
          <line x1="34" y1="132" x2="126" y2="132" stroke="#475569" strokeWidth="3" />
        </g>
      )
    }
    if (variant === 1) {
      return (
        <g>
          <circle cx="80" cy="76" r="42" fill="#18202b" stroke={accent} strokeWidth="1.8" />
          <circle cx="80" cy="76" r="26" fill="#0b0e13" stroke="#475569" strokeWidth="1.6" strokeDasharray="6 4" />
          <polygon points="80,54 98,76 80,98 62,76" fill={eyeColor} fillOpacity="0.45" stroke={eyeColor} strokeWidth="1.8" />
          <circle cx="80" cy="76" r="4" fill="#eef2f6" />
          <rect x="20" y="70" width="18" height="12" fill="#252f3d" stroke={accent} strokeWidth="1.4" />
          <rect x="122" y="70" width="18" height="12" fill="#252f3d" stroke={accent} strokeWidth="1.4" />
        </g>
      )
    }
    return (
      <g>
        <polygon points="48,26 112,26 128,74 100,126 60,126 32,74" fill="#19212c" stroke={accent} strokeWidth="1.8" />
        <line x1="48" y1="54" x2="112" y2="54" stroke="#334155" strokeWidth="2" />
        <rect x="58" y="64" width="14" height="10" fill={eyeColor} />
        <rect x="88" y="64" width="14" height="10" fill={eyeColor} />
        <polygon points="68,94 92,94 86,112 74,112" fill="#0b0e13" stroke={accent} strokeWidth="1.5" />
      </g>
    )
  }

  return (
    <svg viewBox="0 0 160 152" className={className} aria-hidden="true">
      <ellipse cx="80" cy="142" rx="46" ry="6" fill="#000000" fillOpacity="0.45" />
      {renderConstruct()}
    </svg>
  )
}

/**
 * Crisp geometric SVG icon for relics.
 */
export function RelicIcon({
  iconKey,
  className = 'w-5 h-5',
}: {
  iconKey: string
  className?: string
}) {
  const key = iconKey.toLowerCase()
  const seed = hashKey(key)

  if (key.includes('clock') || key.includes('volt') || key.includes('heat') || key.includes('core') || key.includes('battery') || key.includes('cell')) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
        <polygon points="13,2 5,13 11,13 10,22 19,10 13,10" fill="currentColor" fillOpacity="0.22" />
      </svg>
    )
  }
  if (key.includes('shield') || key.includes('wall') || key.includes('armor') || key.includes('plate') || key.includes('aegis')) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
        <polygon points="12,2 20,6 19,15 12,22 5,15 4,6" fill="currentColor" fillOpacity="0.2" />
        <line x1="12" y1="6" x2="12" y2="18" />
      </svg>
    )
  }
  if (key.includes('leak') || key.includes('virus') || key.includes('acid') || key.includes('syringe') || key.includes('vial')) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M12 3 L18 13 A6 6 0 1 1 6 13 Z" fill="currentColor" fillOpacity="0.22" />
      </svg>
    )
  }
  if (key.includes('blade') || key.includes('sword') || key.includes('thorn') || key.includes('spike')) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
        <polygon points="4,20 18,4 20,6 8,20" fill="currentColor" fillOpacity="0.24" />
        <line x1="14" y1="14" x2="19" y2="19" />
      </svg>
    )
  }

  const v = seed % 3
  if (v === 0) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" fillOpacity="0.18" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    )
  }
  if (v === 1) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
        <polygon points="12,3 21,12 12,21 3,12" fill="currentColor" fillOpacity="0.2" />
        <circle cx="12" cy="12" r="2.5" fill="currentColor" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
      <polygon points="12,2 20,7 20,17 12,22 4,17 4,7" fill="currentColor" fillOpacity="0.18" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}
