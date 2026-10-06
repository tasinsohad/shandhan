"use client";
import type { SourceStatus } from "../lib/sources";
import { CheckIcon, SpinnerIcon, XIcon } from "./icons";

export function SourceBar({
  statuses, elapsed, collecting, onStop, total
}: {
  statuses: SourceStatus[]; elapsed: number; collecting: boolean; onStop: () => void; total: number;
}) {
  if (statuses.length === 0) return null;
  const done = statuses.filter((s) => s.state === "done" || s.state === "failed").length;
  const pct = Math.round((done / statuses.length) * 100);

  return (
    <div className="themed overflow-hidden rounded-[14px] border border-line bg-surface">
      <div className="flex items-center gap-3 px-3.5 pt-2.5">
        <span className="text-[12px] font-semibold text-ink">
          {total.toLocaleString()} {total === 1 ? "role" : "roles"}
        </span>
        <span className="text-[12px] text-muted">
          {collecting ? "scanning more…" : done === statuses.length ? "all sources checked" : `${done}/${statuses.length} sources`}
        </span>
        <span className="ml-auto flex items-center gap-2 text-[12px] text-muted">
          <span className="tabular-nums">{elapsed.toFixed(1)}s</span>
          {collecting && (
            <button
              onClick={onStop}
              className="focus-ring rounded-md border border-line px-2 py-0.5 text-[12px] font-medium text-ink transition-colors hover:bg-surface-2"
            >
              Stop
            </button>
          )}
        </span>
      </div>

      {/* progress line */}
      <div className="mx-3.5 mt-2 h-0.5 overflow-hidden rounded-full bg-surface-2">
        <div
          className="h-full bg-brand transition-[width] duration-500 ease-out-quint"
          style={{ width: `${collecting ? Math.max(pct, 88) : pct}%` }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-2.5">
        {statuses.map((s) => (
          <span key={s.name} className="flex items-center gap-1.5 text-[12px]">
            {s.state === "loading" && <SpinnerIcon size={12} className="animate-spin text-brand-ink" />}
            {s.state === "done" && (
              <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-success/15 text-success">
                <CheckIcon size={10} strokeWidth={3} />
              </span>
            )}
            {s.state === "failed" && (
              <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-danger/15 text-danger">
                <XIcon size={9} strokeWidth={3} />
              </span>
            )}
            {s.state === "waiting" && <span className="h-3.5 w-3.5 rounded-full bg-surface-2" />}
            <span className="font-medium text-ink">{s.name}</span>
            <span className="text-muted">
              {s.state === "loading" ? "…" : s.state === "done" ? s.count : s.state === "failed" ? "—" : ""}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
