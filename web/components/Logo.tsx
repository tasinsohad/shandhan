import { useId } from "react";

/**
 * Sandhan mark — a compass: "the quest / finding your direction".
 * Teal tile + bezel ring + a split needle (amber north, white south)
 * echoing the app's teal/amber accents.
 */
export function LogoMark({ size = 30 }: { size?: number }) {
  const uid = useId().replace(/[:]/g, "");
  const g = `sandg-${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label="Sandhan"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={g} x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#6d28d9" />
        </linearGradient>
      </defs>

      <rect x="1" y="1" width="46" height="46" rx="12.5" fill={`url(#${g})`} />

      {/* compass bezel + cardinal ticks */}
      <circle cx="24" cy="24" r="15" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1.6" />
      <g stroke="#ffffff" strokeOpacity="0.5" strokeWidth="1.6" strokeLinecap="round">
        <path d="M24 6.5v2.5M24 39v2.5M6.5 24h2.5M39 24h2.5" />
      </g>

      {/* needle — north (amber) / south (white) */}
      <path d="M24 8.5 29 24 19 24Z" fill="#fbbf24" />
      <path d="M24 39.5 29 24 19 24Z" fill="#ffffff" />
      {/* hub */}
      <circle cx="24" cy="24" r="3.1" fill="#6d28d9" stroke="#ffffff" strokeWidth="1.8" />

      {/* subtle top highlight for depth */}
      <rect x="1.5" y="1.5" width="45" height="45" rx="12" stroke="#ffffff" strokeOpacity="0.14" />
    </svg>
  );
}

export function Logo({ size = 30, showScript = true }: { size?: number; showScript?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={size} />
      <span className="flex flex-col leading-none">
        <span className="text-[18px] font-bold leading-none tracking-[-0.02em] text-ink">Sandhan</span>
        {showScript && (
          <span className="font-bengali mt-[3px] text-[11px] font-medium leading-none text-brand-ink">সন্ধান</span>
        )}
      </span>
    </span>
  );
}
