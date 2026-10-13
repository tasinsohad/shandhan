import type { SupabaseClient } from "@supabase/supabase-js";
import { memberRegion, type Caller } from "./membershipServer";

// Server side of the Philippines referral programme: share codes, who referred
// whom, what each referral earned, and what has been paid out.

export type ReferralSettings = {
  enabled: boolean;
  currency: string;         // shown before amounts, e.g. "₱"
  signupReward: number;     // earned when a referred friend creates an account
  subscribeReward: number;  // earned when that friend's first payment is approved
  note: string;             // how rewards are paid, shown on the refer page
};

const amount = (v: unknown) => Math.min(1_000_000, Math.max(0, Math.round((Number(v) || 0) * 100) / 100));

export function cleanReferralSettings(v: any): ReferralSettings {
  return {
    enabled: v?.enabled !== false,
    currency: typeof v?.currency === "string" ? v.currency.trim().slice(0, 6) : "₱",
    signupReward: amount(v?.signupReward),
    subscribeReward: amount(v?.subscribeReward),
    note: typeof v?.note === "string" ? v.note.slice(0, 1500) : ""
  };
}

export async function referralSettings(db: SupabaseClient<any>): Promise<ReferralSettings> {
  const { data } = await db.from("app_settings").select("value").eq("key", "ph_referral").maybeSingle();
  return cleanReferralSettings(data?.value);
}

export const REFERRAL_CODE = /^[A-Z0-9]{6,12}$/;
// No 0/O or 1/I/L, so a code read aloud or typed by hand still works.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function newCode(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/** The account's share code, created the first time it is asked for. */
export async function ensureCode(db: SupabaseClient<any>, userId: string): Promise<string> {
  const cur = await db.from("referral_codes").select("code").eq("user_id", userId).maybeSingle();
  if (cur.data?.code) return cur.data.code;
  for (let i = 0; i < 5; i++) {
    const { error } = await db.from("referral_codes").insert({ user_id: userId, code: newCode() });
    if (!error) break;
  }
  const again = await db.from("referral_codes").select("code").eq("user_id", userId).maybeSingle();
  if (!again.data?.code) throw new Error("Couldn’t create a referral code");
  return again.data.code;
}

/** How long after sign-up an account can still be credited to a referrer. */
const CLAIM_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

/** Record that `caller` joined through `code`. Only a new Philippines account
 *  counts, once, and never for its own code. `final` tells the browser whether
 *  to forget the code (true) or try again later (false). */
export async function claimReferral(db: SupabaseClient<any>, caller: Caller, code: string, req: Request): Promise<{ ok: boolean; final: boolean; reason?: string }> {
  if (!REFERRAL_CODE.test(code)) return { ok: false, final: true, reason: "bad_code" };
  const settings = await referralSettings(db);
  if (!settings.enabled) return { ok: false, final: true, reason: "off" };
  if ((await memberRegion(db, caller.id, req)) !== "ph") return { ok: false, final: true, reason: "not_ph" };

  const owner = await db.from("referral_codes").select("user_id").eq("code", code).maybeSingle();
  if (!owner.data?.user_id) return { ok: false, final: true, reason: "unknown_code" };
  if (owner.data.user_id === caller.id) return { ok: false, final: true, reason: "own_code" };

  const me = await db.auth.admin.getUserById(caller.id);
  const created = me.data?.user?.created_at ? new Date(me.data.user.created_at).getTime() : 0;
  if (!created) return { ok: false, final: false, reason: "error" };
  if (Date.now() - created > CLAIM_WINDOW_MS) return { ok: false, final: true, reason: "not_new" };

  // `referred_id` is unique, so a second claim for the same account is ignored.
  const { error } = await db.from("referrals").upsert(
    { referrer_id: owner.data.user_id, referred_id: caller.id, signup_reward: settings.signupReward },
    { onConflict: "referred_id", ignoreDuplicates: true }
  );
  if (error) return { ok: false, final: false, reason: "error" };
  return { ok: true, final: true };
}

/** A referred account's payment was approved: credit its referrer, once. */
export async function creditSubscription(db: SupabaseClient<any>, userId: string): Promise<void> {
  const settings = await referralSettings(db);
  if (!settings.enabled) return;
  await db.from("referrals")
    .update({ paid_reward: settings.subscribeReward, paid_at: new Date().toISOString() })
    .eq("referred_id", userId).is("paid_at", null);
}

/** Every row of a query, past PostgREST's 1,000-row page. */
export async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < 50_000; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export type ReferralSummary = { joined: number; subscribed: number; earned: number; paidOut: number; balance: number };

export function summarize(rows: { signup_reward: number | string; paid_reward: number | string; paid_at: string | null }[], payouts: { amount: number | string }[]): ReferralSummary {
  const earned = rows.reduce((n, r) => n + Number(r.signup_reward) + Number(r.paid_reward), 0);
  const paidOut = payouts.reduce((n, p) => n + Number(p.amount), 0);
  const round = (n: number) => Math.round(n * 100) / 100;
  return { joined: rows.length, subscribed: rows.filter((r) => r.paid_at).length, earned: round(earned), paidOut: round(paidOut), balance: round(earned - paidOut) };
}

export async function referralSummary(db: SupabaseClient<any>, userId: string): Promise<ReferralSummary> {
  const [rows, payouts] = await Promise.all([
    allRows<any>((a, b) => db.from("referrals").select("signup_reward, paid_reward, paid_at").eq("referrer_id", userId).range(a, b)),
    allRows<any>((a, b) => db.from("referral_payouts").select("amount").eq("user_id", userId).range(a, b))
  ]);
  return summarize(rows, payouts);
}
