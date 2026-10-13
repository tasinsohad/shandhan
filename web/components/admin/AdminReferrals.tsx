"use client";
import { useCallback, useEffect, useState } from "react";
import { SpinnerIcon } from "../icons";
import { adminFetch, ago, Card, Stat } from "./shared";

type Settings = { enabled: boolean; currency: string; signupReward: number; subscribeReward: number; note: string };
type Summary = { joined: number; subscribed: number; earned: number; paidOut: number; balance: number };
type Referrer = Summary & { user_id: string; email: string };
type Data = {
  settings: Settings;
  totals: Summary;
  referrers: Referrer[];
  recent: { id: number; created_at: string; paid_at: string | null; reward: number; referrer: string; referred: string }[];
  payouts: { id: number; email: string; amount: number; note: string | null; created_at: string }[];
};

const btn = "focus-ring inline-flex items-center justify-center gap-1.5 rounded-lg border border-line px-3 py-2 text-[12.5px] font-semibold text-ink transition-colors hover:bg-surface-2 disabled:opacity-50";
const field = "focus-ring rounded-lg border border-line bg-surface px-2.5 py-2 text-[12.5px] text-ink outline-none focus:border-brand";

async function refAction(body: Record<string, unknown>): Promise<string | null> {
  const res = await adminFetch("/api/admin/referrals", { method: "POST", body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  return res.ok ? null : (j.error || "Action failed");
}

function SettingsEditor({ initial, onSaved }: { initial: Settings; onSaved: () => void }) {
  const [s, setS] = useState<Settings>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const save = async () => {
    setBusy(true); setMsg(null);
    const err = await refAction({ action: "save_settings", ...s });
    setBusy(false); setMsg(err ?? "Saved. New referrals use these amounts.");
    if (!err) onSaved();
  };
  const label = "mb-1 block text-[12.5px] font-semibold text-ink";
  return (
    <Card title="Rewards" desc="What a Philippines user earns for sharing their link. Changing an amount affects new referrals only; rewards already earned stay as they were.">
      <label className="flex items-center gap-2 text-[13px] font-semibold text-ink">
        <input type="checkbox" checked={s.enabled} onChange={(e) => setS({ ...s, enabled: e.target.checked })} className="h-4 w-4 accent-brand" />
        Referral programme is on
      </label>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <div>
          <label className={label} htmlFor="ref-cur">Currency sign</label>
          <input id="ref-cur" value={s.currency} maxLength={6} onChange={(e) => setS({ ...s, currency: e.target.value })} className={`${field} w-full`} placeholder="₱" />
        </div>
        <div>
          <label className={label} htmlFor="ref-sub">Reward when a friend pays</label>
          <input id="ref-sub" type="number" min={0} step="0.01" value={s.subscribeReward} onChange={(e) => setS({ ...s, subscribeReward: Number(e.target.value) })} className={`${field} w-full`} />
        </div>
        <div>
          <label className={label} htmlFor="ref-sign">Reward when a friend signs up</label>
          <input id="ref-sign" type="number" min={0} step="0.01" value={s.signupReward} onChange={(e) => setS({ ...s, signupReward: Number(e.target.value) })} className={`${field} w-full`} />
        </div>
      </div>
      <p className="mt-2 text-[12px] leading-snug text-muted">
        The “friend pays” reward is earned once, when you approve that friend’s first payment. A sign-up reward is earned as soon as the account is created, so anyone can earn it with made-up accounts; leave it at 0 unless you accept that.
      </p>
      <label className={`${label} mt-4`} htmlFor="ref-note">How rewards are paid</label>
      <textarea id="ref-note" value={s.note} onChange={(e) => setS({ ...s, note: e.target.value })} rows={4} maxLength={1500}
        placeholder={"For example:\nRewards are sent by GCash once your balance reaches ₱200.\nEmail your GCash number to …"}
        className={`${field} w-full text-[13px] leading-relaxed`} />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button onClick={save} disabled={busy} className="focus-ring inline-flex items-center gap-1.5 rounded-lg bg-ink px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-60">
          {busy && <SpinnerIcon size={13} className="animate-spin" />} Save
        </button>
        {msg && <span className="text-[12.5px] text-muted">{msg}</span>}
      </div>
    </Card>
  );
}

/** Amount + note + button: records that a reward was paid to this person. */
function PayoutControl({ owed, onPay }: { owed: number; onPay: (amount: number, note: string) => Promise<void> }) {
  const [amount, setAmount] = useState(String(owed));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); await onPay(Number(amount), note); setBusy(false); setNote(""); };
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <input type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${field} w-[90px]`} aria-label="Amount paid" />
      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className={`${field} w-[150px]`} aria-label="Note" placeholder="Note, e.g. GCash ref" />
      <button onClick={go} disabled={busy || !(Number(amount) > 0)} className={btn}>
        {busy && <SpinnerIcon size={13} className="animate-spin" />} Mark as paid
      </button>
    </span>
  );
}

// The Philippines referral programme: reward amounts, who is bringing people in,
// what they are owed, and the payouts already made.
export function AdminReferrals() {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await adminFetch("/api/admin/referrals");
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { setErr(j.error || "Couldn’t load referrals"); return; }
    setData(j);
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (!data && !err) return <div className="flex items-center gap-2 py-6 text-[13px] text-muted"><SpinnerIcon size={15} className="animate-spin" /> Loading referrals…</div>;
  const money = (n: number) => `${data?.settings.currency ?? ""}${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <h2 className="text-[15px] font-bold text-ink">Referrals</h2>
        {data && !data.settings.enabled && <span className="rounded-md bg-danger/10 px-2 py-0.5 text-[11px] font-bold text-danger">Off</span>}
        <button onClick={load} className={`${btn} ml-auto`}>Refresh</button>
      </div>
      {err && <p className="rounded-lg bg-danger/10 px-3 py-2 text-[12.5px] text-danger">{err}</p>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Friends joined" value={data.totals.joined} sub="through a link" />
            <Stat label="Subscribed" value={data.totals.subscribed} sub="of those, paid" />
            <Stat label="Rewards earned" value={money(data.totals.earned)} />
            <Stat label="Still to pay" value={money(data.totals.balance)} sub={`${money(data.totals.paidOut)} paid so far`} />
          </div>

          <SettingsEditor initial={data.settings} onSaved={load} />

          <Card title="People referring" desc="Sorted by what you owe them. After you send someone their reward, record it here so their balance goes down.">
            {data.referrers.length === 0 && <p className="text-[12.5px] text-faint">No referrals yet.</p>}
            <div className="space-y-3">
              {data.referrers.map((r) => (
                <div key={r.user_id} className="rounded-xl border border-line bg-bg p-3">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <span className="break-all text-[13.5px] font-bold text-ink">{r.email || r.user_id}</span>
                    <span className="text-[12px] text-muted">{r.joined} joined · {r.subscribed} subscribed</span>
                  </div>
                  <div className="mt-1 text-[12.5px] text-muted">
                    Earned <b className="text-ink">{money(r.earned)}</b> · paid <b className="text-ink">{money(r.paidOut)}</b> · owed <b className={r.balance > 0 ? "text-success" : "text-ink"}>{money(r.balance)}</b>
                  </div>
                  {r.balance > 0 && (
                    <div className="mt-3">
                      <PayoutControl owed={r.balance} onPay={async (amount, note) => {
                        setErr(null);
                        const e = await refAction({ action: "payout", user_id: r.user_id, amount, note });
                        if (e) setErr(e);
                        await load();
                      }} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Card>

          <Card title="Latest referrals" desc="The last 50 accounts that joined through a link.">
            {data.recent.length === 0 && <p className="text-[12.5px] text-faint">Nothing yet.</p>}
            <div className="overflow-hidden rounded-lg border border-line">
              {data.recent.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 border-b border-line px-3 py-2 text-[12px] last:border-b-0">
                  <span className="min-w-0 basis-full break-all text-ink sm:flex-1 sm:basis-auto">{r.referred}</span>
                  <span className="break-all text-muted">from {r.referrer}</span>
                  <span className={`rounded px-1.5 py-0.5 text-[10.5px] font-bold ${r.paid_at ? "bg-success-soft text-success" : "bg-surface-2 text-muted"}`}>{r.paid_at ? "Subscribed" : "Joined"}</span>
                  <span className="font-semibold text-ink">{money(r.reward)}</span>
                  <span className="text-faint">{ago(r.created_at)}</span>
                </div>
              ))}
            </div>
          </Card>

          {data.payouts.length > 0 && (
            <Card title="Payouts made" desc="The last 30 rewards you recorded as paid.">
              <div className="overflow-hidden rounded-lg border border-line">
                {data.payouts.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 border-b border-line px-3 py-2 text-[12px] last:border-b-0">
                    <span className="min-w-0 basis-full break-all text-ink sm:flex-1 sm:basis-auto">{p.email}</span>
                    {p.note && <span className="break-all text-muted">{p.note}</span>}
                    <span className="font-semibold text-ink">{money(p.amount)}</span>
                    <span className="text-faint">{ago(p.created_at)}</span>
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
