"use client";
import Link from "next/link";

function Lock({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/** Full-width card shown where a subscriber-only feature would be. */
export function UpgradeGate({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto max-w-[520px] px-4 py-16 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand-ink"><Lock size={22} /></div>
      <h1 className="mt-4 text-[22px] font-extrabold tracking-[-0.02em] text-ink">{title}</h1>
      <p className="mx-auto mt-2 max-w-[44ch] text-[14px] leading-relaxed text-muted">{body}</p>
      <Link href="/upgrade" className="focus-ring mt-5 inline-flex rounded-xl bg-brand px-5 py-2.5 text-[14px] font-semibold text-brand-contrast hover:bg-brand-hover">
        See plans
      </Link>
    </div>
  );
}

/** Sits at the end of a capped result list: how many jobs are hidden, and how to unlock them. */
export function LockedResults({ count }: { count: number }) {
  return (
    <div className="border-t border-line bg-surface-2 px-5 py-6 text-center">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand-ink"><Lock /></div>
      <p className="mt-3 text-[15px] font-bold text-ink">
        {count.toLocaleString()} more {count === 1 ? "job is" : "jobs are"} locked
      </p>
      <p className="mx-auto mt-1 max-w-[36ch] text-[12.5px] leading-relaxed text-muted">
        The free plan shows 3 results per search. Subscribe to see every job, with unlimited searches.
      </p>
      <Link href="/upgrade" className="focus-ring mt-4 inline-flex rounded-lg bg-brand px-4 py-2 text-[13px] font-semibold text-brand-contrast hover:bg-brand-hover">
        Unlock all {count.toLocaleString()} jobs
      </Link>
    </div>
  );
}

/** Thin strip under the search box for free accounts: today's remaining searches. */
export function FreePlanBar({ left, limit }: { left: number; limit: number }) {
  const out = left <= 0;
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-4 py-2.5 text-[13px] ${out ? "border-danger/25 bg-danger/5" : "border-brand/20 bg-brand-soft"}`}>
      <span className="font-semibold text-ink">
        {out ? "You’ve used today’s 3 free searches." : `Free plan: ${left} of ${limit} searches left today.`}
      </span>
      <span className="text-muted">{out ? "They reset tomorrow, or subscribe to keep searching now." : "3 results per search."}</span>
      <Link href="/upgrade" className="focus-ring ml-auto shrink-0 rounded-lg bg-brand px-3 py-1.5 text-[12.5px] font-semibold text-brand-contrast hover:bg-brand-hover">
        {out ? "Subscribe" : "Unlock everything"}
      </Link>
    </div>
  );
}
