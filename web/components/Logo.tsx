/**
 * Sandhan mark — a lens with a spark inside: the search, and the role you find.
 * Built on a 64-unit grid with a single 45° axis (lens centre → handle).
 * Below 20px the spark is dropped and strokes thicken so it stays crisp.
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
      <circle cx="28" cy="28" r="13" fill="none" stroke="#FFFFFF" strokeWidth={tiny ? 7 : 6} />
      <path d="M38 38l9 9" fill="none" stroke="#FFFFFF" strokeWidth={tiny ? 8 : 7} strokeLinecap="round" />
      {!tiny && (
        <path
          d="M28 21.5c.6 4.1 2.4 5.9 6.5 6.5-4.1.6-5.9 2.4-6.5 6.5-.6-4.1-2.4-5.9-6.5-6.5 4.1-.6 5.9-2.4 6.5-6.5z"
          fill="#5B8CFF"
        />
      )}
    </svg>
  );
}

export function Logo({ size = 30, showScript = false }: { size?: number; showScript?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={size} />
      <span className="flex flex-col leading-none">
        <span className="text-[18px] font-extrabold leading-none tracking-[-0.03em] text-ink">Sandhan</span>
        {showScript && (
          <span className="font-bengali mt-[3px] text-[11px] font-medium leading-none text-muted">সন্ধান</span>
        )}
      </span>
    </span>
  );
}
