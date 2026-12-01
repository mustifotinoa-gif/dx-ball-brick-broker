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
      case 'basic_fast_laser':
      case 'epic_laser_start':
        return (
          <g stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M17 36V14M31 36V14" />
            <path d="M17 10v2M31 10v2" stroke="#ffffff" strokeWidth="2.5" />
            <rect x="12" y="33" width="24" height="5" rx="2" fill={accent} fillOpacity="0.25" />
            {powerId === 'epic_laser_start' && <path d="M24 27V11" stroke="#ffffff" strokeWidth="1.8" />}
          </g>
        );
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
        return (
          <g stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M12 16h24v16H12z" fill={accent} fillOpacity="0.18" />
            <path d="M25 11l-5 11h6l-5 15" stroke="#ffffff" strokeWidth="2.2" />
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
        return (
          <g stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path
              d="M24 10l12 5v9c0 7.5-5.2 12.5-12 15-6.8-2.5-12-7.5-12-15v-9l12-5z"
              fill={accent}
              fillOpacity="0.22"
            />
            <path d="M24 19v10M19 24h10" stroke="#ffffff" strokeWidth="2.2" />
          </g>
        );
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
      default:
        return <circle cx="24" cy="24" r="9" stroke={accent} strokeWidth="2" fill="none" />;
    }
  };

  return (
    <svg viewBox="0 0 48 48" className={`shrink-0 ${className}`} aria-hidden="true">
      <defs>
        <radialGradient id={`emblem-bg-${rarity}`} cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.26" />
          <stop offset="100%" stopColor="#090b0f" stopOpacity="0.85" />
        </radialGradient>
      </defs>
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="10"
        fill={`url(#emblem-bg-${rarity})`}
        stroke={cfg.borderColor}
        strokeWidth="1.5"
      />
      {renderGlyph()}
    </svg>
  );
}
