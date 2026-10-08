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
    const [users, profs, saved, cvs, evs] = await Promise.all([
      db.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      db.from("profiles").select("user_id, data").limit(5000),
      db.from("saved_jobs").select("user_id").limit(20000),
      db.from("cvs").select("user_id").limit(5000),
      db.from("events").select("user_id, created_at").not("user_id", "is", null).order("created_at", { ascending: false }).limit(8000)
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
      if (!lastActive.has(e.user_id)) lastActive.set(e.user_id, e.created_at); // rows are newest-first
      events30.set(e.user_id, (events30.get(e.user_id) ?? 0) + 1);
    }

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
        events: events30.get(u.id) ?? 0
      };
    });
    list.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
    return Response.json({ users: list });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "users failed" }, { status: 500 });
  }
}
