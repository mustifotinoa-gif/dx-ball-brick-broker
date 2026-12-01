import { RarityId } from '../game/types';
import { RARITY_CONFIG } from '../game/market';

interface PowerEmblemProps {
  powerId: string;
  rarity: RarityId;
  className?: string;
}

export function PowerEmblem({ powerId, rarity, className = 'w-11 h-11' }: PowerEmblemProps) {
  const cfg = RARITY_CONFIG[rarity];
  const accent = cfg.color;

  const renderGlyph = () => {
    switch (powerId) {
      case 'basic_wide_1':
      case 'rare_wide_2':
        return (
          <g stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <rect x="8" y="21" width="32" height="6" rx="3" fill={accent} fillOpacity="0.22" />
            <path d="M13 15l-4 3 4 3M35 15l4 3-4 3" />
            {powerId === 'rare_wide_2' && <path d="M21 24h6" stroke="#ffffff" strokeWidth="2.2" />}
          </g>
        );
      case 'basic_magnet_slow':
        return (
          <g stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M16 11h16M16 37h16" />
            <path d="M18 11c0 7 6 10 6 13s-6 6-6 13h12c0-7-6-10-6-13s6-6 6-13H18z" fill={accent} fillOpacity="0.18" />
          </g>
        );
      case 'basic_lucky_drop':
        return (
          <g stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <rect x="11" y="13" width="26" height="12" rx="2.5" fill={accent} fillOpacity="0.2" />
            <path d="M24 28v9M20 33l4 4 4-4" />
            <circle cx="24" cy="19" r="2.2" fill="#ffffff" stroke="none" />
          </g>
        );
      case 'basic_big_ball':
      case 'epic_giant_ball':
        return (
          <g stroke={accent} strokeWidth="2" fill="none">
            <circle cx="24" cy="24" r={powerId === 'epic_giant_ball' ? '12' : '9.5'} fill={accent} fillOpacity="0.25" />
            <circle cx="20.5" cy="20" r="2.8" fill="#ffffff" stroke="none" />
            {powerId === 'epic_giant_ball' && (
              <path d="M24 9v4M24 35v4M9 24h4M35 24h4" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
            )}
          </g>
        );
      case 'basic_coin_spark':
      case 'rare_gold_touch':
      case 'epic_gold_rain':
      case 'legendary_treasury':
        return (
          <g stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <circle cx="24" cy="24" r="11" fill={accent} fillOpacity="0.22" />
            <circle cx="24" cy="24" r="7" strokeOpacity="0.65" />
            {powerId === 'legendary_treasury' ? (
              <path d="M17 17l3-6 4 4 4-4 3 6" fill={accent} fillOpacity="0.35" />
            ) : (
              <path d="M24 19v10M21 21.5h6M21 26.5h6" stroke="#ffffff" strokeWidth="1.8" />
            )}
          </g>
        );
      case 'basic_fast_laser':
      case 'epic_laser_start':
      case 'epic_auto_turret':
      case 'legendary_storm_barrage':
        return (
          <g stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M16 35V14M32 35V14" />
            <path d="M16 10v2M32 10v2" stroke="#ffffff" strokeWidth="2.5" />
            <rect x="11" y="33" width="26" height="5" rx="2" fill={accent} fillOpacity="0.28" />
            {(powerId === 'epic_laser_start' || powerId === 'epic_auto_turret' || powerId === 'legendary_storm_barrage') && (
              <path d="M24 29V10" stroke="#ffffff" strokeWidth="2" />
            )}
            {(powerId === 'epic_auto_turret' || powerId === 'legendary_storm_barrage') && (
              <circle cx="24" cy="23" r="4" fill={accent} fillOpacity="0.3" />
            )}
          </g>
        );
      case 'rare_magnet_pull':
        return (
          <g stroke={accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M15 14v11a9 9 0 0018 0V14" />
            <path d="M13 14h4M31 14h4" stroke="#ffffff" strokeWidth="2.4" />
            <path d="M21 12l3 3 3-3" stroke="#ffffff" strokeWidth="1.6" />
          </g>
        );
      case 'rare_fire_spark':
      case 'legendary_phoenix':
        return (
          <g stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path
              d="M24 9c3.5 5 9 8.5 9 15.5a9 9 0 01-18 0c0-4 2.2-7.2 4.5-9.5.2 2.5 1.5 4 3 4.5-1-4 0-7.5 1.5-10.5z"
              fill={accent}
              fillOpacity="0.28"
            />
            <circle cx="24" cy="27" r="3.2" fill="#ffffff" stroke="none" />
          </g>
        );
      case 'rare_double_start':
      case 'legendary_trinity':
        return (
          <g stroke={accent} strokeWidth="2" fill="none">
            <circle cx="17" cy="28" r="5.5" fill={accent} fillOpacity="0.25" />
            <circle cx="31" cy="28" r="5.5" fill={accent} fillOpacity="0.25" />
            {powerId === 'legendary_trinity' && (
              <circle cx="24" cy="16" r="5.5" fill="#ffffff" fillOpacity="0.3" stroke="#ffffff" />
            )}
          </g>
        );
      case 'rare_armor_pierce':
      case 'legendary_steel_crusher':
        return (
          <g stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M11 16h26v16H11z" fill={accent} fillOpacity="0.2" />
            <path d="M26 10l-6 12h7l-6 16" stroke="#ffffff" strokeWidth="2.4" />
            {powerId === 'legendary_steel_crusher' && (
              <>
                <circle cx="15" cy="20" r="1.4" fill="#ffffff" stroke="none" />
                <circle cx="33" cy="28" r="1.4" fill="#ffffff" stroke="none" />
              </>
            )}
          </g>
        );
      case 'epic_shockwave':
        return (
          <g stroke={accent} strokeWidth="2" fill="none">
            <circle cx="24" cy="24" r="4" fill="#ffffff" stroke="none" />
            <circle cx="24" cy="24" r="9" />
            <circle cx="24" cy="24" r="14" strokeDasharray="4 3" strokeOpacity="0.75" />
          </g>
        );
      case 'epic_extra_life':
      case 'legendary_titan_paddle':
        return (
          <g stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path
              d="M24 10l12 5v9c0 7.5-5.2 12.5-12 15-6.8-2.5-12-7.5-12-15v-9l12-5z"
              fill={accent}
              fillOpacity="0.24"
            />
            {powerId === 'legendary_titan_paddle' ? (
              <rect x="16" y="21.5" width="16" height="5" rx="2.5" fill="#ffffff" stroke="none" />
            ) : (
              <path d="M24 19v10M19 24h10" stroke="#ffffff" strokeWidth="2.2" />
            )}
          </g>
        );
      case 'mythic_midas':
        return (
          <g stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <rect x="13" y="11" width="22" height="10" rx="2" fill={accent} fillOpacity="0.32" />
            <path d="M24 21v17" strokeWidth="3.2" />
            <path d="M18 16h12" stroke="#ffffff" strokeWidth="1.8" />
            <path d="M10 13l3 3-3 3M38 13l-3 3 3 3" stroke="#fde047" />
          </g>
        );
      case 'mythic_cataclysm':
        return (
          <g stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <polygon
              points="24,8 29,18 40,19 31,26 34,37 24,31 14,37 17,26 8,19 19,18"
              fill={accent}
              fillOpacity="0.3"
            />
            <circle cx="24" cy="23" r="4.5" fill="#ffffff" stroke="none" />
          </g>
        );
      case 'mythic_kronos':
        return (
          <g stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <circle cx="24" cy="24" r="12" fill={accent} fillOpacity="0.26" />
            <ellipse cx="24" cy="24" rx="16" ry="5.5" transform="rotate(-24 24 24)" stroke="#fde047" strokeWidth="1.7" />
            <circle cx="24" cy="24" r="4" fill="#ffffff" stroke="none" />
          </g>
        );
      case 'mythic_valkyrie':
        return (
          <g stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M24 35V12" stroke="#ffffff" strokeWidth="2.4" />
            <path d="M24 20c-5-6-11-7-14-5 2 5 6 9 14 11" fill={accent} fillOpacity="0.3" />
            <path d="M24 20c5-6 11-7 14-5-2 5-6 9-14 11" fill={accent} fillOpacity="0.3" />
            <polygon points="24,8 27,13 21,13" fill="#fde047" stroke="none" />
          </g>
        );
      case 'godly_ten_lives':
        return (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M24 9l13 5.5v9.5c0 8-5.6 13.4-13 16-7.4-2.6-13-8-13-16v-9.5L24 9z"
              fill={accent}
              fillOpacity="0.28"
              stroke="#fde047"
              strokeWidth="2"
            />
            <text
              x="24"
              y="28"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="13"
              fontWeight="800"
              fontFamily="JetBrains Mono, monospace"
            >
              10
            </text>
            <circle cx="24" cy="13.5" r="2" fill="#fde047" />
          </g>
        );
      case 'godly_yellow_laser':
        return (
          <g strokeLinecap="round" strokeLinejoin="round">
            {/* Straight blazing yellow beam shooting straight up */}
            <rect x="21" y="7" width="6" height="26" rx="2" fill="#facc15" fillOpacity="0.45" />
            <line x1="24" y1="7" x2="24" y2="33" stroke="#fef08a" strokeWidth="3.2" />
            <line x1="24" y1="8" x2="24" y2="33" stroke="#ffffff" strokeWidth="1.4" />
            {/* Impact flare at top */}
            <path d="M18 11l6-4 6 4" stroke="#fde047" strokeWidth="1.8" fill="none" />
            {/* Golden paddle cannon base */}
            <rect
              x="10"
              y="33"
              width="28"
              height="6"
              rx="3"
              fill="#facc15"
              fillOpacity="0.35"
              stroke="#fde047"
              strokeWidth="1.8"
            />
          </g>
        );
      case 'godly_safety_wall':
        return (
          <g strokeLinecap="round" strokeLinejoin="round" fill="none">
            {/* Bouncing ball arc */}
            <circle cx="24" cy="18" r="4.5" fill="#ffffff" stroke="#fde047" strokeWidth="1.6" />
            <path d="M16 14l8 12 8-12" stroke="#22d3ee" strokeWidth="1.6" strokeDasharray="2.5 2.5" />
            {/* Solid bottom protective energy wall */}
            <rect
              x="8"
              y="31"
              width="32"
              height="7"
              rx="3"
              fill="#22d3ee"
              fillOpacity="0.38"
              stroke="#fde047"
              strokeWidth="2"
            />
            <line x1="12" y1="34.5" x2="36" y2="34.5" stroke="#ffffff" strokeWidth="1.8" />
          </g>
        );
      default:
        return <circle cx="24" cy="24" r="9" stroke={accent} strokeWidth="2" fill="none" />;
    }
  };

  return (
    <svg viewBox="0 0 48 48" className={`shrink-0 ${className}`} aria-hidden="true">
      <defs>
        <radialGradient id={`emblem-bg-${rarity}`} cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor={accent} stopOpacity={rarity === 'godly' ? '0.42' : '0.26'} />
          <stop offset="100%" stopColor="#090b0f" stopOpacity="0.88" />
        </radialGradient>
      </defs>
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="10"
        fill={`url(#emblem-bg-${rarity})`}
        stroke={rarity === 'godly' ? '#fde047' : cfg.borderColor}
        strokeWidth={rarity === 'godly' ? '2' : '1.5'}
      />
      {renderGlyph()}
    </svg>
  );
}
