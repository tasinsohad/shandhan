import { verifyAdmin, adminDb } from "../../../../lib/admin";

// Audience stats + recent activity for the admin dashboard. All aggregates come
// from the admin_audience() SQL function, so they stay correct at any volume
// (fetching rows and counting here would silently cap at the API's row limit).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Row = { id: number; user_id: string | null; session_id: string | null; type: string; path: string | null; meta: any; created_at: string };

export async function GET(req: Request) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  const db = adminDb();
  try {
    const [stats, live, recentQ, users] = await Promise.all([
      db.rpc("admin_audience", { p_days: 30 }),
      db.rpc("admin_live", { p_minutes: 5 }),
      db.from("events").select("id, user_id, session_id, type, path, meta, created_at").or("path.is.null,path.not.like./admin%").order("created_at", { ascending: false }).limit(600),
      db.auth.admin.listUsers({ page: 1, perPage: 1000 })
    ]);
    if (stats.error) throw new Error(stats.error.message);

    const emailById = new Map<string, string>();
    for (const u of users.data?.users ?? []) if (u.id && u.email) emailById.set(u.id, u.email);

    const rows = (recentQ.data ?? []) as Row[];
    // One person = one account, or one browser when there is no account. A
    // browser that signs up part-way through keeps its earlier anonymous steps.
    const sessionUser = new Map<string, string>();
    for (const r of rows) if (r.user_id && r.session_id) sessionUser.set(r.session_id, r.user_id);
    const owner = (r: Row) => r.user_id ?? (r.session_id ? sessionUser.get(r.session_id) : undefined) ?? null;
    const label = (r: Row) => {
      const uid = owner(r);
      return uid ? (emailById.get(uid) ?? "user") : `Visitor ${(r.session_id ?? "").replace(/-/g, "").slice(0, 4) || "?"}`;
    };
    const recent = rows.slice(0, 150).map((r) => ({
      id: r.id, type: r.type, path: r.path, meta: r.meta ?? {}, created_at: r.created_at,
      who: label(r), anon: !owner(r)
    }));

    // The same rows grouped per person: what each recent visitor did, in order.
    const byPerson = new Map<string, { key: string; who: string; anon: boolean; first: string; last: string; count: number; steps: typeof recent }>();
    for (const r of rows) {
      const uid = owner(r);
      const key = uid ?? `a:${r.session_id ?? "unknown"}`;
      let g = byPerson.get(key);
      if (!g) { g = { key, who: label(r), anon: !uid, first: r.created_at, last: r.created_at, count: 0, steps: [] }; byPerson.set(key, g); }
      g.first = r.created_at; g.count++;           // rows are newest first
      if (g.steps.length < 25) g.steps.push({ id: r.id, type: r.type, path: r.path, meta: r.meta ?? {}, created_at: r.created_at, who: g.who, anon: g.anon });
    }
    const people = Array.from(byPerson.values()).slice(0, 40);

    return Response.json({ stats: stats.data, live: live.error ? null : live.data, recent, people });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "events failed" }, { status: 500 });
  }
}
