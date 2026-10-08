"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../lib/auth";
import { supabase } from "../../lib/supabase";
import { LogoMark } from "../../components/Logo";
import { AdminAI } from "../../components/AdminAI";
import { AdminActivity } from "../../components/AdminActivity";
import { SpinnerIcon, AlertIcon, LogOutIcon } from "../../components/icons";

type Metrics = {
  counts: { users: number; profiles: number; savedJobs: number; circulars: number; circularsNew24h: number };
  circularsByType: Array<{ key: string; count: number }>;
  circularsBySource: Array<{ key: string; count: number }>;
  users: Array<{ id: string; email: string; created_at: string; last_sign_in_at: string | null; confirmed: boolean }>;
  email: { configured: boolean; optedIn: number };
};

async function authToken(): Promise<string> {
  if (!supabase) return "";
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? "";
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-[14px] border border-line bg-surface p-4">
      <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-faint">{label}</div>
      <div className="mt-1 text-[26px] font-extrabold tracking-[-0.02em] text-ink">{value}</div>
    </div>
  );
}

function Breakdown({ title, rows }: { title: string; rows: Array<{ key: string; count: number }> }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="rounded-[14px] border border-line bg-surface p-4">
      <div className="text-[13px] font-bold text-ink">{title}</div>
      <div className="mt-3 space-y-2">
        {rows.map((r) => (
          <div key={r.key} className="flex items-center gap-2">
            <span className="w-28 shrink-0 truncate text-[12.5px] text-muted">{r.key}</span>
            <span className="h-2 rounded-full bg-brand" style={{ width: `${Math.max(6, (r.count / max) * 100)}%` }} />
            <span className="ml-auto text-[12.5px] font-semibold text-ink">{r.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AdminPage() {
  const { user, ready, signIn, signOut } = useAuth();
  const [state, setState] = useState<"loading" | "forbidden" | "error" | "ok">("loading");
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [errMsg, setErrMsg] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [running, setRunning] = useState(false);
  const [runMsg, setRunMsg] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testMsg, setTestMsg] = useState<string | null>(null);
  const [testTo, setTestTo] = useState("");
  const [runningAlerts, setRunningAlerts] = useState(false);
  const [alertsMsg, setAlertsMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState("loading");
    const res = await fetch("/api/admin/metrics", { headers: { Authorization: `Bearer ${await authToken()}` } });
    if (res.status === 403) return setState("forbidden");
    if (!res.ok) { setErrMsg((await res.json().catch(() => ({})))?.error || `HTTP ${res.status}`); return setState("error"); }
    setMetrics(await res.json());
    setState("ok");
  }, []);

  useEffect(() => { if (ready && user) load(); }, [ready, user, load]);

  const doLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setAuthErr(null);
    const r = await signIn(email, password);
    setBusy(false);
    if (r.error) setAuthErr(r.error);
  };

  const runCron = async () => {
    setRunning(true); setRunMsg(null);
    const res = await fetch("/api/admin/run-circulars", { method: "POST", headers: { Authorization: `Bearer ${await authToken()}` } });
    const j = await res.json().catch(() => ({}));
    setRunning(false);
    setRunMsg(res.ok ? `Collected ${j.fetched}, pruned ${j.pruned}.` : (j.error || "Failed"));
    if (res.ok) load();
  };

  const sendTest = async () => {
    setTesting(true); setTestMsg(null);
    const res = await fetch("/api/admin/send-test", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${await authToken()}` },
      body: JSON.stringify({ to: testTo.trim() })
    });
    const j = await res.json().catch(() => ({}));
    setTesting(false);
    setTestMsg(res.ok ? `Sent a test email to ${j.to}.` : (j.error || "Failed"));
  };

  const runAlerts = async () => {
    setRunningAlerts(true); setAlertsMsg(null);
    const res = await fetch("/api/admin/run-alerts", { method: "POST", headers: { Authorization: `Bearer ${await authToken()}` } });
    const j = await res.json().catch(() => ({}));
    setRunningAlerts(false);
    if (!res.ok) setAlertsMsg(j.error || "Failed");
    else if (j.reason === "email_not_configured") setAlertsMsg("Email isn’t configured yet.");
    else setAlertsMsg(`Matched ${j.optedIn} opted-in user(s); emailed ${j.emailed} (${j.items} item(s)).`);
  };

  const header = (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="mx-auto flex h-16 max-w-5xl items-center gap-2.5 px-4 sm:px-6">
        <LogoMark size={26} />
        <span className="text-[16px] font-extrabold tracking-[-0.02em] text-ink">Sandhan</span>
        <span className="rounded-md bg-ink px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">Admin</span>
        {user && (
          <button onClick={signOut} className="focus-ring ml-auto inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[13px] font-semibold text-ink hover:bg-surface-2">
            <LogOutIcon size={15} /> Sign out
          </button>
        )}
      </div>
    </header>
  );

  // Not signed in → login
  if (ready && !user) {
    return (
      <div className="flex min-h-screen flex-col bg-bg">
        {header}
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-10">
          <h1 className="text-[20px] font-extrabold tracking-[-0.02em] text-ink">Admin sign in</h1>
          <p className="mt-1 text-[13px] text-muted">Restricted to authorized administrators.</p>
          <form className="mt-5 space-y-3" onSubmit={doLogin}>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Admin email"
              className="focus-ring w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-[14px] text-ink outline-none focus:border-brand" />
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password"
              className="focus-ring w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-[14px] text-ink outline-none focus:border-brand" />
            {authErr && <p className="rounded-lg bg-danger/10 px-3 py-2 text-[12.5px] text-danger">{authErr}</p>}
            <button disabled={busy} className="focus-ring flex w-full items-center justify-center gap-2 rounded-lg bg-brand py-2.5 text-[14px] font-semibold text-brand-contrast hover:bg-brand-hover disabled:opacity-60">
              {busy && <SpinnerIcon size={15} className="animate-spin" />} Sign in
            </button>
          </form>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      {header}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-7 sm:px-6">
        <div className="flex items-center gap-3">
          <h1 className="text-[22px] font-extrabold tracking-[-0.02em] text-ink">Dashboard</h1>
          {state === "ok" && (
            <button onClick={load} className="focus-ring rounded-lg border border-line px-3 py-1.5 text-[12.5px] font-semibold text-ink hover:bg-surface-2">Refresh</button>
          )}
        </div>

        {(state === "loading" || !ready) && (
          <div className="mt-8 flex items-center gap-2 text-[13px] text-muted"><SpinnerIcon size={16} className="animate-spin" /> Loading…</div>
        )}

        {state === "forbidden" && (
          <div className="mt-6 flex flex-col items-center rounded-[14px] border border-line bg-surface px-6 py-14 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-danger/12 text-danger"><AlertIcon size={22} /></div>
            <p className="mt-3 text-[14px] font-semibold text-ink">Not authorized</p>
            <p className="mt-1 text-[13px] text-muted">You’re signed in as {user?.email}, which isn’t an admin account.</p>
            <button onClick={signOut} className="focus-ring mt-4 rounded-lg border border-line px-4 py-2 text-[13px] font-semibold text-ink hover:bg-surface-2">Sign out</button>
          </div>
        )}

        {state === "error" && <p className="mt-6 rounded-lg bg-danger/10 px-3 py-2 text-[13px] text-danger">{errMsg}</p>}

        {state === "ok" && metrics && (
          <>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <Stat label="Users" value={metrics.counts.users} />
              <Stat label="Profiles" value={metrics.counts.profiles} />
              <Stat label="Saved jobs" value={metrics.counts.savedJobs} />
              <Stat label="Circulars" value={metrics.counts.circulars} />
              <Stat label="New circulars (24h)" value={metrics.counts.circularsNew24h} />
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Breakdown title="Circulars by type" rows={metrics.circularsByType} />
              <Breakdown title="Circulars by source" rows={metrics.circularsBySource} />
            </div>

            <div className="mt-4 rounded-[14px] border border-line bg-surface p-4">
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <div className="text-[13px] font-bold text-ink">Circular collection</div>
                  <div className="text-[12.5px] text-muted">Fetch the latest circulars now (also runs daily automatically).</div>
                </div>
                <button onClick={runCron} disabled={running} className="focus-ring ml-auto inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2 text-[13.5px] font-semibold text-white hover:opacity-85 disabled:opacity-60">
                  {running && <SpinnerIcon size={15} className="animate-spin" />} Run now
                </button>
              </div>
              {runMsg && <p className="mt-2 text-[12.5px] text-muted">{runMsg}</p>}
            </div>

            <div className="mt-4 overflow-hidden rounded-[14px] border border-line bg-surface">
              <div className="border-b border-line px-4 py-3 text-[13px] font-bold text-ink">Users ({metrics.counts.users})</div>
              <div className="max-h-[420px] overflow-y-auto">
                {metrics.users.map((u) => (
                  <div key={u.id} className="flex items-center gap-3 border-b border-line px-4 py-2.5 text-[12.5px] last:border-b-0">
                    <span className="min-w-0 flex-1 truncate font-medium text-ink">{u.email}</span>
                    {!u.confirmed && <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[10.5px] font-semibold text-muted">unconfirmed</span>}
                    <span className="shrink-0 text-faint">{new Date(u.created_at).toLocaleDateString()}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 rounded-[14px] border border-line bg-surface p-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-bold text-ink">Email alerts</span>
                    {metrics.email.configured ? (
                      <span className="rounded-md bg-success-soft px-2 py-0.5 text-[11px] font-bold text-success">Gmail connected</span>
                    ) : (
                      <span className="rounded-md bg-danger/10 px-2 py-0.5 text-[11px] font-bold text-danger">Not configured</span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[12.5px] text-muted">
                    {metrics.email.optedIn} user(s) opted in. Job alerts fire when a signed-in user searches; circular alerts run daily.
                  </div>
                </div>
                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <input
                    value={testTo}
                    onChange={(e) => setTestTo(e.target.value)}
                    type="email"
                    placeholder="test recipient (blank = you)"
                    className="focus-ring w-[220px] rounded-lg border border-line bg-surface px-3 py-2 text-[12.5px] text-ink outline-none focus:border-brand"
                  />
                  <button onClick={sendTest} disabled={testing || !metrics.email.configured} className="focus-ring inline-flex items-center gap-2 rounded-lg border border-line px-4 py-2 text-[13px] font-semibold text-ink hover:bg-surface-2 disabled:opacity-50">
                    {testing && <SpinnerIcon size={14} className="animate-spin" />} Send test email
                  </button>
                  <button onClick={runAlerts} disabled={runningAlerts || !metrics.email.configured} className="focus-ring inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2 text-[13px] font-semibold text-white hover:opacity-85 disabled:opacity-50">
                    {runningAlerts && <SpinnerIcon size={14} className="animate-spin" />} Run circular alerts now
                  </button>
                </div>
              </div>
              {(testMsg || alertsMsg) && (
                <p className="mt-2 text-[12.5px] text-muted">{testMsg || alertsMsg}</p>
              )}
              {!metrics.email.configured && (
                <p className="mt-2 rounded-lg bg-surface-2 px-3 py-2 text-[12px] leading-5 text-muted">
                  To enable, set <code className="font-mono text-[11.5px] text-ink">GMAIL_USER</code> (the full Gmail address) and{" "}
                  <code className="font-mono text-[11.5px] text-ink">GMAIL_APP_PASSWORD</code> (a Google “App password”) in your Vercel project env, then redeploy.
                </p>
              )}
            </div>

            <AdminActivity />
            <AdminAI />
          </>
        )}
      </main>
    </div>
  );
}
