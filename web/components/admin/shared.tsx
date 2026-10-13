"use client";
import { supabase } from "../../lib/supabase";

// Small building blocks shared by the admin panel sections.

export async function authToken(): Promise<string> {
  if (!supabase) return "";
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? "";
}

/** fetch() with the admin's bearer token attached. */
export async function adminFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${await authToken()}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return fetch(url, { ...init, headers });
}

export type Tri = { d1: number; d7: number; d30: number };
export type AudienceStats = {
  visitors: Tri;
  pageviews: Tri;
  active_users: Tri;
  signups: Tri & { total: number };
  events: { total: number; d1: number; d7: number };
  daily: { day: string; visitors: number; pageviews: number; events: number; signups: number }[];
  by_type: { key: string; count: number }[];
  top_pages: { key: string; count: number }[];
};
export type RecentEvent = { id: number; type: string; path: string | null; meta: any; created_at: string; who: string; anon?: boolean };
export type Person = { key: string; who: string; anon: boolean; first: string; last: string; count: number; steps: RecentEvent[] };
export type LiveStats = { minutes: number; visitors: number; users: number; pages: { key: string; count: number }[] };
export type Insights = { stats: AudienceStats; live?: LiveStats | null; recent: RecentEvent[]; people?: Person[] };

export const EVENT_LABELS: Record<string, string> = {
  page_view: "Page view", search: "Search", job_open: "Job opened", job_apply: "Apply clicked",
  job_save: "Job saved", cv_download: "CV downloaded", cv_ai: "CV AI used", circular_open: "Circular opened",
  signin: "Sign in", signup: "Sign up", profile_save: "Profile saved", alerts_toggle: "Alerts toggled", filter: "Filter used", upgrade_view: "Viewed plans", payment_request: "Sent payment", refer_view: "Viewed refer page", refer_share: "Shared referral link"
};
export const eventLabel = (t: string) => EVENT_LABELS[t] ?? t;

export function ago(iso: string | null): string {
  if (!iso) return "never";
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function Stat({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <div className="rounded-[14px] border border-line bg-surface p-4">
      <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-faint">{label}</div>
      <div className="mt-1 text-[26px] font-extrabold leading-none tracking-[-0.02em] text-ink">{typeof value === "number" ? value.toLocaleString() : value}</div>
      {sub && <div className="mt-1.5 text-[11.5px] text-muted">{sub}</div>}
    </div>
  );
}

export function Card({ title, desc, action, children }: { title: string; desc?: string; action?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section className="rounded-[14px] border border-line bg-surface p-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[13.5px] font-bold text-ink">{title}</h2>
          {desc && <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{desc}</p>}
        </div>
        {action}
      </div>
      {children && <div className="mt-3">{children}</div>}
    </section>
  );
}

export function Breakdown({ rows, labelFor, empty = "Nothing yet." }: { rows: { key: string; count: number }[]; labelFor?: (k: string) => string; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  if (rows.length === 0) return <p className="text-[12.5px] text-faint">{empty}</p>;
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div key={r.key} className="flex items-center gap-2">
          <span className="w-28 shrink-0 truncate text-[12.5px] text-muted sm:w-36" title={r.key}>{labelFor ? labelFor(r.key) : r.key}</span>
          <span className="min-w-0 flex-1">
            <span className="block h-2 rounded-full bg-brand" style={{ width: `${Math.max(4, (r.count / max) * 100)}%` }} />
          </span>
          <span className="w-10 shrink-0 text-right text-[12.5px] font-semibold tabular-nums text-ink">{r.count.toLocaleString()}</span>
        </div>
      ))}
    </div>
  );
}

/** One bar per day; labels thin out so 30 days still fits on a phone. */
export function DayBars({ data, color = "bg-brand" }: { data: { day: string; value: number }[]; color?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const every = data.length > 16 ? 5 : data.length > 8 ? 2 : 1;
  return (
    <div>
      <div className="flex items-end gap-[3px]" style={{ height: 72 }}>
        {data.map((d) => (
          <div key={d.day} className="group relative flex h-full min-w-0 flex-1 items-end" title={`${d.day}: ${d.value}`}>
            <div className={`w-full rounded-t ${d.value ? color : "bg-line"}`} style={{ height: d.value ? `${Math.max(6, (d.value / max) * 100)}%` : 2 }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-[3px]">
        {data.map((d, i) => (
          <span key={d.day} className="min-w-0 flex-1 text-center text-[9px] leading-none text-faint">
            {(data.length - 1 - i) % every === 0 ? d.day.slice(3) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
