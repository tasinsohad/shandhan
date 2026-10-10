import { adminDb } from "../../../../lib/admin";
import { activeSubscription, callerFromReq, memberRegion } from "../../../../lib/membershipServer";
import { FREE_SEARCHES_PER_DAY } from "../../../../lib/region";

// Called before every search in the Philippines version. Subscribers always
// pass; free accounts spend one of the day's searches, counted here on the
// server so clearing the browser doesn't hand them back.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const caller = await callerFromReq(req);
  if (!caller) return Response.json({ allowed: false, reason: "signin" }, { status: 401 });
  const db = adminDb();
  try {
    const region = await memberRegion(db, caller.id, req);
    if (region !== "ph") return Response.json({ allowed: true, subscribed: false, searchesLeft: null });
    if (await activeSubscription(db, caller.id)) return Response.json({ allowed: true, subscribed: true, searchesLeft: null });

    const { data, error } = await db.rpc("use_search", { p_user: caller.id, p_limit: FREE_SEARCHES_PER_DAY });
    if (error) throw new Error(error.message);
    const used = Number(data);
    if (used < 0) return Response.json({ allowed: false, reason: "limit", subscribed: false, searchesLeft: 0 });
    return Response.json({ allowed: true, subscribed: false, searchesLeft: Math.max(0, FREE_SEARCHES_PER_DAY - used) });
  } catch (e) {
    return Response.json({ allowed: false, reason: "error", error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
