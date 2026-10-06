"use client";
import { useRef, useState } from "react";
import { SearchIcon, MapPinIcon, SpinnerIcon } from "./icons";

const LOCATIONS = [
  "Remote", "Hybrid", "Onsite", "Worldwide",
  "Bangladesh", "Dhaka", "Chattogram", "Sylhet", "Khulna", "Rajshahi",
  "USA", "New York", "San Francisco", "Austin", "Seattle", "Boston", "Chicago",
  "Canada", "Toronto", "Vancouver",
  "United Kingdom", "London", "Germany", "Berlin", "Netherlands", "Amsterdam",
  "France", "Paris", "Ireland", "Dublin", "Spain", "Madrid", "Portugal", "Lisbon",
  "Poland", "Europe", "EU",
  "Australia", "Sydney", "Melbourne", "India", "Singapore", "Dubai"
];
const POPULAR = ["Remote", "Dhaka", "USA", "London", "Berlin", "Canada", "Australia", "Worldwide"];

function LocationField({ where, setWhere }: { where: string; setWhere: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(-1);
  const blurTimer = useRef<number | null>(null);

  const q = where.trim().toLowerCase();
  const suggestions = (q
    ? LOCATIONS.filter((l) => l.toLowerCase().includes(q)).sort((a, b) => {
        const sa = a.toLowerCase().startsWith(q) ? 0 : 1;
        const sb = b.toLowerCase().startsWith(q) ? 0 : 1;
        return sa - sb;
      })
    : POPULAR
  ).slice(0, 8);

  const choose = (loc: string) => { setWhere(loc); setOpen(false); setHi(-1); };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) { setOpen(true); return; }
    if (!open) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, suggestions.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
    else if (e.key === "Enter" && hi >= 0 && suggestions[hi]) { e.preventDefault(); choose(suggestions[hi]); }
    else if (e.key === "Escape") { setOpen(false); setHi(-1); }
  };

  return (
    <div className="relative flex-1">
      <label className="flex items-center gap-2.5 px-1">
        <MapPinIcon size={18} className="shrink-0 text-faint" />
        <input
          value={where}
          onChange={(e) => { setWhere(e.target.value); setOpen(true); setHi(-1); }}
          onFocus={() => setOpen(true)}
          onBlur={() => { blurTimer.current = window.setTimeout(() => setOpen(false), 120); }}
          onKeyDown={onKeyDown}
          placeholder="City, region, or remote"
          aria-label="Where"
          role="combobox"
          aria-expanded={open}
          autoComplete="off"
          className="w-full bg-transparent py-2.5 text-[14.5px] text-ink outline-none placeholder:text-faint"
        />
      </label>
      {open && suggestions.length > 0 && (
        <div
          className="absolute left-0 right-0 top-full z-50 mt-2 max-h-72 overflow-auto rounded-xl border border-line bg-surface p-1 text-left shadow-pop animate-fade-up sm:right-auto sm:min-w-[260px]"
          onMouseDown={(e) => e.preventDefault()}
        >
          {!q && <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-faint">Popular</div>}
          {suggestions.map((loc, i) => (
            <button
              key={loc}
              type="button"
              onMouseEnter={() => setHi(i)}
              onClick={() => { if (blurTimer.current) window.clearTimeout(blurTimer.current); choose(loc); }}
              className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] transition-colors ${
                hi === i ? "bg-brand/[0.1] text-brand-ink" : "text-ink hover:bg-surface-2"
              }`}
            >
              <MapPinIcon size={15} className={hi === i ? "text-brand-ink" : "text-faint"} />
              {loc}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function SearchForm({
  what, where, setWhat, setWhere, onSubmit, loading
}: {
  what: string; where: string;
  setWhat: (v: string) => void; setWhere: (v: string) => void;
  onSubmit: () => void; loading: boolean;
}) {
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onSubmit(); }}
      className="flex flex-col gap-1.5 rounded-2xl border border-line bg-surface p-2 shadow-card sm:flex-row sm:items-center sm:gap-0 sm:p-2 sm:pl-3"
    >
      <label className="flex flex-[1.3] items-center gap-2.5 px-1">
        <SearchIcon size={18} className="shrink-0 text-faint" />
        <input
          id="scout-what"
          value={what}
          onChange={(e) => setWhat(e.target.value)}
          placeholder="Job title, skill, or company"
          aria-label="What"
          className="w-full bg-transparent py-2.5 text-[14.5px] text-ink outline-none placeholder:text-faint"
        />
      </label>
      <span className="mx-1 hidden h-7 w-px bg-line sm:block" aria-hidden />
      <LocationField where={where} setWhere={setWhere} />
      <button
        type="submit"
        disabled={loading}
        className="focus-ring inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-[14px] font-semibold text-brand-contrast transition-colors hover:bg-brand-hover disabled:opacity-60 sm:ml-1"
      >
        {loading ? <SpinnerIcon size={16} className="animate-spin" /> : <SearchIcon size={16} />}
        {loading ? "Searching" : "Search"}
      </button>
    </form>
  );
}
