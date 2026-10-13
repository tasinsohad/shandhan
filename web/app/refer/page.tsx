"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "../../components/PageHeader";
import { SignInModal } from "../../components/SignInModal";
import { useAuth } from "../../lib/auth";
import { authHeader, useMembership } from "../../lib/membership";
import { track } from "../../lib/track";

type Data = {
  signedIn: boolean;
  available?: boolean;
  code?: string;
  summary?: { joined: number; subscribed: number; earned: number; paidOut: number; balance: number };
  settings?: { currency: string; signupReward: number; subscribeReward: number; note: string };
};

const SHARE_TEXT = "I use Sandhan to search every job board in one go. Try it with my link:";

export default function ReferPage() {
  const { user, ready } = useAuth();
  const member = useMembership();
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [signIn, setSignIn] = useState(false);

  const load = useCallback(async () => {
    setErr(null);
    try {
      const res = await fetch("/api/referral", { headers: await authHeader(), cache: "no-store" });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Couldn’t load your referral link");
      setData(j);
    } catch (e) { setErr(e instanceof Error ? e.message : "Couldn’t load your referral link"); }
  }, []);
  useEffect(() => { if (ready) void load(); }, [ready, user, load]);
  useEffect(() => { void track("refer_view"); }, []);

  const link = data?.code ? `https://www.sandhan.xyz/?ref=${data.code}` : "";
  const s = data?.settings;
  const money = (n: number) => `${s?.currency ?? ""}${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true); setTimeout(() => setCopied(false), 2000);
      void track("refer_share", { how: "copy" });
    } catch { /* clipboard blocked: the link is selectable in the box */ }
  };
  const share = async () => {
    try {
      await navigator.share({ title: "Sandhan", text: SHARE_TEXT, url: link });
      void track("refer_share", { how: "share" });
    } catch { /* closed the share sheet */ }
  };
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const steps = s ? [
    "Share your link with friends who are looking for work.",
    s.signupReward > 0
      ? `You earn ${money(s.signupReward)} when a friend creates an account through it.`
      : "Your friend creates a free account through it.",
    s.subscribeReward > 0
      ? `You earn ${money(s.subscribeReward)} when that friend’s first subscription payment is confirmed.`
      : "We keep count of everyone who joins through your link."
  ] : [];
  const hasRewards = !!s && (s.signupReward > 0 || s.subscribeReward > 0);

  return (
    <div className="min-h-screen bg-bg">
      <PageHeader />
      <main className="mx-auto max-w-[760px] px-4 py-8 sm:px-6">
        <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-ink sm:text-[34px]">Refer friends, earn rewards</h1>
        <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-muted">
          Share Sandhan with people who are job hunting. Everyone who joins through your link is counted to you.
        </p>

        {err && <p className="mt-5 rounded-lg bg-danger/10 px-3 py-2.5 text-[13px] text-danger">{err}</p>}

        {ready && !user && (
          <section className="mt-6 rounded-[14px] border border-line bg-surface p-5">
            <h2 className="text-[15px] font-bold text-ink">Get your link</h2>
            <p className="mt-2 text-[13.5px] text-muted">Sign in or create a free account and your personal link appears here.</p>
            <button onClick={() => setSignIn(true)} className="focus-ring mt-3 rounded-lg bg-ink px-4 py-2 text-[13px] font-semibold text-white">Sign in or create account</button>
          </section>
        )}

        {user && data?.signedIn && data.available === false && (
          <section className="mt-6 rounded-[14px] border border-line bg-surface p-5">
            <p className="text-[14px] text-ink">
              {member.ready && !member.isPH ? "Referral rewards are part of the Philippines version of Sandhan." : "Referral rewards are paused at the moment. Please check back soon."}
            </p>
            <Link href="/" className="focus-ring mt-3 inline-flex rounded-lg bg-ink px-4 py-2 text-[13px] font-semibold text-white">Back to search</Link>
          </section>
        )}

        {data?.available && data.summary && s && (
          <>
            <section className="mt-6 rounded-[14px] border border-line bg-surface p-5">
              <h2 className="text-[15px] font-bold text-ink">Your link</h2>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Your referral link"
                  className="focus-ring min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 py-2.5 text-[14px] text-ink outline-none" />
                <button onClick={copy} className="focus-ring rounded-lg bg-brand px-5 py-2.5 text-[14px] font-semibold text-brand-contrast hover:bg-brand-hover">
                  {copied ? "Copied" : "Copy link"}
                </button>
                {canShare && (
                  <button onClick={share} className="focus-ring rounded-lg border border-line px-5 py-2.5 text-[14px] font-semibold text-ink hover:bg-surface-2">Share</button>
                )}
              </div>
              <p className="mt-2 text-[12.5px] text-muted">Your code is <span className="font-semibold text-ink">{data.code}</span>. A friend counts when they open this link and then create their account.</p>
            </section>

            <section className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Friends joined", value: data.summary.joined.toLocaleString() },
                { label: "Subscribed", value: data.summary.subscribed.toLocaleString() },
                { label: "Earned", value: money(data.summary.earned) },
                { label: "To be paid", value: money(data.summary.balance) }
              ].map((c) => (
                <div key={c.label} className="rounded-[14px] border border-line bg-surface p-4">
                  <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-faint">{c.label}</div>
                  <div className="mt-1 text-[24px] font-extrabold leading-none tracking-[-0.02em] text-ink">{c.value}</div>
                </div>
              ))}
            </section>
            {data.summary.paidOut > 0 && (
              <p className="mt-2 text-[12.5px] text-muted">Already paid to you: <span className="font-semibold text-ink">{money(data.summary.paidOut)}</span>.</p>
            )}

            <section className="mt-4 rounded-[14px] border border-line bg-surface p-5">
              <h2 className="text-[15px] font-bold text-ink">How it works</h2>
              <ol className="mt-3 space-y-2">
                {steps.map((t, i) => (
                  <li key={t} className="flex gap-2.5 text-[14px] text-ink">
                    <span className="mt-[2px] flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-bold text-brand-ink">{i + 1}</span>
                    {t}
                  </li>
                ))}
              </ol>
              {!hasRewards && <p className="mt-3 text-[13px] text-muted">Reward amounts will be announced here soon. Friends who join now are already counted.</p>}
            </section>

            {s.note && (
              <section className="mt-4 rounded-[14px] border border-line bg-surface p-5">
                <h2 className="text-[15px] font-bold text-ink">Getting your reward</h2>
                <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-ink">{s.note}</p>
              </section>
            )}
          </>
        )}
      </main>
      <SignInModal open={signIn} onClose={() => setSignIn(false)} />
    </div>
  );
}
