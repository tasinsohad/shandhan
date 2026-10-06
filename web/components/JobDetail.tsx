"use client";
import { useState } from "react";
import type { Job } from "../lib/parse";
import { isNew } from "../lib/parse";
import type { MatchResult } from "../lib/match";
import { Avatar, MatchChip, NewPill, WorkModeBadge } from "./JobCard";
import { ArrowLeftIcon, BookmarkFilledIcon, BookmarkIcon, CheckIcon, ChevronDownIcon, ExternalIcon, LockIcon, MapPinIcon, XIcon } from "./icons";

function BackBar({ onBack }: { onBack: () => void }) {
  return (
    <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-surface/90 px-4 py-2.5 backdrop-blur">
      <button
        onClick={onBack}
        className="focus-ring flex items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] font-medium text-ink transition-colors hover:bg-surface-2"
      >
        <ArrowLeftIcon size={16} /> Back to results
      </button>
    </div>
  );
}

/** Shown to logged-out users instead of the full detail/apply. */
export function LockedDetail({ job, onCreateAccount, onBack }: { job: Job | null; onCreateAccount: () => void; onBack?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      {onBack && <BackBar onBack={onBack} />}
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-[14px] bg-surface-2 text-ink">
          <LockIcon size={26} />
        </div>
        <h2 className="mt-5 text-[20px] font-extrabold tracking-[-0.02em] text-ink">Create a free account to open this role</h2>
        {job && (
          <p className="mt-1.5 text-[13.5px] text-muted">
            <span className="font-semibold text-ink">{job.title}</span> · {job.company}
          </p>
        )}
        <p className="mt-3 max-w-[42ch] text-pretty text-[13.5px] leading-6 text-muted">
          Sign up free to open full job details, company info, and the apply link — for every role on every board.
        </p>
        <button
          onClick={onCreateAccount}
          className="focus-ring mt-6 inline-flex items-center justify-center rounded-[10px] bg-brand px-6 py-3 text-[14.5px] font-bold text-brand-contrast transition-colors hover:bg-brand-hover"
        >
          Create free account
        </button>
        <p className="mt-2.5 text-[12px] text-faint">Browsing &amp; searching are free — no account needed.</p>
      </div>
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[10px] bg-bg px-3.5 py-3">
      <dt className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-faint">{label}</dt>
      <dd className="mt-1 truncate text-[13.5px] font-semibold text-ink">{value}</dd>
    </div>
  );
}

export function JobDetail({
  job, saved, onToggleSave, onBack, match
}: {
  job: Job | null; saved: boolean; onToggleSave: () => void; onBack?: () => void; match?: MatchResult;
}) {
  const [matchOpen, setMatchOpen] = useState(false);

  if (!job) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-8 py-16 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-surface-2 text-muted">
          <MapPinIcon size={22} />
        </div>
        <p className="mt-3 text-[13px] text-muted">Select a role to see the details.</p>
      </div>
    );
  }

  const fresh = isNew(job.ts);
  return (
    <div className="flex h-full flex-col">
      {onBack && <BackBar onBack={onBack} />}

      <div className="pane-scroll flex-1 overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <Avatar company={job.company} logo={job.logo} size={54} />
          <div className="min-w-0 flex-1">
            <h2 className="text-balance text-[24px] font-extrabold leading-tight tracking-[-0.03em] text-ink">{job.title}</h2>
            <p className="mt-1 text-[14px] text-muted">
              <span className="font-semibold text-ink">{job.company}</span> · {job.location}
            </p>
          </div>
        </div>

        {/* Actions — above the role details */}
        <div className="mt-4 flex items-center gap-2">
          <a
            href={job.apply_link}
            target="_blank"
            rel="noreferrer"
            className="focus-ring inline-flex flex-1 items-center justify-center gap-2 rounded-[10px] bg-brand px-4 py-2.5 text-[14.5px] font-bold text-brand-contrast transition-colors hover:bg-brand-hover sm:flex-none sm:px-6"
          >
            Apply now <ExternalIcon size={15} strokeWidth={2.2} />
          </a>
          <button
            onClick={onToggleSave}
            className={`focus-ring inline-flex items-center justify-center gap-2 rounded-[10px] border px-4 py-2.5 text-[14px] font-semibold transition-colors ${
              saved ? "border-brand/30 bg-brand-soft text-brand-ink" : "border-line text-ink hover:bg-surface-2"
            }`}
          >
            {saved ? <BookmarkFilledIcon size={16} /> : <BookmarkIcon size={16} />}
            {saved ? "Saved" : "Save"}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <WorkModeBadge mode={job.workMode} size="md" />
          {fresh && <NewPill size="md">New today</NewPill>}
          {job.salary !== "Not disclosed" && (
            <span className="inline-flex items-center rounded-md bg-success-soft px-2.5 py-1 text-[12.5px] font-semibold text-success">
              {job.salary}
            </span>
          )}
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MetaRow label="Posted" value={job.posted} />
          <MetaRow label="Region" value={job.region} />
          <MetaRow label="Category" value={job.category} />
          <MetaRow label="Source" value={job.source} />
        </dl>

        {match && (
          <div className="mt-5 overflow-hidden rounded-[12px] border border-line bg-bg">
            <button
              type="button"
              onClick={() => setMatchOpen((o) => !o)}
              aria-expanded={matchOpen}
              className="focus-ring flex w-full items-center gap-2.5 p-4 text-left"
            >
              <MatchChip score={match.score} size="md" />
              <span className="text-[13px] font-bold text-ink">How you match</span>
              <ChevronDownIcon size={18} className={`ml-auto shrink-0 text-faint transition-transform ${matchOpen ? "rotate-180" : ""}`} />
            </button>
            {matchOpen && (
              <div className="grid gap-4 px-4 pb-4 sm:grid-cols-2">
                <div>
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-success">What fits</div>
                  <ul className="mt-2 space-y-1.5">
                    {match.matched.length ? match.matched.slice(0, 10).map((m) => (
                      <li key={m} className="flex items-start gap-1.5 text-[13px] text-ink">
                        <CheckIcon size={14} strokeWidth={2.4} className="mt-0.5 shrink-0 text-success" /> {m}
                      </li>
                    )) : <li className="text-[13px] text-muted">No direct matches yet.</li>}
                  </ul>
                </div>
                <div>
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-faint">Gaps</div>
                  <ul className="mt-2 space-y-1.5">
                    {match.missing.length ? match.missing.slice(0, 10).map((m) => (
                      <li key={m} className="flex items-start gap-1.5 text-[13px] text-muted">
                        <XIcon size={14} strokeWidth={2.4} className="mt-0.5 shrink-0 text-faint" /> {m}
                      </li>
                    )) : <li className="text-[13px] text-muted">Nothing missing — great fit.</li>}
                  </ul>
                </div>
              </div>
            )}
          </div>
        )}

        {job.tech_tags.length > 0 && (
          <div className="mt-5">
            <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-faint">Skills &amp; stack</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {job.tech_tags.map((t) => (
                <span key={t} className="rounded-[7px] bg-surface-2 px-2.5 py-1 text-[12.5px] font-medium text-ink">
                  {t}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5">
          <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-faint">About the role</div>
          <p className="mt-2 max-w-[70ch] text-pretty text-[14px] leading-7 text-ink/80">
            {job.snippet || "No description preview available for this role. Open the posting to read the full details."}
          </p>
        </div>

        <p className="mt-6 border-t border-line pt-4 text-[11.5px] text-faint">
          From {job.source}. Always verify details on the employer’s page before applying.
        </p>
      </div>
    </div>
  );
}
