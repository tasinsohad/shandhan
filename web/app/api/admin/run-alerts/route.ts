import { verifyAdmin, adminDb } from "../../../../lib/admin";
import { runCircularAlerts } from "../../../../lib/alertsRun";

// Manually match current circulars against opted-in profiles and email digests.
// Job alerts fire from real searches (see /api/alerts/ingest), so this covers the
// circular side on demand; it otherwise runs daily inside the circular cron.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  try {
    const result = await runCircularAlerts(adminDb());
    return Response.json(result);
  } catch (e) {
    return Response.json({ ok: false, error: e instanceof Error ? e.message : "run failed" }, { status: 502 });
  }
}
