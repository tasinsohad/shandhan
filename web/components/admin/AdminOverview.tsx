"use client";
import { useState } from "react";
import { Breakdown, Card, DayBars, Stat, type AudienceStats, type LiveStats } from "./shared";

type Counts = { users: number; profiles: number; savedJobs: number; circulars: number; circularsNew24h: number };
type Range = "d1" | "d7" | "d30";
const RANGES: { key: Range; label: string }[] = [
  { key: "d1", label: "24 hours" },
  { key: "d7", label: "7 days" },
  { key: "d30", label: "30 days" }
];

// Audience at a glance: who visited, who signed up, who is active.
export function AdminOverview({ stats, live, refreshedAt, counts, emailOptedIn }: { stats: AudienceStats | null; live: LiveStats | null; refreshedAt: number; counts: Counts; emailOptedIn: number }) {
  const [range, setRange] = useState<Range>("d7");
  const v = stats?.visitors[range] ?? 0;
  const s = stats?.signups[range] ?? 0;
  const conversion = stats ? `${stats.signups.total.toLocaleString()} in total${v > 0 ? ` · ${((s / v) * 100).toFixed(1)}% of visitors` : ""}` : undefined;
  const pvPer = v > 0 && stats ? `${(stats.pageviews[range] / v).toFixed(1)} pages per visitor` : undefined;
  const firstDay = stats?.daily.find((d) => d.events > 0)?.day;

  return (
    <div className="space-y-4">
      {live && (
        <section className="rounded-[14px] border border-line bg-surface p-4">
          <div className="flex flex-wrap items-start gap-x-8 gap-y-3">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.06em] text-success">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
                </span>
                Live now
              </div>
              <div className="mt-1 text-[34px] font-extrabold leading-none tracking-[-0.02em] text-ink">{live.visitors.toLocaleString()}</div>
              <div className="mt-1.5 text-[11.5px] text-muted">
                {live.visitors === 1 ? "visitor" : "visitors"} in the last {live.minutes} minutes · {live.users} signed in
              </div>
            </div>
            <div className="min-w-[200px] flex-1">
              <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.06em] text-faint">Where they are</div>
              <Breakdown rows={live.pages} empty="Nobody on the site right now." />
            </div>
          </div>
          <p className="mt-3 text-[11px] text-faint">Updates every 20 seconds · last updated {new Date(refreshedAt).toLocaleTimeString()}</p>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[15px] font-bold text-ink">Audience</h2>
        <div className="ml-auto flex rounded-lg border border-line bg-surface p-0.5">
          {RANGES.map((r) => (
            <button key={r.key} onClick={() => setRange(r.key)} aria-pressed={range === r.key}
              className={`focus-ring rounded-md px-2.5 py-1 text-[12px] font-semibold ${range === r.key ? "bg-ink text-white" : "text-muted hover:text-ink"}`}>
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {!stats ? (
        <p className="rounded-lg bg-surface-2 px-3 py-2.5 text-[12.5px] text-muted">Audience data isn’t available right now.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Visitors" value={v} sub="unique people" />
            <Stat label="Page views" value={stats.pageviews[range]} sub={pvPer} />
            <Stat label={`Sign-ups (${RANGES.find((r) => r.key === range)!.label})`} value={s} sub={conversion} />
            <Stat label="Active users" value={stats.active_users[range]} sub="signed in and used the site" />
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <Card title="Visitors per day" desc="Unique visitors, last 30 days.">
              <DayBars data={stats.daily.map((d) => ({ day: d.day, value: d.visitors }))} />
            </Card>
            <Card title="Sign-ups per day" desc="New accounts, last 30 days.">
              <DayBars data={stats.daily.map((d) => ({ day: d.day, value: d.signups }))} color="bg-success" />
            </Card>
          </div>

          <p className="text-[11.5px] leading-5 text-faint">
            A visitor is a signed-in account or, otherwise, one browser. Visits are counted from {firstDay ? `${firstDay} (when tracking was switched on)` : "when tracking was switched on"}; earlier traffic isn’t included.
            Sign-ups are counted from the start. Local development and this admin panel are excluded.
          </p>
        </>
      )}

      <h2 className="pt-1 text-[15px] font-bold text-ink">Totals</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Registered users" value={stats?.signups.total ?? counts.users} sub={stats ? `${stats.signups.d1} new in the last 24 hours` : undefined} />
        <Stat label="Profiles filled" value={counts.profiles} sub={(stats?.signups.total ?? counts.users) ? `${Math.round((counts.profiles / (stats?.signups.total ?? counts.users)) * 100)}% of users` : undefined} />
        <Stat label="Saved jobs" value={counts.savedJobs} />
        <Stat label="Email alerts on" value={emailOptedIn} sub="users opted in" />
      </div>
    </div>
  );
}
