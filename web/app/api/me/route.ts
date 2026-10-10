import { callerFromReq, geoRegion, membershipFor } from "../../../lib/membershipServer";

// The caller's version and plan. Signed-out visitors get the version for their
// location; accounts get the version saved on the account.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const caller = await callerFromReq(req);
  if (!caller) return Response.json({ signedIn: false, region: geoRegion(req), subscribed: false, expiresAt: null, searchesLeft: null, pendingRequest: false });
  try {
    return Response.json({ signedIn: true, ...(await membershipFor(caller, req)) });
  } catch {
    return Response.json({ error: "membership unavailable" }, { status: 500 });
  }
}
