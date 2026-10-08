import { verifyAdmin, adminDb } from "../../../../lib/admin";

// Audience stats + recent activity for the admin dashboard. All aggregates come
// from the admin_audience() SQL function, so they stay correct at any volume
// (fetching rows and counting here would silently cap at the API's row limit).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Row = { id: number; user_id: string | null; type: string; path: string | null; meta: any; created_at: string };

export async function GET(req: Request) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  const db = adminDb();
  try {
    const [stats, live, recentQ, users] = await Promise.all([
      db.rpc("admin_audience", { p_days: 30 }),
      db.rpc("admin_live", { p_minutes: 5 }),
      db.from("events").select("id, user_id, type, path, meta, created_at").order("created_at", { ascending: false }).limit(80),
      db.auth.admin.listUsers({ page: 1, perPage: 1000 })
    ]);
    if (stats.error) throw new Error(stats.error.message);

    const emailById = new Map<string, string>();
    for (const u of users.data?.users ?? []) if (u.id && u.email) emailById.set(u.id, u.email);

    const recent = ((recentQ.data ?? []) as Row[]).map((r) => ({
      id: r.id,
      type: r.type,
      path: r.path,
      meta: r.meta ?? {},
      created_at: r.created_at,
      who: r.user_id ? (emailById.get(r.user_id) ?? "user") : "anon"
    }));

    return Response.json({ stats: stats.data, live: live.error ? null : live.data, recent });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "events failed" }, { status: 500 });
  }
}
