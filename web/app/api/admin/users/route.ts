import { verifyAdmin, adminDb, isAdminEmail } from "../../../../lib/admin";

// All users, enriched with what the admin needs to manage them: account state,
// profile summary, and usage (saved jobs, CV, email alerts, last activity).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  const db = adminDb();
  try {
    const [users, profs, saved, cvs, evs, members, subs] = await Promise.all([
      db.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      db.from("profiles").select("user_id, data").limit(5000),
      db.from("saved_jobs").select("user_id").limit(20000),
      db.from("cvs").select("user_id").limit(5000),
      db.rpc("admin_user_activity"),
      db.from("members").select("user_id, region").limit(5000),
      db.from("subscriptions").select("user_id, expires_at").limit(5000)
        // aggregated in SQL: fetching rows would cap at the API row limit
    ]);
    if (users.error) throw new Error(users.error.message);

    const profile = new Map<string, any>();
    for (const p of (profs.data ?? []) as any[]) profile.set(p.user_id, p.data ?? {});
    const savedCount = new Map<string, number>();
    for (const s of (saved.data ?? []) as any[]) savedCount.set(s.user_id, (savedCount.get(s.user_id) ?? 0) + 1);
    const hasCv = new Set(((cvs.data ?? []) as any[]).map((c) => c.user_id));
    const lastActive = new Map<string, string>();
    const events30 = new Map<string, number>();
    for (const e of (evs.data ?? []) as any[]) {
      if (e.last_active) lastActive.set(e.user_id, e.last_active);
      events30.set(e.user_id, Number(e.events) || 0);
    }

    const regionOf = new Map<string, string>();
    for (const m of (members.data ?? []) as any[]) regionOf.set(m.user_id, m.region);
    const subUntil = new Map<string, string>();
    for (const s of (subs.data ?? []) as any[]) subUntil.set(s.user_id, s.expires_at);

    const now = Date.now();
    const list = (users.data?.users ?? []).map((u: any) => {
      const p = profile.get(u.id);
      return {
        id: u.id,
        email: u.email ?? "",
        created_at: u.created_at,
        last_sign_in_at: u.last_sign_in_at ?? null,
        confirmed: Boolean(u.email_confirmed_at),
        suspended: Boolean(u.banned_until && new Date(u.banned_until).getTime() > now),
        is_admin: isAdminEmail(u.email),
        name: p?.fullName || "",
        headline: p?.headline || "",
        has_profile: Boolean(p),
        email_alerts: p?.emailAlerts === true,
        saved: savedCount.get(u.id) ?? 0,
        has_cv: hasCv.has(u.id),
        last_active: lastActive.get(u.id) ?? null,
        events: events30.get(u.id) ?? 0,
        region: regionOf.get(u.id) === "ph" ? "ph" : "bd",
        sub_expires: subUntil.get(u.id) ?? null,
        subscribed: subUntil.has(u.id) && new Date(subUntil.get(u.id) as string).getTime() > now
      };
    });
    list.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
    return Response.json({ users: list });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "users failed" }, { status: 500 });
  }
}
