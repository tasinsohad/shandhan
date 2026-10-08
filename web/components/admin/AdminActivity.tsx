"use client";
import { Breakdown, Card, DayBars, Stat, ago, eventLabel, type Insights, type RecentEvent } from "./shared";

function detail(r: RecentEvent): string {
  const m = r.meta || {};
  if (r.type === "search") return m.q ? `“${m.q}”` : "(browse)";
  if (r.type === "job_apply" || r.type === "job_open") return m.source || "";
  if (r.type === "circular_open") return m.type || "";
  if (r.type === "cv_download") return m.template || "";
  if (r.type === "profile_save") return m.emailAlerts ? "alerts on" : "";
  return r.path || "";
}

// What people are doing: actions, most-visited pages, and a live feed.
export function AdminActivity({ insights }: { insights: Insights | null }) {
  if (!insights) return <p className="rounded-lg bg-surface-2 px-3 py-2.5 text-[12.5px] text-muted">Activity data isn’t available right now.</p>;
  const { stats, recent } = insights;
  return (
    <div className="space-y-4">
      <h2 className="text-[15px] font-bold text-ink">Activity</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Actions (24h)" value={stats.events.d1} />
        <Stat label="Actions (7d)" value={stats.events.d7} />
        <Stat label="Actions (all time)" value={stats.events.total} sub="kept for 90 days" />
      </div>

      <Card title="Actions per day" desc="Every tracked action, last 30 days.">
        <DayBars data={stats.daily.map((d) => ({ day: d.day, value: d.events }))} />
      </Card>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card title="By action" desc="Last 7 days."><Breakdown rows={stats.by_type} labelFor={eventLabel} /></Card>
        <Card title="Most visited pages" desc="Page views, last 7 days."><Breakdown rows={stats.top_pages} /></Card>
      </div>

      <Card title="Recent activity" desc="Newest first.">
        <div className="max-h-[420px] overflow-y-auto rounded-lg border border-line">
          {recent.length === 0 && <p className="px-3 py-3 text-[12.5px] text-faint">Nothing yet.</p>}
          {recent.map((r) => (
            <div key={r.id} className="border-b border-line px-3 py-2 text-[12px] last:border-b-0 sm:flex sm:items-center sm:gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span className="shrink-0 font-semibold text-ink">{eventLabel(r.type)}</span>
                <span className="min-w-0 truncate text-muted">{detail(r)}</span>
              </div>
              <div className="mt-0.5 flex shrink-0 gap-2 text-faint sm:mt-0">
                <span className="min-w-0 truncate">{r.who}</span>
                <span className="shrink-0">· {ago(r.created_at)}</span>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
