import { verifyAdmin } from "../../../../lib/admin";
import { emailConfigured, sendTest } from "../../../../lib/email";

// Send a test alert email to the signed-in admin, to verify Gmail is wired up.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  if (!emailConfigured()) {
    return Response.json({ error: "Set GMAIL_USER and GMAIL_APP_PASSWORD to enable email." }, { status: 400 });
  }
  try {
    await sendTest(auth.email);
    return Response.json({ ok: true, to: auth.email });
  } catch (e) {
    return Response.json({ ok: false, error: e instanceof Error ? e.message : "send failed" }, { status: 502 });
  }
}
