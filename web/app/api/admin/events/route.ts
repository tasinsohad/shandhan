import { verifyAdmin, adminDb } from "../../../../lib/admin";

// Activity feed + aggregates for the admin dashboard.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Row = { id: number; user_id: string | null; session_id: string | null; type: string; path: string | null; meta: any; created_at: string };

export async function GET(req: Request) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  const db = adminDb();
  const since14 = new Date(Date.now() - 14 * 864e5).toISOString();
  try {
    const [recentQ, allCount, users] = await Promise.all([
      db.from("events").select("id, user_id, session_id, type, path, meta, created_at").gt("created_at", since14).order("created_at", { ascending: false }).limit(8000),
      db.from("events").select("id", { count: "exact", head: true }),
      db.auth.admin.listUsers({ page: 1, perPage: 1000 })
    ]);
    const rows = (recentQ.data ?? []) as Row[];
    const emailById = new Map<string, string>();
    for (const u of users.data?.users ?? []) if (u.id && u.email) emailById.set(u.id, u.email);

    const now = Date.now();
    const cut24 = now - 864e5;
    const cut7 = now - 7 * 864e5;
    const in24 = rows.filter((r) => new Date(r.created_at).getTime() > cut24);
    const in7 = rows.filter((r) => new Date(r.created_at).getTime() > cut7);

    const byTypeMap: Record<string, number> = {};
    for (const r of in7) byTypeMap[r.type] = (byTypeMap[r.type] ?? 0) + 1;
    const byType = Object.entries(byTypeMap).map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count);

    const activeUsers = (list: Row[]) => new Set(list.map((r) => r.user_id || `anon:${r.session_id}`).filter(Boolean)).size;

    // 14-day daily counts (oldest → newest).
    const daily: { day: string; count: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now - i * 864e5);
      const key = d.toISOString().slice(0, 10);
      const count = rows.filter((r) => r.created_at.slice(0, 10) === key).length;
      daily.push({ day: key.slice(5), count });
    }

    const recent = rows.slice(0, 60).map((r) => ({
      id: r.id,
      type: r.type,
      path: r.path,
      meta: r.meta ?? {},
      created_at: r.created_at,
      who: r.user_id ? (emailById.get(r.user_id) ?? "user") : "anon"
    }));

    return Response.json({
      totals: { allTime: allCount.count ?? 0, last24h: in24.length, last7d: in7.length },
      activeUsers: { last24h: activeUsers(in24), last7d: activeUsers(in7) },
      byType,
      daily,
      recent
    });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "events failed" }, { status: 500 });
  }
}
