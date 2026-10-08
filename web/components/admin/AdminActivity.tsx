"use client";
import { useMemo, useState } from "react";
import { Breakdown, Card, DayBars, Stat, ago, eventLabel, type Insights, type Person, type RecentEvent } from "./shared";

function detail(r: RecentEvent): string {
  const m = r.meta || {};
  if (r.type === "search") return m.q ? `“${m.q}”` : "(browse)";
  if (r.type === "job_apply" || r.type === "job_open") return [m.title, m.company].filter(Boolean).join(" · ") || m.source || "";
  if (r.type === "filter") return Object.values(m).join(", ");
  if (r.type === "circular_open") return m.type || "";
  if (r.type === "cv_download") return m.template || "";
  if (r.type === "profile_save") return m.emailAlerts ? "alerts on" : "";
  return r.path || "";
}

type Who = "all" | "anon" | "member";
const WHO: { key: Who; label: string }[] = [
  { key: "all", label: "Everyone" },
  { key: "anon", label: "No account" },
  { key: "member", label: "Signed in" }
];
const matches = (who: Who, anon?: boolean) => who === "all" || (who === "anon" ? !!anon : !anon);

function PersonRow({ p }: { p: Person }) {
  const [open, setOpen] = useState(false);
  const searches = p.steps.filter((s) => s.type === "search" && s.meta?.q).map((s) => s.meta.q as string);
  const summary = searches.length ? `searched ${Array.from(new Set(searches)).slice(0, 2).map((q) => `“${q}”`).join(", ")}` : (p.steps[0]?.path || "/");
  return (
    <div className="border-b border-line last:border-b-0">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className="focus-ring flex w-full items-center gap-2 px-3 py-2.5 text-left text-[12.5px] hover:bg-surface-2">
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${p.anon ? "bg-faint" : "bg-brand"}`} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-ink">{p.who}</span>
          <span className="block truncate text-muted">{p.count} {p.count === 1 ? "action" : "actions"} · {summary}</span>
        </span>
        <span className="shrink-0 text-faint">{ago(p.last)}</span>
      </button>
      {open && (
        <ol className="space-y-1 bg-surface-2 px-3 py-2.5 text-[12px]">
          {[...p.steps].reverse().map((s) => (
            <li key={s.id} className="flex gap-2">
              <span className="w-14 shrink-0 tabular-nums text-faint">{new Date(s.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
              <span className="shrink-0 font-semibold text-ink">{eventLabel(s.type)}</span>
              <span className="min-w-0 truncate text-muted">{detail(s)}</span>
            </li>
          ))}
          {p.count > p.steps.length && <li className="text-faint">Showing the latest {p.steps.length} of {p.count} actions.</li>}
        </ol>
      )}
    </div>
  );
}

// What people are doing: per-visitor journeys, actions, most-visited pages, and a live feed.
export function AdminActivity({ insights }: { insights: Insights | null }) {
  const [who, setWho] = useState<Who>("all");
  const people = useMemo(() => (insights?.people ?? []).filter((p) => matches(who, p.anon)), [insights, who]);
  const feed = useMemo(() => (insights?.recent ?? []).filter((r) => matches(who, r.anon)).slice(0, 80), [insights, who]);
  if (!insights) return <p className="rounded-lg bg-surface-2 px-3 py-2.5 text-[12.5px] text-muted">Activity data isn’t available right now.</p>;
  const { stats } = insights;
  const anonPeople = (insights.people ?? []).filter((p) => p.anon).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[15px] font-bold text-ink">Activity</h2>
        <div className="ml-auto flex rounded-lg border border-line bg-surface p-0.5">
          {WHO.map((w) => (
            <button key={w.key} onClick={() => setWho(w.key)} aria-pressed={who === w.key}
              className={`focus-ring rounded-md px-2.5 py-1 text-[12px] font-semibold ${who === w.key ? "bg-ink text-white" : "text-muted hover:text-ink"}`}>
              {w.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Actions (24h)" value={stats.events.d1} />
        <Stat label="Actions (7d)" value={stats.events.d7} />
        <Stat label="Actions (all time)" value={stats.events.total} sub="kept for 90 days" />
      </div>

      <Card title="Recent visitors" desc={`What each person did, newest first. People without an account appear as “Visitor” plus a short code for their browser (${anonPeople} in this list). Tap one to see their steps.`}>
        <div className="max-h-[460px] overflow-y-auto rounded-lg border border-line">
          {people.length === 0 && <p className="px-3 py-3 text-[12.5px] text-faint">Nobody yet.</p>}
          {people.map((p) => <PersonRow key={p.key} p={p} />)}
        </div>
      </Card>

      <Card title="Actions per day" desc="Every tracked action, last 30 days.">
        <DayBars data={stats.daily.map((d) => ({ day: d.day, value: d.events }))} />
      </Card>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card title="By action" desc="Last 7 days, everyone."><Breakdown rows={stats.by_type} labelFor={eventLabel} /></Card>
        <Card title="Most visited pages" desc="Page views, last 7 days, everyone."><Breakdown rows={stats.top_pages} /></Card>
      </div>

      <Card title="Recent activity" desc="Newest first.">
        <div className="max-h-[420px] overflow-y-auto rounded-lg border border-line">
          {feed.length === 0 && <p className="px-3 py-3 text-[12.5px] text-faint">Nothing yet.</p>}
          {feed.map((r) => (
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
