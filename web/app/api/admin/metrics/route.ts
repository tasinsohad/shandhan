import { verifyAdmin, adminDb } from "../../../../lib/admin";
import { emailConfigured } from "../../../../lib/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  const db = adminDb();
  try {
    const [profiles, saved, circulars, circMeta, users, profData] = await Promise.all([
      db.from("profiles").select("*", { count: "exact", head: true }),
      db.from("saved_jobs").select("*", { count: "exact", head: true }),
      db.from("circulars").select("*", { count: "exact", head: true }),
      db.from("circulars").select("type,source,notified_at,first_seen_at"),
      db.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      db.from("profiles").select("data").limit(5000)
    ]);

    const rows = (circMeta.data ?? []) as Array<{ type: string; source: string; notified_at: string | null; first_seen_at: string }>;
    const tally = (key: "type" | "source") => {
      const m: Record<string, number> = {};
      for (const r of rows) m[r[key]] = (m[r[key]] ?? 0) + 1;
      return Object.entries(m).map(([k, v]) => ({ key: k, count: v })).sort((a, b) => b.count - a.count);
    };
    const dayAgo = Date.now() - 864e5;
    const circNew24h = rows.filter((r) => new Date(r.first_seen_at).getTime() > dayAgo).length;

    const userList = (users.data?.users ?? []).map((u) => ({
      id: u.id,
      email: u.email ?? "",
      created_at: u.created_at,
      last_sign_in_at: u.last_sign_in_at ?? null,
      confirmed: Boolean(u.email_confirmed_at)
    }));
    userList.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));

    const optedIn = ((profData.data ?? []) as Array<{ data: any }>).filter((r) => r?.data?.emailAlerts === true).length;

    return Response.json({
      counts: {
        users: userList.length,
        profiles: profiles.count ?? 0,
        savedJobs: saved.count ?? 0,
        circulars: circulars.count ?? 0,
        circularsNew24h: circNew24h
      },
      circularsByType: tally("type"),
      circularsBySource: tally("source"),
      users: userList.slice(0, 100),
      email: { configured: emailConfigured(), optedIn }
    });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "metrics failed" }, { status: 500 });
  }
}
