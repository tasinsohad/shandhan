"use client";
import { useCallback, useEffect, useState } from "react";
import { SpinnerIcon } from "../icons";
import { adminFetch, ago, Card, Stat } from "./shared";

type Plan = { id: string; label: string; months: number; price: string };
type Req = { id: number; user_id: string; email: string; plan: string; reference: string; note: string | null; status: "pending" | "approved" | "rejected"; created_at: string; handled_at: string | null };
type Sub = { user_id: string; email: string; expires_at: string; plan: string | null; granted_by: string | null; active: boolean };
type Data = { requests: Req[]; subscriptions: Sub[]; settings: { plans: Plan[]; instructions: string }; counts: { phUsers: number; active: number; pending: number } };

const LENGTHS = [{ v: "1", label: "1 month" }, { v: "3", label: "3 months" }, { v: "6", label: "6 months" }, { v: "12", label: "1 year" }, { v: "custom", label: "Until a date…" }];
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
const btn = "focus-ring inline-flex items-center justify-center gap-1.5 rounded-lg border border-line px-3 py-2 text-[12.5px] font-semibold text-ink transition-colors hover:bg-surface-2 disabled:opacity-50";
const field = "focus-ring rounded-lg border border-line bg-surface px-2.5 py-2 text-[12.5px] text-ink outline-none focus:border-brand";

export async function subAction(body: Record<string, unknown>): Promise<string | null> {
  const res = await adminFetch("/api/admin/subscriptions", { method: "POST", body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  return res.ok ? null : (j.error || "Action failed");
}

/** Length picker + button: grants a new subscription or extends a running one. */
export function GrantControl({ label, defaultMonths = "1", onGrant, disabled }: {
  label: string; defaultMonths?: string; disabled?: boolean;
  onGrant: (length: { months?: number; until?: string }) => Promise<void>;
}) {
  const [len, setLen] = useState(defaultMonths);
  const [until, setUntil] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    await onGrant(len === "custom" ? { until } : { months: Number(len) });
    setBusy(false);
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <select value={len} onChange={(e) => setLen(e.target.value)} className={field} aria-label="Subscription length">
        {LENGTHS.map((l) => <option key={l.v} value={l.v}>{l.label}</option>)}
      </select>
      {len === "custom" && <input type="date" value={until} onChange={(e) => setUntil(e.target.value)} className={field} aria-label="End date" />}
      <button onClick={go} disabled={disabled || busy || (len === "custom" && !until)} className="focus-ring inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-[12.5px] font-semibold text-brand-contrast hover:bg-brand-hover disabled:opacity-50">
        {busy && <SpinnerIcon size={13} className="animate-spin" />} {label}
      </button>
    </span>
  );
}

function SettingsEditor({ initial, onSaved }: { initial: Data["settings"]; onSaved: () => void }) {
  const [plans, setPlans] = useState<Plan[]>(initial.plans);
  const [instructions, setInstructions] = useState(initial.instructions);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const setPlan = (i: number, patch: Partial<Plan>) => setPlans((ps) => ps.map((p, k) => (k === i ? { ...p, ...patch } : p)));
  const save = async () => {
    setBusy(true); setMsg(null);
    const err = await subAction({ action: "save_settings", plans, instructions });
    setBusy(false); setMsg(err ?? "Saved. The upgrade page now shows this.");
    if (!err) onSaved();
  };
  return (
    <Card title="Prices and payment instructions" desc="Shown to Philippines users on the upgrade page. Prices are free text, for example “₱199”.">
      <div className="space-y-2">
        {plans.map((p, i) => (
          <div key={p.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-line p-2 sm:border-0 sm:p-0">
            <input value={p.label} onChange={(e) => setPlan(i, { label: e.target.value })} className={`${field} w-[130px]`} aria-label="Plan name" placeholder="Plan name" />
            <input type="number" min={1} max={60} value={p.months} onChange={(e) => setPlan(i, { months: Number(e.target.value) })} className={`${field} w-[70px]`} aria-label="Months" />
            <span className="text-[12px] text-muted">months</span>
            <input value={p.price} onChange={(e) => setPlan(i, { price: e.target.value })} className={`${field} w-full min-w-0 sm:w-auto sm:flex-1`} aria-label="Price" placeholder="Price, e.g. ₱199" />
            <button onClick={() => setPlans((ps) => ps.filter((_, k) => k !== i))} className="focus-ring rounded-lg px-2 py-2 text-[12px] font-semibold text-danger hover:bg-danger/5">Remove</button>
          </div>
        ))}
        {plans.length < 8 && (
          <button onClick={() => setPlans((ps) => [...ps, { id: `p${Date.now()}`, label: "", months: 1, price: "" }])} className={btn}>Add a plan</button>
        )}
      </div>
      <label className="mt-4 block text-[12.5px] font-semibold text-ink" htmlFor="pay-inst">How to pay</label>
      <textarea id="pay-inst" value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={6} maxLength={3000}
        placeholder={"For example:\nSend the amount by GCash to 09XX XXX XXXX (Your Name).\nThen enter the reference number below."}
        className={`${field} mt-1 w-full text-[13px] leading-relaxed`} />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button onClick={save} disabled={busy} className="focus-ring inline-flex items-center gap-1.5 rounded-lg bg-ink px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-60">
          {busy && <SpinnerIcon size={13} className="animate-spin" />} Save
        </button>
        {msg && <span className="text-[12.5px] text-muted">{msg}</span>}
      </div>
    </Card>
  );
}

// The paid Philippines version: approve payments, see subscribers, set prices.
export function AdminSubscriptions() {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await adminFetch("/api/admin/subscriptions");
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { setErr(j.error || "Couldn’t load subscriptions"); return; }
    setData(j);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const run = async (body: Record<string, unknown>) => {
    setErr(null);
    const e = await subAction(body);
    if (e) setErr(e);
    await load();
  };

  if (!data && !err) return <div className="flex items-center gap-2 py-6 text-[13px] text-muted"><SpinnerIcon size={15} className="animate-spin" /> Loading subscriptions…</div>;
  const planLabel = (id: string | null) => data?.settings.plans.find((p) => p.id === id)?.label ?? id ?? "—";
  const planMonths = (id: string) => String(data?.settings.plans.find((p) => p.id === id)?.months ?? 1);
  const pending = data?.requests.filter((r) => r.status === "pending") ?? [];
  const handled = data?.requests.filter((r) => r.status !== "pending").slice(0, 20) ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <h2 className="text-[15px] font-bold text-ink">Subscriptions</h2>
        <button onClick={load} className={`${btn} ml-auto`}>Refresh</button>
      </div>
      {err && <p className="rounded-lg bg-danger/10 px-3 py-2 text-[12.5px] text-danger">{err}</p>}

      {data && (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Stat label="Waiting" value={data.counts.pending} sub="payments to check" />
            <Stat label="Subscribers" value={data.counts.active} sub="active now" />
            <Stat label="PH accounts" value={data.counts.phUsers} />
          </div>

          <Card title="Payments to check" desc="Confirm the reference number against your account, then approve. Approving unlocks the user straight away.">
            {pending.length === 0 && <p className="text-[12.5px] text-faint">Nothing waiting.</p>}
            <div className="space-y-3">
              {pending.map((r) => (
                <div key={r.id} className="rounded-xl border border-line bg-bg p-3">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <span className="break-all text-[13.5px] font-bold text-ink">{r.email || r.user_id}</span>
                    <span className="text-[12px] text-muted">{planLabel(r.plan)} · {ago(r.created_at)}</span>
                  </div>
                  <div className="mt-1 text-[13px] text-ink">Reference: <span className="break-all font-semibold">{r.reference}</span></div>
                  {r.note && <div className="mt-0.5 text-[12.5px] text-muted">Note: {r.note}</div>}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <GrantControl label="Approve" defaultMonths={LENGTHS.some((l) => l.v === planMonths(r.plan)) ? planMonths(r.plan) : "1"}
                      onGrant={(length) => run({ action: "approve", id: r.id, ...length })} />
                    <button onClick={() => run({ action: "reject", id: r.id })} className="focus-ring rounded-lg border border-danger/30 px-3 py-2 text-[12.5px] font-semibold text-danger hover:bg-danger/5">Reject</button>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Subscribers" desc="To give someone a subscription without a payment request, open them in the Users tab.">
            {data.subscriptions.length === 0 && <p className="text-[12.5px] text-faint">No subscriptions yet.</p>}
            <div className="overflow-hidden rounded-lg border border-line">
              {data.subscriptions.map((s) => (
                <div key={s.user_id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-3 py-2.5 text-[12.5px] last:border-b-0">
                  <span className="min-w-0 basis-full break-all font-semibold text-ink sm:flex-1 sm:basis-auto">{s.email || s.user_id}</span>
                  <span className={`rounded px-1.5 py-0.5 text-[10.5px] font-bold ${s.active ? "bg-success-soft text-success" : "bg-surface-2 text-muted"}`}>{s.active ? "Active" : "Expired"}</span>
                  <span className="text-muted">{s.active ? "until" : "ended"} {day(s.expires_at)}</span>
                  <button onClick={() => run({ action: "cancel", user_id: s.user_id })} className="focus-ring rounded-lg px-2 py-1 text-[12px] font-semibold text-danger hover:bg-danger/5">{s.active ? "Cancel" : "Remove"}</button>
                </div>
              ))}
            </div>
          </Card>

          <SettingsEditor initial={data.settings} onSaved={load} />

          {handled.length > 0 && (
            <Card title="Recently handled" desc="The last 20 payment requests you approved or rejected.">
              <div className="overflow-hidden rounded-lg border border-line">
                {handled.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 border-b border-line px-3 py-2 text-[12px] last:border-b-0">
                    <span className="min-w-0 basis-full break-all text-ink sm:flex-1 sm:basis-auto">{r.email || r.user_id}</span>
                    <span className="break-all text-muted">{r.reference}</span>
                    <span className={`font-bold ${r.status === "approved" ? "text-success" : "text-danger"}`}>{r.status === "approved" ? "Approved" : "Rejected"}</span>
                    <span className="text-faint">{ago(r.handled_at)}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
