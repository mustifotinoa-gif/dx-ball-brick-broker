interface CoinIconProps {
  className?: string;
}

export function CoinIcon({ className = 'w-4 h-4' }: CoinIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <radialGradient id="dx-coin-grad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="48%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#92400e" />
        </radialGradient>
      </defs>
      <circle cx="12" cy="12" r="10.5" fill="url(#dx-coin-grad)" stroke="#fde68a" strokeWidth="1.2" />
      <circle cx="12" cy="12" r="7.2" fill="none" stroke="rgba(255,251,235,0.55)" strokeWidth="1" />
      <path
        d="M12 7.5v9M9.7 9.8c0-1 1-1.7 2.3-1.7s2.3.7 2.3 1.7c0 1.2-1.1 1.6-2.3 1.9-1.2.3-2.3.7-2.3 1.9 0 1 1 1.7 2.3 1.7s2.3-.7 2.3-1.7"
        stroke="#451a03"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.72"
      />
    </svg>
  );
}
