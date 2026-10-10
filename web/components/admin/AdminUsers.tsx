"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SpinnerIcon, SearchIcon, ChevronDownIcon } from "../icons";
import { adminFetch, ago, eventLabel } from "./shared";
import { GrantControl, subAction } from "./AdminSubscriptions";

type U = {
  id: string; email: string; created_at: string; last_sign_in_at: string | null;
  confirmed: boolean; suspended: boolean; is_admin: boolean;
  name: string; headline: string; has_profile: boolean; email_alerts: boolean;
  saved: number; has_cv: boolean; last_active: string | null; events: number;
  region: "bd" | "ph"; sub_expires: string | null; subscribed: boolean;
};
type Detail = {
  profile: null | { fullName: string; headline: string; location: string; experienceLevel: string; yearsExperience: string; education: string; skills: string[]; desiredTitles: string[]; emailAlerts: boolean };
  saved: number; cv_updated_at: string | null;
  events: { id: number; type: string; path: string | null; meta: any; created_at: string }[];
};
type Filter = "all" | "active" | "suspended" | "unconfirmed" | "alerts" | "ph" | "subscribed";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "active", label: "Active (7d)" },
  { key: "ph", label: "Philippines" },
  { key: "subscribed", label: "Subscribed" },
  { key: "alerts", label: "Alerts on" },
  { key: "unconfirmed", label: "Unconfirmed" },
  { key: "suspended", label: "Suspended" }
];

function Badge({ tone, children }: { tone: "ink" | "danger" | "muted" | "success" | "brand"; children: React.ReactNode }) {
  const cls = {
    ink: "bg-ink text-white", danger: "bg-danger/10 text-danger", muted: "bg-surface-2 text-muted",
    success: "bg-success-soft text-success", brand: "bg-brand-soft text-brand-ink"
  }[tone];
  return <span className={`rounded px-1.5 py-0.5 text-[10.5px] font-bold ${cls}`}>{children}</span>;
}

function eventDetail(e: Detail["events"][number]): string {
  const m = e.meta || {};
  if (e.type === "search") return m.q ? `“${m.q}”` : "(browse)";
  return m.source || m.type || m.template || e.path || "";
}

function UserPanel({ u, onChanged }: { u: U; onChanged: () => void }) {
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      const res = await adminFetch(`/api/admin/users/${u.id}`);
      const j = await res.json().catch(() => ({}));
      if (!live) return;
      if (!res.ok) setErr(j.error || "Couldn’t load this user");
      else setD(j);
    })();
    return () => { live = false; };
  }, [u.id]);

  const act = async (action: string) => {
    setBusy(action); setErr(null);
    const res = await adminFetch(`/api/admin/users/${u.id}`, { method: "PATCH", body: JSON.stringify({ action }) });
    const j = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) { setErr(j.error || "Action failed"); return; }
    onChanged();
  };
  const sub = async (body: Record<string, unknown>) => {
    setBusy("sub"); setErr(null);
    const e = await subAction(body);
    setBusy(null);
    if (e) { setErr(e); return; }
    onChanged();
  };
  const remove = async () => {
    setBusy("delete"); setErr(null);
    const res = await adminFetch(`/api/admin/users/${u.id}`, { method: "DELETE" });
    const j = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) { setErr(j.error || "Delete failed"); setConfirmDelete(false); return; }
    onChanged();
  };

  const btn = "focus-ring inline-flex items-center justify-center gap-1.5 rounded-lg border border-line px-3 py-2 text-[12.5px] font-semibold text-ink transition-colors hover:bg-surface-2 disabled:opacity-50";
  const p = d?.profile;

  return (
    <div className="border-t border-line bg-bg px-4 py-4">
      {err && <p className="mb-3 rounded-lg bg-danger/10 px-3 py-2 text-[12.5px] text-danger">{err}</p>}
      {!d && !err && <div className="flex items-center gap-2 text-[12.5px] text-muted"><SpinnerIcon size={14} className="animate-spin" /> Loading…</div>}

      {d && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-faint">Profile</div>
            {p ? (
              <dl className="mt-2 space-y-1 text-[12.5px]">
                {[["Name", p.fullName], ["Headline", p.headline], ["Location", p.location], ["Experience", [p.experienceLevel, p.yearsExperience && `${p.yearsExperience} yrs`].filter(Boolean).join(" · ")], ["Education", p.education], ["Wants", p.desiredTitles.join(", ")]]
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <div key={k} className="flex gap-2"><dt className="w-20 shrink-0 text-muted">{k}</dt><dd className="min-w-0 flex-1 break-words text-ink">{v}</dd></div>
                  ))}
                {p.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {p.skills.map((s) => <span key={s} className="rounded bg-surface-2 px-1.5 py-0.5 text-[11px] text-ink">{s}</span>)}
                  </div>
                )}
              </dl>
            ) : <p className="mt-2 text-[12.5px] text-faint">No profile filled in.</p>}
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted">
              <span>Saved jobs: <b className="text-ink">{d.saved}</b></span>
              <span>CV: <b className="text-ink">{d.cv_updated_at ? `updated ${ago(d.cv_updated_at)}` : "none"}</b></span>
              <span>Email alerts: <b className="text-ink">{p?.emailAlerts ? "on" : "off"}</b></span>
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-faint">Recent activity</div>
            <div className="mt-2 max-h-[190px] overflow-y-auto rounded-lg border border-line bg-surface">
              {d.events.length === 0 && <p className="px-3 py-2.5 text-[12.5px] text-faint">No recorded activity.</p>}
              {d.events.map((e) => (
                <div key={e.id} className="flex items-center gap-2 border-b border-line px-3 py-1.5 text-[12px] last:border-b-0">
                  <span className="shrink-0 font-semibold text-ink">{eventLabel(e.type)}</span>
                  <span className="min-w-0 flex-1 truncate text-muted">{eventDetail(e)}</span>
                  <span className="shrink-0 text-faint">{ago(e.created_at)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Version + subscription (the paid Philippines version) */}
      <div className="mt-4 border-t border-line pt-3">
        <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-faint">Version and subscription</div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-[12.5px]">
          <span className="text-muted">Version: <b className="text-ink">{u.region === "ph" ? "Philippines (paid)" : "Bangladesh (free)"}</b></span>
          <button onClick={() => sub({ action: "set_region", user_id: u.id, region: u.region === "ph" ? "bd" : "ph" })} disabled={!!busy} className={btn}>
            Move to {u.region === "ph" ? "Bangladesh (free)" : "Philippines (paid)"}
          </button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-[12.5px]">
          <span className="text-muted">
            Subscription: <b className="text-ink">{u.subscribed ? `active until ${new Date(u.sub_expires as string).toLocaleDateString()}` : u.sub_expires ? `expired ${new Date(u.sub_expires).toLocaleDateString()}` : "none"}</b>
          </span>
          <GrantControl label={u.subscribed ? "Extend" : "Give subscription"} disabled={!!busy}
            onGrant={(length) => sub({ action: "grant", user_id: u.id, ...length })} />
          {u.sub_expires && <button onClick={() => sub({ action: "cancel", user_id: u.id })} disabled={!!busy} className="focus-ring rounded-lg border border-danger/30 px-3 py-2 text-[12.5px] font-semibold text-danger hover:bg-danger/5 disabled:opacity-50">Cancel subscription</button>}
        </div>
        {u.region !== "ph" && <p className="mt-1.5 text-[11.5px] text-faint">Giving a subscription also moves the account to the Philippines version.</p>}
      </div>

      {/* Actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        {u.is_admin ? (
          <span className="text-[12.5px] text-muted">Admin accounts can’t be suspended or deleted from here.</span>
        ) : (
          <>
            {u.suspended
              ? <button onClick={() => act("unsuspend")} disabled={!!busy} className={btn}>{busy === "unsuspend" && <SpinnerIcon size={13} className="animate-spin" />} Restore access</button>
              : <button onClick={() => act("suspend")} disabled={!!busy} className={btn}>{busy === "suspend" && <SpinnerIcon size={13} className="animate-spin" />} Suspend</button>}
            {!u.confirmed && <button onClick={() => act("confirm")} disabled={!!busy} className={btn}>{busy === "confirm" && <SpinnerIcon size={13} className="animate-spin" />} Confirm email</button>}
            {u.email_alerts && <button onClick={() => act("alerts_off")} disabled={!!busy} className={btn}>{busy === "alerts_off" && <SpinnerIcon size={13} className="animate-spin" />} Turn off alerts</button>}
            <span className="ml-auto flex flex-wrap items-center gap-2">
              {!confirmDelete ? (
                <button onClick={() => setConfirmDelete(true)} disabled={!!busy} className="focus-ring rounded-lg border border-danger/30 px-3 py-2 text-[12.5px] font-semibold text-danger transition-colors hover:bg-danger/5 disabled:opacity-50">Delete user</button>
              ) : (
                <>
                  <span className="text-[12px] text-muted">Delete the account and all its data? This can’t be undone.</span>
                  <button onClick={remove} disabled={!!busy} className="focus-ring inline-flex items-center gap-1.5 rounded-lg bg-danger px-3 py-2 text-[12.5px] font-semibold text-white hover:opacity-90 disabled:opacity-60">
                    {busy === "delete" && <SpinnerIcon size={13} className="animate-spin" />} Yes, delete
                  </button>
                  <button onClick={() => setConfirmDelete(false)} className="focus-ring rounded-lg px-2.5 py-2 text-[12.5px] font-medium text-muted hover:text-ink">Cancel</button>
                </>
              )}
            </span>
          </>
        )}
      </div>
    </div>
  );
}

export function AdminUsers() {
  const [users, setUsers] = useState<U[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    setErr(null);
    const res = await adminFetch("/api/admin/users");
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { setErr(j.error || "Couldn’t load users"); return; }
    setUsers(j.users ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const weekAgo = Date.now() - 7 * 864e5;
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (users ?? []).filter((u) => {
      if (needle && !`${u.email} ${u.name} ${u.headline}`.toLowerCase().includes(needle)) return false;
      if (filter === "suspended") return u.suspended;
      if (filter === "unconfirmed") return !u.confirmed;
      if (filter === "alerts") return u.email_alerts;
      if (filter === "ph") return u.region === "ph";
      if (filter === "subscribed") return u.subscribed;
      if (filter === "active") return !!u.last_active && new Date(u.last_active).getTime() > weekAgo;
      return true;
    });
  }, [users, q, filter, weekAgo]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[15px] font-bold text-ink">Users {users && <span className="font-medium text-muted">({users.length})</span>}</h2>
        <button onClick={load} className="focus-ring ml-auto rounded-lg border border-line px-2.5 py-1.5 text-[12px] font-semibold text-ink hover:bg-surface-2">Refresh</button>
      </div>

      <div className="relative">
        <SearchIcon size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by email, name or headline"
          className="focus-ring w-full rounded-lg border border-line bg-surface py-2.5 pl-9 pr-3 text-[13.5px] text-ink outline-none placeholder:text-faint focus:border-brand" />
      </div>
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {FILTERS.map((f) => (
          <button key={f.key} onClick={() => setFilter(f.key)} aria-pressed={filter === f.key}
            className={`focus-ring shrink-0 rounded-full border px-3 py-1.5 text-[12.5px] font-medium ${filter === f.key ? "border-brand bg-brand text-brand-contrast" : "border-line text-muted hover:text-ink"}`}>
            {f.label}
          </button>
        ))}
      </div>

      {err && <p className="rounded-lg bg-danger/10 px-3 py-2 text-[12.5px] text-danger">{err}</p>}
      {!users && !err && <div className="flex items-center gap-2 py-6 text-[13px] text-muted"><SpinnerIcon size={15} className="animate-spin" /> Loading users…</div>}

      {users && (
        <div className="overflow-hidden rounded-[14px] border border-line bg-surface">
          {shown.length === 0 && <p className="px-4 py-8 text-center text-[13px] text-muted">No users match.</p>}
          {shown.map((u) => {
            const isOpen = open === u.id;
            return (
              <div key={u.id} className="border-b border-line last:border-b-0">
                <button onClick={() => setOpen(isOpen ? null : u.id)} aria-expanded={isOpen}
                  className="focus-ring flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2/60">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[13px] font-bold uppercase text-ink">{(u.name || u.email).trim()[0] || "?"}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="min-w-0 truncate text-[13.5px] font-semibold text-ink">{u.email}</span>
                      {u.is_admin && <Badge tone="ink">ADMIN</Badge>}
                      {u.region === "ph" && <Badge tone="brand">PH</Badge>}
                      {u.subscribed && <Badge tone="success">SUBSCRIBED</Badge>}
                      {u.suspended && <Badge tone="danger">SUSPENDED</Badge>}
                      {!u.confirmed && <Badge tone="muted">UNCONFIRMED</Badge>}
                    </span>
                    <span className="mt-0.5 block truncate text-[12px] text-muted">
                      {[u.name, u.headline].filter(Boolean).join(" · ") || "No profile yet"}
                    </span>
                    <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11.5px] text-faint">
                      <span>Joined {new Date(u.created_at).toLocaleDateString()}</span>
                      <span>Active {ago(u.last_active ?? u.last_sign_in_at)}</span>
                      {u.saved > 0 && <span>{u.saved} saved</span>}
                      {u.has_cv && <span>CV</span>}
                      {u.email_alerts && <span>Alerts on</span>}
                    </span>
                  </span>
                  <ChevronDownIcon size={17} className={`shrink-0 text-faint transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {isOpen && <UserPanel u={u} onChanged={() => { setOpen(null); load(); }} />}
              </div>
            );
          })}
        </div>
      )}
      <p className="text-[11.5px] leading-5 text-faint">
        Suspending blocks new sign-ins; an already-open session can keep working for up to an hour until its token expires. Deleting removes the account, profile, saved jobs, CV and activity.
      </p>
    </div>
  );
}
