"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { SpinnerIcon } from "./icons";

type Recent = { id: number; type: string; path: string | null; meta: any; created_at: string; who: string };
type Data = {
  totals: { allTime: number; last24h: number; last7d: number };
  activeUsers: { last24h: number; last7d: number };
  byType: { key: string; count: number }[];
  daily: { day: string; count: number }[];
  recent: Recent[];
};

async function token(): Promise<string> {
  if (!supabase) return "";
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? "";
}

function ago(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function metaSummary(r: Recent): string {
  const m = r.meta || {};
  if (r.type === "search") return m.q ? `“${m.q}”` : "(browse)";
  if (r.type === "job_apply" || r.type === "job_open") return m.source || "";
  if (r.type === "circular_open") return m.type || "";
  if (r.type === "cv_download") return m.template || "";
  if (r.type === "profile_save") return m.emailAlerts ? "alerts on" : "";
  return r.path || "";
}

const LABELS: Record<string, string> = {
  page_view: "Page view", search: "Search", job_open: "Job opened", job_apply: "Apply clicked",
  job_save: "Job saved", cv_download: "CV downloaded", cv_ai: "CV AI used", circular_open: "Circular opened",
  signin: "Sign in", signup: "Sign up", profile_save: "Profile saved", alerts_toggle: "Alerts toggled"
};
const label = (t: string) => LABELS[t] ?? t;

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[12px] border border-line bg-bg p-3">
      <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-faint">{label}</div>
      <div className="mt-1 text-[22px] font-extrabold tracking-[-0.02em] text-ink">{value.toLocaleString()}</div>
    </div>
  );
}

export function AdminActivity() {
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setErr(null);
    try {
      const res = await fetch("/api/admin/events", { headers: { Authorization: `Bearer ${await token()}` } });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "Failed to load activity");
      setData(j);
    } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const maxDaily = data ? Math.max(1, ...data.daily.map((d) => d.count)) : 1;

  return (
    <div className="mt-4 rounded-[14px] border border-line bg-surface p-4">
      <div className="flex items-center gap-2">
        <span className="text-[13px] font-bold text-ink">User activity</span>
        <button onClick={load} className="focus-ring rounded-lg border border-line px-2.5 py-1 text-[11.5px] font-semibold text-ink hover:bg-surface-2">Refresh</button>
        {loading && <SpinnerIcon size={13} className="animate-spin text-muted" />}
      </div>

      {err && <p className="mt-2 rounded-lg bg-danger/10 px-3 py-2 text-[12.5px] text-danger">{err}</p>}

      {data && (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Tile label="Events 24h" value={data.totals.last24h} />
            <Tile label="Events 7d" value={data.totals.last7d} />
            <Tile label="Active users 24h" value={data.activeUsers.last24h} />
            <Tile label="Active users 7d" value={data.activeUsers.last7d} />
          </div>

          {/* 14-day activity */}
          <div className="mt-4">
            <div className="text-[11.5px] font-semibold text-muted">Last 14 days</div>
            <div className="mt-2 flex items-end gap-1.5" style={{ height: 64 }}>
              {data.daily.map((d) => (
                <div key={d.day} className="flex flex-1 flex-col items-center justify-end" title={`${d.day}: ${d.count}`}>
                  <div className="w-full rounded-t bg-brand/80" style={{ height: `${Math.max(2, (d.count / maxDaily) * 56)}px` }} />
                  <span className="mt-1 text-[8.5px] text-faint">{d.day.slice(3)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {/* By type */}
            <div>
              <div className="text-[11.5px] font-semibold text-muted">By action (7 days)</div>
              <div className="mt-2 space-y-1.5">
                {data.byType.length === 0 && <p className="text-[12.5px] text-faint">No activity yet.</p>}
                {data.byType.map((r) => {
                  const max = Math.max(1, ...data.byType.map((x) => x.count));
                  return (
                    <div key={r.key} className="flex items-center gap-2">
                      <span className="w-28 shrink-0 truncate text-[12px] text-muted">{label(r.key)}</span>
                      <span className="h-2 rounded-full bg-brand" style={{ width: `${Math.max(6, (r.count / max) * 100)}%` }} />
                      <span className="ml-auto text-[12px] font-semibold text-ink">{r.count}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent feed */}
            <div>
              <div className="text-[11.5px] font-semibold text-muted">Recent activity</div>
              <div className="mt-2 max-h-[320px] overflow-y-auto rounded-lg border border-line">
                {data.recent.length === 0 && <p className="px-3 py-3 text-[12.5px] text-faint">Nothing yet.</p>}
                {data.recent.map((r) => (
                  <div key={r.id} className="flex items-center gap-2 border-b border-line px-3 py-2 text-[12px] last:border-b-0">
                    <span className="font-semibold text-ink">{label(r.type)}</span>
                    {metaSummary(r) && <span className="truncate text-muted">{metaSummary(r)}</span>}
                    <span className="ml-auto shrink-0 text-faint">{r.who === "anon" ? "anon" : r.who}</span>
                    <span className="shrink-0 text-faint">· {ago(r.created_at)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
