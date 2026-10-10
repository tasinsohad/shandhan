import { createClient } from "@supabase/supabase-js";

// Keep-alive: a cheap DB touch so the Supabase free tier doesn't pause after a
// week of inactivity. Point a free external scheduler (cron-job.org, UptimeRobot,
// a GitHub Action) at this URL every few hours. Public, no secrets, read-only.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    return Response.json({ ok: false, error: "Supabase not configured" }, { status: 500 });
  }
  try {
    const sb = createClient(url, anon, { auth: { persistSession: false }, global: { fetch: (i: any, o: any) => fetch(i, { ...o, cache: "no-store" }) } });
    const { count, error } = await sb.from("circulars").select("id", { count: "exact", head: true });
    if (error) throw error;
    return Response.json({ ok: true, ts: new Date().toISOString(), circulars: count ?? 0 });
  } catch (e) {
    return Response.json({ ok: false, error: e instanceof Error ? e.message : "ping failed" }, { status: 502 });
  }
}
