/**
 * Sandhan mark — a two-tone compass star: সন্ধান is "the search / the quest",
 * so the brand points the way. A 4-point navigation star split down the middle
 * (blue west, white east) on the ink tile, with an ink pivot at the centre.
 * Below 20px the pivot is dropped so it stays crisp at favicon size.
 */
export function LogoMark({ size = 30, className }: { size?: number; className?: string }) {
  const tiny = size < 20;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="Sandhan"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className ?? ""}`}
    >
      <rect width="64" height="64" rx="16" fill="#0A0A0B" />
      <path d="M32 10 L25 25 L10 32 L25 39 L32 54 Z" fill="#5B8CFF" />
      <path d="M32 10 L39 25 L54 32 L39 39 L32 54 Z" fill="#FFFFFF" />
      {!tiny && <circle cx="32" cy="32" r="2.6" fill="#0A0A0B" />}
    </svg>
  );
}

export function Logo({ size = 30, showScript = false }: { size?: number; showScript?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={size} />
      <span className="flex flex-col leading-none">
        <span className="text-[18px] font-extrabold leading-none tracking-[-0.03em] text-ink">
          Sandhan
          {/* Philippines version marker, so visitors can tell which version they are on. */}
          <sup className="ph-only relative -top-[7px] ml-[3px] text-[10px] font-bold tracking-[0.04em] text-brand">PH</sup>
        </span>
        {showScript && (
          <span className="font-bengali bd-only mt-[3px] text-[11px] font-medium leading-none text-muted">সন্ধান</span>
        )}
      </span>
    </span>
  );
}
