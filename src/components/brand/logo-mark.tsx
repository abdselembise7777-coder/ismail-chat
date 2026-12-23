const CREST_ANGLES = [-42, -18, 6, 30, 54];

/** The hoopoe reduced to its two giveaways: the crest and the long beak. Mirrored in app/icon.svg. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden focusable="false">
      <g transform="translate(24.5 32)">
        {CREST_ANGLES.map((angle) => (
          <g key={angle} transform={`rotate(${angle})`}>
            <path d="M0 0C-1-9-3.800-15-3.800-20.200A3.800 3.800 0 0 1 3.800-20.200C3.800-15 1-9 0 0Z" fill="#f28c4d" />
            <path d="M-3.800-20.200A3.800 3.800 0 0 1 3.800-20.200C3.800-18.900 3.600-17.500 3.300-16H-3.300C-3.600-17.500-3.800-18.900-3.800-20.200Z" fill="#12181a" />
          </g>
        ))}
      </g>
      <circle cx="24.500" cy="32.500" r="9.500" fill="#f28c4d" />
      <path d="M17 28.500C10 30 4.500 35 1.500 43C7 38 12.500 36 18 36Z" fill="#12181a" />
      <circle cx="21.700" cy="31" r="1.700" fill="#12181a" />
    </svg>
  );
}
