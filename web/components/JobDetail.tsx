"use client";
import type { Job } from "../lib/parse";
import { isNew } from "../lib/parse";
import { Avatar, WorkModeBadge } from "./JobCard";
import { ArrowLeftIcon, BookmarkFilledIcon, BookmarkIcon, ExternalIcon, MapPinIcon } from "./icons";

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-faint">{label}</dt>
      <dd className="text-[13px] font-medium text-ink">{value}</dd>
    </div>
  );
}

export function JobDetail({
  job, saved, onToggleSave, onBack
}: {
  job: Job | null; saved: boolean; onToggleSave: () => void; onBack?: () => void;
}) {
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
      {onBack && (
        <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-surface/90 px-4 py-2.5 backdrop-blur">
          <button
            onClick={onBack}
            className="focus-ring flex items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] font-medium text-ink transition-colors hover:bg-surface-2"
          >
            <ArrowLeftIcon size={16} /> Back to results
          </button>
        </div>
      )}

      <div className="pane-scroll flex-1 overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <Avatar company={job.company} size={52} />
          <div className="min-w-0 flex-1">
            <h2 className="text-balance text-[20px] font-bold leading-tight tracking-[-0.01em] text-ink">
              {job.title}
            </h2>
            <p className="mt-1 text-[14px] text-muted">
              <span className="font-medium text-ink">{job.company}</span> · {job.location}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <WorkModeBadge mode={job.workMode} size="md" />
          {fresh && (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent/12 px-2.5 py-1 text-[12px] font-semibold text-accent-ink ring-1 ring-accent/25">
              ● New today
            </span>
          )}
          {job.salary !== "Not disclosed" && (
            <span className="inline-flex items-center rounded-full bg-success/12 px-2.5 py-1 text-[12px] font-semibold text-success ring-1 ring-success/25">
              {job.salary}
            </span>
          )}
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-4 rounded-xl border border-line bg-surface-2/50 p-4 sm:grid-cols-4">
          <MetaRow label="Posted" value={job.posted} />
          <MetaRow label="Region" value={job.region} />
          <MetaRow label="Category" value={job.category} />
          <MetaRow label="Source" value={job.source} />
        </dl>

        {job.tech_tags.length > 0 && (
          <div className="mt-5">
            <div className="text-[11px] font-medium uppercase tracking-wide text-faint">Skills &amp; stack</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {job.tech_tags.map((t) => (
                <span key={t} className="rounded-full bg-brand/[0.08] px-2.5 py-1 text-[12px] font-medium text-brand-ink ring-1 ring-brand/15">
                  {t}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5">
          <div className="text-[11px] font-medium uppercase tracking-wide text-faint">Description</div>
          <p className="mt-2 max-w-[70ch] text-pretty text-[13.5px] leading-6 text-ink/90">
            {job.snippet || "No description preview available for this role. Open the posting to read the full details."}
          </p>
        </div>
      </div>

      {/* sticky action bar */}
      <div className="themed flex items-center gap-2 border-t border-line bg-surface p-3 sm:px-6">
        <a
          href={job.apply_link}
          target="_blank"
          rel="noreferrer"
          className="focus-ring inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-[14px] font-semibold text-brand-contrast transition-colors hover:bg-brand-hover sm:flex-none sm:px-6"
        >
          Apply now <ExternalIcon size={15} />
        </a>
        <button
          onClick={onToggleSave}
          className={`focus-ring inline-flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-[14px] font-medium transition-colors ${
            saved ? "border-brand/30 bg-brand/[0.08] text-brand-ink" : "border-line text-ink hover:bg-surface-2"
          }`}
        >
          {saved ? <BookmarkFilledIcon size={16} /> : <BookmarkIcon size={16} />}
          {saved ? "Saved" : "Save"}
        </button>
      </div>
      <p className="px-4 pb-3 text-[11.5px] text-muted sm:px-6">
        From {job.source}. Always verify details on the employer’s page before applying.
      </p>
    </div>
  );
}
