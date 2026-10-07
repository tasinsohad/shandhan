import { createClient } from "@supabase/supabase-js";
import { collectCirculars } from "../../../../lib/circulars";

// Scheduled collector for Bangladesh job circulars. Vercel Cron (or any
// scheduler) calls this with `Authorization: Bearer ${CRON_SECRET}`. It fetches
// the circular sources, upserts them (dedup by source+source_ref), then prunes
// expired ones so the table stays small. Writes use the service-role key.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const RETENTION_DAYS = 30;     // no-deadline circulars age out after this
const DEADLINE_GRACE_DAYS = 7; // keep circulars this long after their deadline

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return Response.json({ error: "Supabase service credentials not configured" }, { status: 500 });
  }
  const db = createClient(url, serviceKey, { auth: { persistSession: false } });

  try {
    const circulars = await collectCirculars();
    let upserted = 0;
    // upsert in chunks to keep requests small
    for (let i = 0; i < circulars.length; i += 100) {
      const chunk = circulars.slice(i, i + 100);
      const { error } = await db.from("circulars").upsert(chunk, { onConflict: "source,source_ref" });
      if (error) throw new Error(`upsert: ${error.message}`);
      upserted += chunk.length;
    }

    // prune: expired (deadline + grace) OR no deadline and older than retention
    const graceCut = new Date(Date.now() - DEADLINE_GRACE_DAYS * 864e5).toISOString().slice(0, 10);
    const ageCut = new Date(Date.now() - RETENTION_DAYS * 864e5).toISOString();
    const expired = await db.from("circulars").delete({ count: "exact" }).lt("deadline", graceCut);
    const aged = await db.from("circulars").delete({ count: "exact" }).is("deadline", null).lt("first_seen_at", ageCut);
    const pruned = (expired.count ?? 0) + (aged.count ?? 0);

    return Response.json({ ok: true, fetched: circulars.length, upserted, pruned });
  } catch (e) {
    return Response.json({ ok: false, error: e instanceof Error ? e.message : "cron failed" }, { status: 502 });
  }
}
