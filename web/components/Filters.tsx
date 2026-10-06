"use client";
import { useState } from "react";

type Counts = Record<string, number>;

const LIMIT = 6; // options shown per group before "Show more"

function FacetGroup({
  title, options, selected, counts, onSelect
}: {
  title: string; options: string[]; selected: string; counts: Counts; onSelect: (v: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  // Only show "All", the current selection, and options that actually have results.
  const visible = options.filter((o) => o === "All" || o === selected || (counts[o] ?? 0) > 0);
  const shown = expanded ? visible : visible.slice(0, LIMIT);
  const hidden = visible.length - shown.length;

  return (
    <div>
      <div className="px-2 text-[11px] font-bold uppercase tracking-[0.06em] text-faint">{title}</div>
      <div className="mt-1.5 space-y-0.5">
        {shown.map((opt) => {
          const count = counts[opt] ?? 0;
          const isSel = selected === opt;
          return (
            <button
              key={opt}
              onClick={() => onSelect(opt)}
              aria-pressed={isSel}
              className={`focus-ring flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] transition-colors ${
                isSel ? "bg-surface-2 font-semibold text-ink" : "text-muted hover:bg-surface-2 hover:text-ink"
              }`}
            >
              <span className="min-w-0 flex-1 truncate">{opt}</span>
              <span className={`tabular-nums text-[11.5px] ${isSel ? "text-muted" : "text-faint/80"}`}>{count.toLocaleString()}</span>
            </button>
          );
        })}
        {(hidden > 0 || expanded) && visible.length > LIMIT && (
          <button
            onClick={() => setExpanded((v) => !v)}
            className="focus-ring w-full rounded-lg px-2 py-1 text-left text-[12px] font-semibold text-brand-ink hover:bg-surface-2"
          >
            {expanded ? "Show less" : `Show ${hidden} more`}
          </button>
        )}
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
        <span className="px-1 text-[14px] font-bold text-ink">Filters</span>
        {dirty && (
          <button onClick={onClear} className="focus-ring rounded-md px-1.5 py-0.5 text-[12px] font-semibold text-brand-ink hover:bg-brand-soft">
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
