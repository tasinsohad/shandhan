import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { collectCirculars } from "../../../../lib/circulars";
import { runCircularAlerts } from "../../../../lib/alertsRun";

// Scheduled collector for Bangladesh job circulars. Vercel Cron (or any
// scheduler) calls this with `Authorization: Bearer ${CRON_SECRET}`. It fetches
// the circular sources, upserts them (dedup by source+source_ref), then prunes
// expired ones so the table stays small. Writes use the service-role key.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const RETENTION_DAYS = 30;     // no-deadline circulars age out after this
const DEADLINE_GRACE_DAYS = 7; // keep circulars this long after their deadline
const TELEGRAM_BATCH = 8;      // max new circulars posted to Telegram per run

function esc(s: string) {
  return (s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Broadcast the newest not-yet-notified circulars to a Telegram channel, then
 *  mark the whole backlog notified so it isn't re-posted. No-op unless
 *  TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are set. */
async function notifyTelegram(db: SupabaseClient<any>): Promise<number> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return 0;

  const { data } = await db
    .from("circulars")
    .select("title, organization, type, deadline, apply_link")
    .eq("region", "bd")
    .is("notified_at", null)
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("first_seen_at", { ascending: false })
    .limit(TELEGRAM_BATCH);
  const fresh = (data ?? []) as Array<{ title: string; organization: string | null; type: string; deadline: string | null; apply_link: string }>;

  let sent = 0;
  for (const c of fresh) {
    const lines = [
      `🆕 <b>${esc(c.title)}</b>`,
      c.organization ? esc(c.organization) : "",
      `#${c.type}${c.deadline ? ` · 🗓 closes ${c.deadline}` : ""}`,
      c.apply_link
    ].filter(Boolean);
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text: lines.join("\n"), parse_mode: "HTML", disable_web_page_preview: false })
      });
      if (res.ok) sent++;
    } catch { /* ignore a single failed post */ }
    await new Promise((r) => setTimeout(r, 300)); // stay under Telegram rate limits
  }

  // Clear the whole unnotified backlog so old circulars aren't posted later.
  await db.from("circulars").update({ notified_at: new Date().toISOString() }).is("notified_at", null);
  return sent;
}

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
  const db = createClient<any>(url, serviceKey, { auth: { persistSession: false } });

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

    // prune analytics events older than ~90 days
    try {
      const eventsCut = new Date(Date.now() - 90 * 864e5).toISOString();
      await db.from("events").delete().lt("created_at", eventsCut);
    } catch { /* non-fatal */ }

    const notified = await notifyTelegram(db);

    // Email opted-in users whose profile matches the freshly collected circulars.
    const alerts = await runCircularAlerts(db).catch((e) => ({ ok: false, reason: e instanceof Error ? e.message : "failed", optedIn: 0, emailed: 0, items: 0 }));

    return Response.json({ ok: true, fetched: circulars.length, upserted, pruned, notified, alerts });
  } catch (e) {
    return Response.json({ ok: false, error: e instanceof Error ? e.message : "cron failed" }, { status: 502 });
  }
}
