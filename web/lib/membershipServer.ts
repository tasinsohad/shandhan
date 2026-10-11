import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { adminDb, noStoreFetch } from "./admin";
import { FREE_SEARCHES_PER_DAY, REGION_COOKIE, regionFromCountry, type Region } from "./region";

// Server-side membership: which version an account belongs to, whether it has
// an active subscription, and how much of today's free allowance is left.

export type Caller = { id: string; email: string };

/** The signed-in user behind a request (Authorization: Bearer <token>), or null. */
export async function callerFromReq(req: Request): Promise<Caller | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const header = req.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!url || !anon || !token) return null;
  try {
    const sb = createClient(url, anon, { auth: { persistSession: false }, global: { fetch: noStoreFetch } });
    const { data } = await sb.auth.getUser(token);
    return data.user ? { id: data.user.id, email: data.user.email ?? "" } : null;
  } catch { return null; }
}

/** Where the request comes from. Vercel supplies the country; on a local dev
 *  host there is none, so the test cookie set by `?region=` is honoured there. */
export function geoRegion(req: Request): Region {
  const country = req.headers.get("x-vercel-ip-country");
  if (country) return regionFromCountry(country);
  const host = (req.headers.get("host") || "").split(":")[0];
  const local = host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost");
  if (local) return new RegExp(`(?:^|; )${REGION_COOKIE}=ph(?:;|$)`).test(req.headers.get("cookie") || "") ? "ph" : "bd";
  return "bd";
}

/** The account's version. It is set the first time we see the account (in
 *  practice at sign-up). A Philippines account stays one wherever it is used,
 *  and any account used from the Philippines becomes one for good — so signing
 *  up through a VPN doesn't get a Philippines visitor the free version. */
export async function memberRegion(db: SupabaseClient<any>, userId: string, req: Request): Promise<Region> {
  const { data } = await db.from("members").select("region").eq("user_id", userId).maybeSingle();
  if (data?.region === "ph") return "ph";
  const region = geoRegion(req);
  if (region === "ph") {
    // Only a real country reading moves the account; the local `?region=` test switch doesn't.
    if (req.headers.get("x-vercel-ip-country")) await db.from("members").upsert({ user_id: userId, region }, { onConflict: "user_id" });
    return "ph";
  }
  if (data?.region === "bd") return "bd";
  await db.from("members").upsert({ user_id: userId, region }, { onConflict: "user_id", ignoreDuplicates: true });
  const again = await db.from("members").select("region").eq("user_id", userId).maybeSingle();
  return again.data?.region === "ph" ? "ph" : again.data?.region === "bd" ? "bd" : region;
}

export async function activeSubscription(db: SupabaseClient<any>, userId: string): Promise<string | null> {
  const { data } = await db.from("subscriptions").select("expires_at").eq("user_id", userId).maybeSingle();
  return data?.expires_at && new Date(data.expires_at).getTime() > Date.now() ? data.expires_at : null;
}

/** Today's date in the Philippines (YYYY-MM-DD) — the free allowance resets on it. */
export function manilaDay(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
}

export async function searchesUsedToday(db: SupabaseClient<any>, userId: string): Promise<number> {
  const { data } = await db.from("search_usage").select("count").eq("user_id", userId).eq("day", manilaDay()).maybeSingle();
  return Math.min(data?.count ?? 0, FREE_SEARCHES_PER_DAY);
}

export type MembershipState = {
  region: Region;
  subscribed: boolean;
  expiresAt: string | null;
  searchesLeft: number | null;   // null = unlimited
  pendingRequest: boolean;
};

export async function membershipFor(caller: Caller, req: Request): Promise<MembershipState> {
  const db = adminDb();
  const region = await memberRegion(db, caller.id, req);
  if (region !== "ph") return { region, subscribed: false, expiresAt: null, searchesLeft: null, pendingRequest: false };
  const [expiresAt, used, pending] = await Promise.all([
    activeSubscription(db, caller.id),
    searchesUsedToday(db, caller.id),
    db.from("payment_requests").select("id", { count: "exact", head: true }).eq("user_id", caller.id).eq("status", "pending")
  ]);
  return {
    region,
    subscribed: Boolean(expiresAt),
    expiresAt,
    searchesLeft: expiresAt ? null : Math.max(0, FREE_SEARCHES_PER_DAY - used),
    pendingRequest: (pending.count ?? 0) > 0
  };
}

export type UpgradePlan = { id: string; label: string; months: number; price: string };
export type UpgradeSettings = { plans: UpgradePlan[]; instructions: string };

export async function upgradeSettings(db: SupabaseClient<any>): Promise<UpgradeSettings> {
  const { data } = await db.from("app_settings").select("value").eq("key", "ph_upgrade").maybeSingle();
  const v = (data?.value ?? {}) as Partial<UpgradeSettings>;
  return { plans: Array.isArray(v.plans) ? v.plans : [], instructions: typeof v.instructions === "string" ? v.instructions : "" };
}

/** New expiry when adding `months` to a subscription: extends from the current
 *  end date if it is still running, otherwise from now. */
export function extendedExpiry(currentExpiry: string | null, months: number): string {
  const base = currentExpiry && new Date(currentExpiry).getTime() > Date.now() ? new Date(currentExpiry) : new Date();
  base.setMonth(base.getMonth() + months);
  return base.toISOString();
}
