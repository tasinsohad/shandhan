import { verifyAdmin, adminDb } from "../../../../lib/admin";
import { extendedExpiry, upgradeSettings, type UpgradePlan } from "../../../../lib/membershipServer";
import { creditSubscription } from "../../../../lib/referralServer";

// Admin side of the paid Philippines version: payment requests to approve,
// current subscribers, granting/extending/cancelling, an account's version,
// and the prices + payment instructions shown on the upgrade page.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  const db = adminDb();
  try {
    const [reqs, subs, members, users, settings] = await Promise.all([
      db.from("payment_requests").select("*").order("created_at", { ascending: false }).limit(200),
      db.from("subscriptions").select("*").order("expires_at", { ascending: false }).limit(1000),
      db.from("members").select("user_id", { count: "exact", head: true }).eq("region", "ph"),
      db.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      upgradeSettings(db)
    ]);
    const email = new Map<string, string>();
    for (const u of users.data?.users ?? []) email.set(u.id, u.email ?? "");
    const now = Date.now();
    const subscriptions = ((subs.data ?? []) as any[]).map((s) => ({ ...s, email: email.get(s.user_id) ?? "", active: new Date(s.expires_at).getTime() > now }));
    const requests = ((reqs.data ?? []) as any[]).map((r) => ({ ...r, email: email.get(r.user_id) ?? "" }));
    return Response.json({
      requests, subscriptions, settings,
      counts: { phUsers: members.count ?? 0, active: subscriptions.filter((s) => s.active).length, pending: requests.filter((r) => r.status === "pending").length }
    });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}

/** Expiry from either a number of months or an explicit end date. */
function expiryFrom(body: any, current: string | null): string | null {
  if (typeof body?.until === "string" && body.until) {
    const d = new Date(body.until.length === 10 ? `${body.until}T23:59:59+08:00` : body.until);
    return isNaN(d.getTime()) || d.getTime() <= Date.now() ? null : d.toISOString();
  }
  const months = Number(body?.months);
  return Number.isFinite(months) && months >= 1 && months <= 60 ? extendedExpiry(current, Math.round(months)) : null;
}

export async function POST(req: Request) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  let body: any;
  try { body = await req.json(); } catch { return Response.json({ error: "Bad request" }, { status: 400 }); }
  const db = adminDb();
  const action = body?.action;

  try {
    if (action === "save_settings") {
      const plans: UpgradePlan[] = (Array.isArray(body.plans) ? body.plans : []).slice(0, 8).map((p: any, i: number) => ({
        id: String(p?.id || `p${i}`).slice(0, 20),
        label: String(p?.label || "").slice(0, 40),
        months: Math.min(60, Math.max(1, Math.round(Number(p?.months) || 1))),
        price: String(p?.price || "").slice(0, 40)
      })).filter((p: UpgradePlan) => p.label);
      const instructions = String(body.instructions || "").slice(0, 3000);
      const { error } = await db.from("app_settings").upsert({ key: "ph_upgrade", value: { plans, instructions }, updated_at: new Date().toISOString() });
      if (error) throw new Error(error.message);
      return Response.json({ ok: true });
    }

    if (action === "reject") {
      const { error } = await db.from("payment_requests").update({ status: "rejected", handled_at: new Date().toISOString(), handled_by: auth.email }).eq("id", body.id).eq("status", "pending");
      if (error) throw new Error(error.message);
      return Response.json({ ok: true });
    }

    // Everything below acts on one user.
    let userId: string = body?.user_id;
    let plan: string | null = typeof body?.plan === "string" ? body.plan : null;
    if (action === "approve") {
      const { data } = await db.from("payment_requests").select("user_id, plan, status").eq("id", body.id).maybeSingle();
      if (!data || data.status !== "pending") return Response.json({ error: "That request was already handled." }, { status: 409 });
      userId = data.user_id; plan = data.plan;
    }
    if (!UUID.test(userId || "")) return Response.json({ error: "Unknown user" }, { status: 400 });

    if (action === "set_region") {
      if (body.region !== "ph" && body.region !== "bd") return Response.json({ error: "Unknown version" }, { status: 400 });
      const { error } = await db.from("members").upsert({ user_id: userId, region: body.region }, { onConflict: "user_id" });
      if (error) throw new Error(error.message);
      return Response.json({ ok: true });
    }

    if (action === "cancel") {
      const { error } = await db.from("subscriptions").delete().eq("user_id", userId);
      if (error) throw new Error(error.message);
      return Response.json({ ok: true });
    }

    if (action === "approve" || action === "grant") {
      const cur = await db.from("subscriptions").select("expires_at").eq("user_id", userId).maybeSingle();
      const expires_at = expiryFrom(body, cur.data?.expires_at ?? null);
      if (!expires_at) return Response.json({ error: "Choose a length or a future end date." }, { status: 400 });
      const { error } = await db.from("subscriptions").upsert({
        user_id: userId, expires_at, plan, note: typeof body?.note === "string" ? body.note.slice(0, 300) : null,
        granted_by: auth.email, updated_at: new Date().toISOString()
      }, { onConflict: "user_id" });
      if (error) throw new Error(error.message);
      // A paying customer belongs to the paid version.
      await db.from("members").upsert({ user_id: userId, region: "ph" }, { onConflict: "user_id" });
      if (action === "approve") {
        await db.from("payment_requests").update({ status: "approved", handled_at: new Date().toISOString(), handled_by: auth.email }).eq("id", body.id);
        // A confirmed payment (not a free grant) earns the friend who referred this user their reward.
        await creditSubscription(db, userId).catch(() => {});
      }
      return Response.json({ ok: true, expires_at });
    }

    return Response.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
