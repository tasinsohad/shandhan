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
  // Optional recipient — defaults to the signed-in admin's address.
  let to = auth.email;
  try {
    const body = await req.json();
    const t = typeof body?.to === "string" ? body.to.trim() : "";
    if (t) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return Response.json({ error: "Enter a valid recipient email." }, { status: 400 });
      to = t;
    }
  } catch { /* no body → send to admin */ }
  try {
    await sendTest(to);
    return Response.json({ ok: true, to });
  } catch (e) {
    return Response.json({ ok: false, error: e instanceof Error ? e.message : "send failed" }, { status: 502 });
  }
}
