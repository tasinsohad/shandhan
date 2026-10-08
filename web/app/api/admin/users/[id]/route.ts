import { verifyAdmin, adminDb, isAdminEmail } from "../../../../../lib/admin";

// One user: detail (GET), account actions (PATCH), and removal (DELETE).
// Admin accounts can't be suspended or deleted from here, so an admin can't
// lock themselves (or another admin) out by mistake.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FOREVER = "876000h"; // ~100 years — Supabase has no "permanent" ban

async function loadTarget(id: string) {
  const db = adminDb();
  const { data, error } = await db.auth.admin.getUserById(id);
  if (error || !data.user) return { db, user: null as any };
  return { db, user: data.user as any };
}

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  if (!UUID.test(params.id)) return Response.json({ error: "Bad user id" }, { status: 400 });

  const { db, user } = await loadTarget(params.id);
  if (!user) return Response.json({ error: "User not found" }, { status: 404 });

  const [prof, saved, cv, evs] = await Promise.all([
    db.from("profiles").select("data, updated_at").eq("user_id", user.id).maybeSingle(),
    db.from("saved_jobs").select("*", { count: "exact", head: true }).eq("user_id", user.id),
    db.from("cvs").select("updated_at").eq("user_id", user.id).maybeSingle(),
    db.from("events").select("id, type, path, meta, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(25)
  ]);
  const p = (prof.data?.data ?? null) as any;
  return Response.json({
    id: user.id,
    email: user.email ?? "",
    profile: p ? {
      fullName: p.fullName ?? "", headline: p.headline ?? "", location: p.location ?? "",
      experienceLevel: p.experienceLevel ?? "", yearsExperience: p.yearsExperience ?? "", education: p.education ?? "",
      skills: Array.isArray(p.skills) ? p.skills.slice(0, 40) : [],
      desiredTitles: Array.isArray(p.desiredTitles) ? p.desiredTitles.slice(0, 20) : [],
      emailAlerts: p.emailAlerts === true
    } : null,
    profile_updated_at: prof.data?.updated_at ?? null,
    saved: saved.count ?? 0,
    cv_updated_at: cv.data?.updated_at ?? null,
    events: evs.data ?? []
  });
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  if (!UUID.test(params.id)) return Response.json({ error: "Bad user id" }, { status: 400 });

  let body: any;
  try { body = await req.json(); } catch { return Response.json({ error: "Bad JSON" }, { status: 400 }); }
  const action = body?.action;

  const { db, user } = await loadTarget(params.id);
  if (!user) return Response.json({ error: "User not found" }, { status: 404 });

  if (action === "suspend" || action === "unsuspend") {
    if (isAdminEmail(user.email)) return Response.json({ error: "Admin accounts can't be suspended." }, { status: 400 });
    const { error } = await db.auth.admin.updateUserById(user.id, { ban_duration: action === "suspend" ? FOREVER : "none" } as any);
    if (error) return Response.json({ error: error.message }, { status: 500 });
    return Response.json({ ok: true });
  }
  if (action === "confirm") {
    const { error } = await db.auth.admin.updateUserById(user.id, { email_confirm: true });
    if (error) return Response.json({ error: error.message }, { status: 500 });
    return Response.json({ ok: true });
  }
  if (action === "alerts_off") {
    // Stop alert emails for this user without touching the rest of their profile.
    const { data } = await db.from("profiles").select("data").eq("user_id", user.id).maybeSingle();
    if (data?.data) {
      const { error } = await db.from("profiles").update({ data: { ...(data.data as any), emailAlerts: false } }).eq("user_id", user.id);
      if (error) return Response.json({ error: error.message }, { status: 500 });
    }
    return Response.json({ ok: true });
  }
  return Response.json({ error: "Unknown action" }, { status: 400 });
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  if (!UUID.test(params.id)) return Response.json({ error: "Bad user id" }, { status: 400 });

  const { db, user } = await loadTarget(params.id);
  if (!user) return Response.json({ error: "User not found" }, { status: 404 });
  if (isAdminEmail(user.email)) return Response.json({ error: "Admin accounts can't be deleted here." }, { status: 400 });

  // Remove the user's data first, then the account itself.
  for (const table of ["saved_jobs", "profiles", "cvs", "alert_sent", "events"]) {
    const { error } = await db.from(table).delete().eq("user_id", user.id);
    if (error) return Response.json({ error: `${table}: ${error.message}` }, { status: 500 });
  }
  const { error } = await db.auth.admin.deleteUser(user.id);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
