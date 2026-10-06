"use client";

type Counts = Record<string, number>;

function FacetGroup({
  title, options, selected, counts, onSelect
}: {
  title: string; options: string[]; selected: string; counts: Counts; onSelect: (v: string) => void;
}) {
  return (
    <div>
      <div className="px-1 text-[11px] font-semibold uppercase tracking-wide text-faint">{title}</div>
      <div className="mt-1.5 space-y-0.5">
        {options.map((opt) => {
          const count = counts[opt] ?? 0;
          const isSel = selected === opt;
          const disabled = !isSel && opt !== "All" && count === 0;
          return (
            <button
              key={opt}
              disabled={disabled}
              onClick={() => onSelect(opt)}
              className={`focus-ring flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] transition-colors ${
                isSel
                  ? "bg-brand/[0.08] font-medium text-brand-ink"
                  : disabled
                  ? "cursor-not-allowed text-faint/60"
                  : "text-muted hover:bg-surface-2 hover:text-ink"
              }`}
            >
              <span
                className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${
                  isSel ? "border-brand" : "border-line"
                }`}
                aria-hidden
              >
                {isSel && <span className="h-1.5 w-1.5 rounded-full bg-brand" />}
              </span>
              <span className="min-w-0 flex-1 truncate">{opt}</span>
              <span className={`tabular-nums text-[11px] ${isSel ? "text-brand-ink" : "text-faint"}`}>{count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Filters({
  regions, categories, sources, modes,
  region, category, source, mode,
  regionCounts, categoryCounts, sourceCounts, modeCounts,
  onRegion, onCategory, onSource, onMode, onClear,
  hasFailures
}: {
  regions: string[]; categories: string[]; sources: string[]; modes: string[];
  region: string; category: string; source: string; mode: string;
  regionCounts: Counts; categoryCounts: Counts; sourceCounts: Counts; modeCounts: Counts;
  onRegion: (v: string) => void; onCategory: (v: string) => void; onSource: (v: string) => void; onMode: (v: string) => void;
  onClear: () => void; hasFailures: boolean;
}) {
  const dirty = region !== "All" || category !== "All" || source !== "All" || mode !== "All";
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between px-1">
        <span className="text-[13px] font-semibold text-ink">Filters</span>
        {dirty && (
          <button onClick={onClear} className="focus-ring rounded-md px-1.5 py-0.5 text-[12px] font-medium text-brand-ink hover:bg-brand/[0.08]">
            Clear all
          </button>
        )}
      </div>
      <FacetGroup title="Work mode" options={modes} selected={mode} counts={modeCounts} onSelect={onMode} />
      <FacetGroup title="Region" options={regions} selected={region} counts={regionCounts} onSelect={onRegion} />
      <FacetGroup title="Category" options={categories} selected={category} counts={categoryCounts} onSelect={onCategory} />
      <FacetGroup title="Source" options={sources} selected={source} counts={sourceCounts} onSelect={onSource} />
      {hasFailures && (
        <p className="rounded-lg bg-surface-2 px-2.5 py-2 text-[11.5px] leading-4 text-muted">
          Some sources were unavailable — showing results from the rest.
        </p>
      )}
    </div>
  );
}
