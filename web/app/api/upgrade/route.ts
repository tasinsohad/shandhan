import { adminDb } from "../../../lib/admin";
import { callerFromReq, membershipFor, upgradeSettings } from "../../../lib/membershipServer";

// The upgrade page: prices and payment instructions (set by the admin), and
// "I've paid" requests that the admin then approves.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const db = adminDb();
  try {
    const settings = await upgradeSettings(db);
    const caller = await callerFromReq(req);
    if (!caller) return Response.json({ settings, signedIn: false });
    const [state, last] = await Promise.all([
      membershipFor(caller, req),
      db.from("payment_requests").select("plan, reference, status, created_at").eq("user_id", caller.id).order("created_at", { ascending: false }).limit(1)
    ]);
    return Response.json({ settings, signedIn: true, state, lastRequest: last.data?.[0] ?? null });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const caller = await callerFromReq(req);
  if (!caller) return Response.json({ error: "Please sign in first." }, { status: 401 });
  let body: any;
  try { body = await req.json(); } catch { return Response.json({ error: "Bad request" }, { status: 400 }); }
  const plan = typeof body?.plan === "string" ? body.plan.slice(0, 40) : "";
  const reference = typeof body?.reference === "string" ? body.reference.trim().slice(0, 120) : "";
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 300) : "";
  if (reference.length < 3) return Response.json({ error: "Enter the payment reference number." }, { status: 400 });

  const db = adminDb();
  try {
    const settings = await upgradeSettings(db);
    if (!settings.plans.some((p) => p.id === plan)) return Response.json({ error: "Choose a plan." }, { status: 400 });
    const pending = await db.from("payment_requests").select("id", { count: "exact", head: true }).eq("user_id", caller.id).eq("status", "pending");
    if ((pending.count ?? 0) > 0) return Response.json({ error: "You already have a request waiting for approval." }, { status: 409 });
    const { error } = await db.from("payment_requests").insert({ user_id: caller.id, plan, reference, note: note || null });
    if (error) throw new Error(error.message);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
