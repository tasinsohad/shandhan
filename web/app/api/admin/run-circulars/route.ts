import { verifyAdmin, adminDb } from "../../../../lib/admin";
import { collectCirculars } from "../../../../lib/circulars";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  const db = adminDb();
  try {
    const circulars = await collectCirculars();
    let upserted = 0;
    for (let i = 0; i < circulars.length; i += 100) {
      const chunk = circulars.slice(i, i + 100);
      const { error } = await db.from("circulars").upsert(chunk, { onConflict: "source,source_ref" });
      if (error) throw new Error(error.message);
      upserted += chunk.length;
    }
    const graceCut = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
    const ageCut = new Date(Date.now() - 30 * 864e5).toISOString();
    const expired = await db.from("circulars").delete({ count: "exact" }).lt("deadline", graceCut);
    const aged = await db.from("circulars").delete({ count: "exact" }).is("deadline", null).lt("first_seen_at", ageCut);

    return Response.json({ ok: true, fetched: circulars.length, upserted, pruned: (expired.count ?? 0) + (aged.count ?? 0) });
  } catch (e) {
    return Response.json({ ok: false, error: e instanceof Error ? e.message : "failed" }, { status: 502 });
  }
}
