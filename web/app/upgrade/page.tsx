"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "../../components/PageHeader";
import { SignInModal } from "../../components/SignInModal";
import { useAuth } from "../../lib/auth";
import { authHeader, useMembership } from "../../lib/membership";
import { track } from "../../lib/track";

type Plan = { id: string; label: string; months: number; price: string };
type Data = {
  settings: { plans: Plan[]; instructions: string };
  signedIn: boolean;
  state?: { subscribed: boolean; expiresAt: string | null; pendingRequest: boolean };
  lastRequest?: { plan: string; reference: string; status: "pending" | "approved" | "rejected"; created_at: string } | null;
};

const PERKS = [
  "Unlimited searches, every day",
  "Every result on every search, not just the first 3",
  "Match scores that show which jobs fit your profile",
  "Job circulars from Philippine employers, with application deadlines",
  "The ATS-friendly CV builder with PDF download",
  "Email alerts when a new job matches you, and saved jobs"
];

export default function UpgradePage() {
  const { user, ready } = useAuth();
  const { refresh } = useMembership();
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [plan, setPlan] = useState("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [signIn, setSignIn] = useState(false);

  const load = useCallback(async () => {
    setErr(null);
    try {
      const res = await fetch("/api/upgrade", { headers: await authHeader(), cache: "no-store" });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Couldn’t load plans");
      setData(j);
      setPlan((p) => p || j.settings.plans[0]?.id || "");
    } catch (e) { setErr(e instanceof Error ? e.message : "Couldn’t load plans"); }
  }, []);
  useEffect(() => { if (ready) void load(); }, [ready, user, load]);
  useEffect(() => { void track("upgrade_view"); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setFormErr(null);
    try {
      const res = await fetch("/api/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ plan, reference, note })
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Couldn’t send your request");
      void track("payment_request", { plan });
      setReference(""); setNote("");
      await Promise.all([load(), refresh()]);
    } catch (e2) { setFormErr(e2 instanceof Error ? e2.message : "Couldn’t send your request"); }
    setBusy(false);
  };

  const s = data?.state;
  const pending = s?.pendingRequest;
  const input = "focus-ring w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-[14px] text-ink outline-none placeholder:text-faint focus:border-brand";

  return (
    <div className="min-h-screen bg-bg">
      <PageHeader />
      <main className="mx-auto max-w-[760px] px-4 py-8 sm:px-6">
        <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-ink sm:text-[34px]">Unlock all of Sandhan</h1>
        <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-muted">
          The free plan gives you 3 searches a day with 3 results each. A subscription removes the limits.
        </p>

        {err && <p className="mt-5 rounded-lg bg-danger/10 px-3 py-2.5 text-[13px] text-danger">{err}</p>}

        {s?.subscribed && (
          <div className="mt-6 rounded-[14px] border border-success/30 bg-success-soft px-5 py-4">
            <p className="text-[15px] font-bold text-success">Your subscription is active</p>
            <p className="mt-1 text-[13.5px] text-ink">
              It runs until {new Date(s.expiresAt as string).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}.
              You can pay again below at any time to extend it.
            </p>
            <Link href="/" className="focus-ring mt-3 inline-flex rounded-lg bg-ink px-4 py-2 text-[13px] font-semibold text-white">Start searching</Link>
          </div>
        )}

        <section className="mt-6 rounded-[14px] border border-line bg-surface p-5">
          <h2 className="text-[15px] font-bold text-ink">What you get</h2>
          <ul className="mt-3 space-y-2">
            {PERKS.map((p) => (
              <li key={p} className="flex gap-2.5 text-[14px] text-ink">
                <span className="mt-[3px] flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-success-soft text-[10px] font-bold text-success">✓</span>
                {p}
              </li>
            ))}
          </ul>
        </section>

        {data && (
          <>
            <section className="mt-4 rounded-[14px] border border-line bg-surface p-5">
              <h2 className="text-[15px] font-bold text-ink">Plans</h2>
              {data.settings.plans.length === 0 ? (
                <p className="mt-2 text-[13.5px] text-muted">Plans will be listed here soon.</p>
              ) : (
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {data.settings.plans.map((p) => (
                    <button key={p.id} type="button" onClick={() => setPlan(p.id)} aria-pressed={plan === p.id}
                      className={`focus-ring rounded-xl border px-4 py-3 text-left transition-colors ${plan === p.id ? "border-brand bg-brand-soft" : "border-line hover:bg-surface-2"}`}>
                      <div className="text-[14px] font-bold text-ink">{p.label}</div>
                      <div className="mt-0.5 text-[13px] text-muted">{p.price || "Price on request"}</div>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="mt-4 rounded-[14px] border border-line bg-surface p-5">
              <h2 className="text-[15px] font-bold text-ink">How to pay</h2>
              {data.settings.instructions ? (
                <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-ink">{data.settings.instructions}</p>
              ) : (
                <p className="mt-2 text-[13.5px] text-muted">Payment details will be added here soon.</p>
              )}
            </section>

            <section className="mt-4 rounded-[14px] border border-line bg-surface p-5">
              <h2 className="text-[15px] font-bold text-ink">Already paid?</h2>
              {!user ? (
                <>
                  <p className="mt-2 text-[13.5px] text-muted">Sign in or create a free account first, so we know which account to unlock.</p>
                  <button onClick={() => setSignIn(true)} className="focus-ring mt-3 rounded-lg bg-ink px-4 py-2 text-[13px] font-semibold text-white">Sign in or create account</button>
                </>
              ) : pending ? (
                <div className="mt-2 rounded-lg bg-brand-soft px-4 py-3 text-[13.5px] text-ink">
                  <span className="font-bold">We’re checking your payment.</span> Your request
                  {data.lastRequest ? ` (reference ${data.lastRequest.reference})` : ""} is waiting for approval. Your account unlocks as soon as it’s confirmed.
                </div>
              ) : (
                <form onSubmit={submit} className="mt-3 space-y-3">
                  {data.lastRequest?.status === "rejected" && (
                    <p className="rounded-lg bg-danger/10 px-3 py-2 text-[13px] text-danger">
                      We couldn’t confirm your last payment (reference {data.lastRequest.reference}). Check the number and send it again.
                    </p>
                  )}
                  <p className="text-[13.5px] text-muted">Send us the reference number from your payment and we’ll unlock your account once it’s confirmed.</p>
                  <div>
                    <label htmlFor="ref" className="mb-1 block text-[12.5px] font-semibold text-ink">Payment reference number</label>
                    <input id="ref" value={reference} onChange={(e) => setReference(e.target.value)} required minLength={3} maxLength={120} className={input} placeholder="From your payment receipt" />
                  </div>
                  <div>
                    <label htmlFor="note" className="mb-1 block text-[12.5px] font-semibold text-ink">Note <span className="font-normal text-faint">optional</span></label>
                    <input id="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className={input} placeholder="Name on the payment, or anything we should know" />
                  </div>
                  {formErr && <p className="text-[13px] text-danger">{formErr}</p>}
                  <button disabled={busy || !plan} className="focus-ring rounded-lg bg-brand px-5 py-2.5 text-[14px] font-semibold text-brand-contrast hover:bg-brand-hover disabled:opacity-60">
                    {busy ? "Sending…" : "I’ve paid"}
                  </button>
                </form>
              )}
            </section>
          </>
        )}
      </main>
      <SignInModal open={signIn} onClose={() => setSignIn(false)} />
    </div>
  );
}
