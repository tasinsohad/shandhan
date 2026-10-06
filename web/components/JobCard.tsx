"use client";
import type { Job, WorkMode } from "../lib/parse";
import { avatarColors, initials, isNew } from "../lib/parse";
import { BookmarkFilledIcon, BookmarkIcon } from "./icons";

const MODE_STYLE: Record<Exclude<WorkMode, "">, { cls: string; dot: string }> = {
  Remote: { cls: "bg-brand/10 text-brand-ink ring-brand/20", dot: "bg-brand" },
  Hybrid: { cls: "bg-violet-500/12 text-violet-700 ring-violet-500/25", dot: "bg-violet-500" },
  Onsite: { cls: "bg-amber-500/12 text-amber-700 ring-amber-500/25", dot: "bg-amber-500" }
};

export function WorkModeBadge({ mode, size = "sm" }: { mode: WorkMode; size?: "sm" | "md" }) {
  if (!mode) return null;
  const s = MODE_STYLE[mode];
  const pad = size === "md" ? "px-2.5 py-1 text-[12px]" : "px-2 py-0.5 text-[11px]";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full font-medium ring-1 ${s.cls} ${pad}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {mode}
    </span>
  );
}

export function Avatar({ company, size = 40 }: { company: string; size?: number }) {
  const { bg, fg } = avatarColors(company);
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-lg font-bold"
      style={{ width: size, height: size, background: bg, color: fg, fontSize: size * 0.34 }}
      aria-hidden
    >
      {initials(company)}
    </span>
  );
}

function Chip({ children, tone = "default" }: { children: React.ReactNode; tone?: "default" | "new" | "pay" }) {
  const cls =
    tone === "new"
      ? "bg-accent/12 text-accent-ink ring-accent/25"
      : tone === "pay"
      ? "bg-success/12 text-success ring-success/25"
      : "bg-surface-2 text-muted ring-line";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${cls}`}>
      {children}
    </span>
  );
}

export function JobCard({
  job, active, saved, onSelect, onToggleSave, showSave = true
}: {
  job: Job; active: boolean; saved: boolean; onSelect: () => void; onToggleSave: () => void; showSave?: boolean;
}) {
  const fresh = isNew(job.ts);
  return (
    <div
      onClick={onSelect}
      role="button"
      tabIndex={-1}
      aria-pressed={active}
      className={`themed group relative cursor-pointer border-b border-line px-4 py-3.5 transition-colors ${
        active ? "bg-brand/[0.06]" : "hover:bg-surface-2/60"
      }`}
    >
      {active && <span className="absolute inset-y-0 left-0 w-[3px] bg-brand" aria-hidden />}
      <div className="flex gap-3">
        <Avatar company={job.company} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className={`truncate text-[14px] font-semibold ${active ? "text-brand-ink" : "text-ink"}`}>
                {job.title}
              </h3>
              <p className="mt-0.5 truncate text-[12.5px] text-muted">
                {job.company} · {job.location}
              </p>
            </div>
            {showSave && (
              <button
                onClick={(e) => { e.stopPropagation(); onToggleSave(); }}
                title={saved ? "Remove from saved" : "Save job"}
                aria-label={saved ? "Remove from saved" : "Save job"}
                className={`focus-ring -mr-1 shrink-0 rounded-lg p-1.5 transition-colors ${
                  saved ? "text-brand-ink" : "text-faint hover:bg-surface-2 hover:text-ink"
                }`}
              >
                {saved ? <BookmarkFilledIcon size={17} className="animate-pop-in" /> : <BookmarkIcon size={17} />}
              </button>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <WorkModeBadge mode={job.workMode} />
            {fresh && <Chip tone="new">● New</Chip>}
            <Chip>{job.source}</Chip>
            {!fresh && <Chip>{job.posted}</Chip>}
            {job.salary !== "Not disclosed" && <Chip tone="pay">{job.salary}</Chip>}
            {job.tech_tags.slice(0, 2).map((t) => (
              <Chip key={t}>{t}</Chip>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
