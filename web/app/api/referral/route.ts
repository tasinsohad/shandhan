import { adminDb } from "../../../lib/admin";
import { callerFromReq, memberRegion } from "../../../lib/membershipServer";
import { claimReferral, ensureCode, referralSettings, referralSummary } from "../../../lib/referralServer";

// The refer page: an account's share code and what its referrals have earned
// (GET), and crediting a new account to the friend whose link it came through (POST).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const caller = await callerFromReq(req);
  if (!caller) return Response.json({ signedIn: false });
  const db = adminDb();
  try {
    const [settings, region] = await Promise.all([referralSettings(db), memberRegion(db, caller.id, req)]);
    if (region !== "ph" || !settings.enabled) return Response.json({ signedIn: true, available: false });
    const [code, summary] = await Promise.all([ensureCode(db, caller.id), referralSummary(db, caller.id)]);
    const { enabled: _enabled, ...shown } = settings;
    return Response.json({ signedIn: true, available: true, code, summary, settings: shown });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const caller = await callerFromReq(req);
  if (!caller) return Response.json({ ok: false, final: false, reason: "signin" }, { status: 401 });
  let body: any;
  try { body = await req.json(); } catch { return Response.json({ ok: false, final: true, reason: "bad_request" }, { status: 400 }); }
  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  try {
    return Response.json(await claimReferral(adminDb(), caller, code, req));
  } catch {
    return Response.json({ ok: false, final: false, reason: "error" }, { status: 500 });
  }
}
