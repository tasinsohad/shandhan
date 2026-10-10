import { createClient } from "@supabase/supabase-js";
import { adminDb } from "../../../lib/admin";

// Records a single product-analytics event. Anonymous allowed; if a valid user
// token is sent, the event is tied to that account. Only allowlisted event types
// are accepted, and meta is size-capped. Fire-and-forget from the client.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED = new Set([
  "page_view", "search", "job_open", "job_apply", "job_save",
  "cv_download", "cv_ai", "circular_open", "signin", "signup",
  "profile_save", "alerts_toggle", "filter", "upgrade_view", "payment_request"
]);

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) return Response.json({ ok: false }, { status: 200 });

  let body: any;
  try { body = await req.json(); } catch { return Response.json({ ok: false }, { status: 200 }); }

  const type = typeof body?.type === "string" ? body.type : "";
  if (!ALLOWED.has(type)) return Response.json({ ok: false }, { status: 200 });

  const session_id = typeof body?.sid === "string" ? body.sid.slice(0, 64) : null;
  const path = typeof body?.path === "string" ? body.path.slice(0, 200) : null;
  let meta: Record<string, unknown> = {};
  if (body?.meta && typeof body.meta === "object") {
    try { meta = JSON.parse(JSON.stringify(body.meta)); } catch { meta = {}; }
    if (JSON.stringify(meta).length > 1000) meta = {}; // keep it small
  }

  // Attach the user if a valid token came along (optional).
  let user_id: string | null = null;
  const header = req.headers.get("authorization") || "";
  const tok = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (tok) {
    try {
      const sb = createClient(url, anon, { auth: { persistSession: false } });
      const { data } = await sb.auth.getUser(tok);
      user_id = data.user?.id ?? null;
    } catch { /* anon */ }
  }

  try {
    await adminDb().from("events").insert({ user_id, session_id, type, path, meta });
  } catch { /* best-effort */ }
  return Response.json({ ok: true });
}
