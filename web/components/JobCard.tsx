"use client";
import { useState } from "react";
import type { Job, WorkMode } from "../lib/parse";
import { initials, isNew } from "../lib/parse";
import { matchBand, type MatchResult } from "../lib/match";
import { useT } from "../lib/i18n";
import { BookmarkFilledIcon, BookmarkIcon } from "./icons";

export function MatchChip({ score, size = "sm" }: { score: number; size?: "sm" | "md" }) {
  const { t } = useT();
  const band = matchBand(score);
  const cls =
    band === "high" ? "bg-success-soft text-success"
    : band === "mid" ? "bg-brand-soft text-brand-ink"
    : "bg-surface-2 text-muted";
  const pad = size === "md" ? "px-2.5 py-1 text-[12.5px]" : "px-2 py-[3px] text-[11.5px]";
  return (
    <span className={`inline-flex items-center gap-1 rounded-md font-bold ${cls} ${pad}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {score}% {t("chip.match")}
    </span>
  );
}

/** Neutral grey chip for every work mode — colour is reserved for "New" (blue) and pay (green). */
export function WorkModeBadge({ mode, size = "sm" }: { mode: WorkMode; size?: "sm" | "md" }) {
  if (!mode) return null;
  const pad = size === "md" ? "px-2.5 py-1 text-[12.5px]" : "px-2 py-[3px] text-[11.5px]";
  return <span className={`inline-flex items-center rounded-md bg-surface-2 font-medium text-muted ${pad}`}>{mode}</span>;
}

export function Avatar({ company, logo, size = 40 }: { company: string; logo?: string; size?: number }) {
  const [ok, setOk] = useState(Boolean(logo));
  const radius = Math.round(size * 0.23);
  if (logo && ok) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logo}
        alt={`${company} logo`}
        width={size}
        height={size}
        loading="lazy"
        onError={() => setOk(false)}
        className="shrink-0 bg-white object-contain p-1 ring-1 ring-line"
        style={{ width: size, height: size, borderRadius: radius }}
      />
    );
  }
  return (
    <span
      className="flex shrink-0 items-center justify-center bg-ink font-bold text-white"
      style={{ width: size, height: size, borderRadius: radius, fontSize: Math.round(size * 0.33) }}
      aria-hidden
    >
      {initials(company)}
    </span>
  );
}

export function NewPill({ children = "New", size = "sm" }: { children?: React.ReactNode; size?: "sm" | "md" }) {
  const pad = size === "md" ? "px-2.5 py-1 text-[11.5px]" : "px-2 py-[3px] text-[10.5px]";
  return (
    <span className={`inline-flex items-center rounded-full bg-brand-soft font-bold uppercase tracking-[0.04em] text-brand-ink ${pad}`}>
      {children}
    </span>
  );
}

function Chip({ children, tone = "default" }: { children: React.ReactNode; tone?: "default" | "pay" }) {
  const cls = tone === "pay" ? "bg-success-soft font-semibold text-success" : "bg-surface-2 font-medium text-muted";
  return <span className={`inline-flex items-center rounded-md px-2 py-[3px] text-[11.5px] ${cls}`}>{children}</span>;
}

export function JobCard({
  job, active, saved, onSelect, onToggleSave, showSave = true, match
}: {
  job: Job; active: boolean; saved: boolean; onSelect: () => void; onToggleSave: () => void; showSave?: boolean; match?: MatchResult;
}) {
  const { t } = useT();
  const fresh = isNew(job.ts);
  return (
    <div
      onClick={onSelect}
      role="button"
      tabIndex={-1}
      aria-pressed={active}
      className={`themed group relative cursor-pointer border-b border-line px-4 py-4 transition-colors ${
        active ? "bg-brand/[0.045]" : "hover:bg-surface-2/60"
      }`}
    >
      {active && <span className="absolute inset-y-0 left-0 w-[3px] rounded-r bg-brand" aria-hidden />}
      <div className="flex gap-3">
        <Avatar company={job.company} logo={job.logo} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate text-[14.5px] font-bold tracking-[-0.01em] text-ink">{job.title}</h3>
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
                  saved ? "text-brand-ink" : "text-faint/70 hover:bg-surface-2 hover:text-ink"
                }`}
              >
                {saved ? <BookmarkFilledIcon size={17} className="animate-pop-in" /> : <BookmarkIcon size={17} />}
              </button>
            )}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {match && <MatchChip score={match.score} />}
            {match && match.score >= 70 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-success-soft px-2 py-[3px] text-[11px] font-bold text-success">{t("chip.recommended")}</span>
            )}
            {fresh && <NewPill>{t("chip.new")}</NewPill>}
            {job.salary !== "Not disclosed" && <Chip tone="pay">{job.salary}</Chip>}
            <WorkModeBadge mode={job.workMode} />
            {!fresh && <Chip>{job.posted}</Chip>}
            {job.tech_tags.slice(0, 2).map((t) => (
              <Chip key={t}>{t}</Chip>
            ))}
            <span className="ml-auto pl-1 text-[11px] text-faint">{job.source}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
