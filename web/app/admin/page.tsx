"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../lib/auth";
import { LogoMark } from "../../components/Logo";
import { AdminAI } from "../../components/AdminAI";
import { AdminOverview } from "../../components/admin/AdminOverview";
import { AdminSubscriptions } from "../../components/admin/AdminSubscriptions";
import { AdminReferrals } from "../../components/admin/AdminReferrals";
import { AdminUsers } from "../../components/admin/AdminUsers";
import { AdminActivity } from "../../components/admin/AdminActivity";
import { adminFetch, Breakdown, Card, Stat, type Insights } from "../../components/admin/shared";
import { SpinnerIcon, AlertIcon, LogOutIcon } from "../../components/icons";

type Metrics = {
  counts: { users: number; profiles: number; savedJobs: number; circulars: number; circularsNew24h: number };
  circularsByType: Array<{ key: string; count: number }>;
  circularsBySource: Array<{ key: string; count: number }>;
  email: { configured: boolean; optedIn: number };
};

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "users", label: "Users" },
  { key: "subscriptions", label: "Subscriptions" },
  { key: "referrals", label: "Referrals" },
  { key: "activity", label: "Activity" },
  { key: "circulars", label: "Circulars" },
  { key: "email", label: "Email" },
  { key: "ai", label: "AI" }
] as const;
type Tab = (typeof TABS)[number]["key"];
const isTab = (v: string): v is Tab => TABS.some((t) => t.key === v);

export default function AdminPage() {
  const { user, ready, signIn, signOut } = useAuth();
  const [state, setState] = useState<"loading" | "forbidden" | "error" | "ok">("loading");
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [insights, setInsights] = useState<Insights | null>(null);
  const [refreshedAt, setRefreshedAt] = useState<number>(Date.now());
  const [errMsg, setErrMsg] = useState("");
  const [tab, setTab] = useState<Tab>("overview");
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

  // The public site reserves space for its bottom nav on phones; the admin panel has none.
  useEffect(() => {
    const prev = document.body.style.paddingBottom;
    document.body.style.paddingBottom = "0px";
    return () => { document.body.style.paddingBottom = prev; };
  }, []);

  // Keep the open section in the URL (#users) so refresh and back/forward work.
  useEffect(() => {
    const read = () => { const h = window.location.hash.slice(1); if (isTab(h)) setTab(h); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const go = (t: Tab) => { setTab(t); history.replaceState(null, "", `#${t}`); window.scrollTo({ top: 0 }); };

  const load = useCallback(async () => {
    setState("loading");
    const res = await adminFetch("/api/admin/metrics");
    if (res.status === 403) return setState("forbidden");
    if (!res.ok) { setErrMsg((await res.json().catch(() => ({})))?.error || `HTTP ${res.status}`); return setState("error"); }
    setMetrics(await res.json());
    setState("ok");
    // Audience/activity is secondary: if it fails the rest of the panel still works.
    try {
      const ev = await adminFetch("/api/admin/events");
      setInsights(ev.ok ? await ev.json() : null); setRefreshedAt(Date.now());
    } catch { setInsights(null); }
  }, []);

  useEffect(() => { if (ready && user) load(); }, [ready, user, load]);

  // Keep audience numbers live: refresh quietly while the panel is open and visible.
  useEffect(() => {
    if (state !== "ok") return;
    const id = setInterval(async () => {
      if (document.hidden) return;
      try {
        const [ev, me] = await Promise.all([adminFetch("/api/admin/events"), adminFetch("/api/admin/metrics")]);
        if (ev.ok) { setInsights(await ev.json()); setRefreshedAt(Date.now()); }
        if (me.ok) setMetrics(await me.json());   // totals (registered users, profiles…) stay current too
      } catch { /* keep the last numbers */ }
    }, 20000);
    return () => clearInterval(id);
  }, [state]);

  const doLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setAuthErr(null);
    const r = await signIn(email, password);
    setBusy(false);
    if (r.error) setAuthErr(r.error);
  };

  const runCron = async () => {
    setRunning(true); setRunMsg(null);
    const res = await adminFetch("/api/admin/run-circulars", { method: "POST" });
    const j = await res.json().catch(() => ({}));
    setRunning(false);
    setRunMsg(res.ok ? `Collected ${j.fetched}, pruned ${j.pruned}.` : (j.error || "Failed"));
    if (res.ok) load();
  };

  const sendTest = async () => {
    setTesting(true); setTestMsg(null);
    const res = await adminFetch("/api/admin/send-test", { method: "POST", body: JSON.stringify({ to: testTo.trim() }) });
    const j = await res.json().catch(() => ({}));
    setTesting(false);
    setTestMsg(res.ok ? `Sent a test email to ${j.to}.` : (j.error || "Failed"));
  };

  const runAlerts = async () => {
    setRunningAlerts(true); setAlertsMsg(null);
    const res = await adminFetch("/api/admin/run-alerts", { method: "POST" });
    const j = await res.json().catch(() => ({}));
    setRunningAlerts(false);
    if (!res.ok) setAlertsMsg(j.error || "Failed");
    else if (j.reason === "email_not_configured") setAlertsMsg("Email isn’t configured yet.");
    else setAlertsMsg(`Matched ${j.optedIn} opted-in user(s); emailed ${j.emailed} (${j.items} item(s)).`);
  };

  const header = (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-2.5 px-4 sm:px-6">
        <LogoMark size={26} />
        <span className="text-[16px] font-extrabold tracking-[-0.02em] text-ink">Sandhan</span>
        <span className="rounded-md bg-ink px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">Admin</span>
        {user && (
          <button onClick={signOut} className="focus-ring ml-auto inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[13px] font-semibold text-ink hover:bg-surface-2">
            <LogOutIcon size={15} /> <span className="hidden sm:inline">Sign out</span>
          </button>
        )}
      </div>
      {state === "ok" && (
        <nav className="mx-auto max-w-5xl overflow-x-auto px-2 sm:px-4" aria-label="Admin sections">
          <div className="flex min-w-max gap-1">
            {TABS.map((t) => (
              <button key={t.key} onClick={() => go(t.key)} aria-current={tab === t.key ? "page" : undefined}
                className={`focus-ring relative shrink-0 rounded-t-lg px-3.5 py-2.5 text-[13.5px] transition-colors ${tab === t.key ? "font-bold text-ink" : "font-medium text-muted hover:text-ink"}`}>
                {t.label}
                {tab === t.key && <span className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-full bg-brand" aria-hidden />}
              </button>
            ))}
          </div>
        </nav>
      )}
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

  const input = "focus-ring w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink outline-none focus:border-brand";

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      {header}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 sm:px-6 sm:py-6">
        {(state === "loading" || !ready) && (
          <div className="mt-8 flex items-center gap-2 text-[13px] text-muted"><SpinnerIcon size={16} className="animate-spin" /> Loading…</div>
        )}

        {state === "forbidden" && (
          <div className="mt-6 flex flex-col items-center rounded-[14px] border border-line bg-surface px-6 py-14 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-danger/12 text-danger"><AlertIcon size={22} /></div>
            <p className="mt-3 text-[14px] font-semibold text-ink">Not authorized</p>
            <p className="mt-1 break-all text-[13px] text-muted">You’re signed in as {user?.email}, which isn’t an admin account.</p>
            <button onClick={signOut} className="focus-ring mt-4 rounded-lg border border-line px-4 py-2 text-[13px] font-semibold text-ink hover:bg-surface-2">Sign out</button>
          </div>
        )}

        {state === "error" && <p className="mt-6 rounded-lg bg-danger/10 px-3 py-2 text-[13px] text-danger">{errMsg}</p>}

        {state === "ok" && metrics && (
          <>
            {tab === "overview" && <AdminOverview stats={insights?.stats ?? null} live={insights?.live ?? null} refreshedAt={refreshedAt} counts={metrics.counts} emailOptedIn={metrics.email.optedIn} />}

            {tab === "users" && <AdminUsers />}

            {tab === "subscriptions" && <AdminSubscriptions />}

            {tab === "referrals" && <AdminReferrals />}

            {tab === "activity" && <AdminActivity insights={insights} />}

            {tab === "circulars" && (
              <div className="space-y-4">
                <h2 className="text-[15px] font-bold text-ink">Circulars</h2>
                <div className="grid grid-cols-2 gap-3">
                  <Stat label="Circulars" value={metrics.counts.circulars} />
                  <Stat label="New (24h)" value={metrics.counts.circularsNew24h} />
                </div>
                <Card title="Collection" desc="Fetch the latest circulars now. This also runs automatically once a day."
                  action={
                    <button onClick={runCron} disabled={running} className="focus-ring inline-flex w-full items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2 text-[13px] font-semibold text-white hover:opacity-85 disabled:opacity-60 sm:w-auto">
                      {running && <SpinnerIcon size={15} className="animate-spin" />} Run now
                    </button>
                  }>
                  {runMsg && <p className="text-[12.5px] text-muted">{runMsg}</p>}
                </Card>
                <div className="grid gap-3 lg:grid-cols-2">
                  <Card title="By type"><Breakdown rows={metrics.circularsByType} /></Card>
                  <Card title="By source"><Breakdown rows={metrics.circularsBySource} /></Card>
                </div>
              </div>
            )}

            {tab === "email" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[15px] font-bold text-ink">Email alerts</h2>
                  {metrics.email.configured
                    ? <span className="rounded-md bg-success-soft px-2 py-0.5 text-[11px] font-bold text-success">Gmail connected</span>
                    : <span className="rounded-md bg-danger/10 px-2 py-0.5 text-[11px] font-bold text-danger">Not configured</span>}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Stat label="Opted in" value={metrics.email.optedIn} sub="users with alerts on" />
                  <Stat label="Sender" value={metrics.email.configured ? "Ready" : "Off"} />
                </div>
                {!metrics.email.configured && (
                  <p className="rounded-lg bg-surface-2 px-3 py-2.5 text-[12.5px] leading-5 text-muted">
                    To enable, set <code className="font-mono text-[11.5px] text-ink">GMAIL_USER</code> (the full Gmail address) and{" "}
                    <code className="font-mono text-[11.5px] text-ink">GMAIL_APP_PASSWORD</code> (a Google “App password”) in your Vercel project env, then redeploy.
                  </p>
                )}
                <Card title="Send a test email" desc="Checks that delivery works. Leave the address blank to send to yourself.">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input value={testTo} onChange={(e) => setTestTo(e.target.value)} type="email" placeholder="recipient@example.com" className={`${input} sm:max-w-xs`} />
                    <button onClick={sendTest} disabled={testing || !metrics.email.configured} className="focus-ring inline-flex items-center justify-center gap-2 rounded-lg border border-line px-4 py-2 text-[13px] font-semibold text-ink hover:bg-surface-2 disabled:opacity-50">
                      {testing && <SpinnerIcon size={14} className="animate-spin" />} Send test
                    </button>
                  </div>
                  {testMsg && <p className="mt-2 text-[12.5px] text-muted">{testMsg}</p>}
                </Card>
                <Card title="Circular alerts" desc="Emails opted-in users whose profile matches recent circulars. Runs daily; job alerts fire when a signed-in user searches."
                  action={
                    <button onClick={runAlerts} disabled={runningAlerts || !metrics.email.configured} className="focus-ring inline-flex w-full items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2 text-[13px] font-semibold text-white hover:opacity-85 disabled:opacity-50 sm:w-auto">
                      {runningAlerts && <SpinnerIcon size={14} className="animate-spin" />} Run now
                    </button>
                  }>
                  {alertsMsg && <p className="text-[12.5px] text-muted">{alertsMsg}</p>}
                </Card>
              </div>
            )}

            {tab === "ai" && <AdminAI />}
          </>
        )}
      </main>
    </div>
  );
}
