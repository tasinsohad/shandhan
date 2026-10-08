import { verifyAdmin, adminDb } from "../../../../../lib/admin";
import { maskKey } from "../../../../../lib/ai";

// List configured AI providers (keys masked) and add a new one (made active).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  const db = adminDb();
  const { data, error } = await db
    .from("ai_providers")
    .select("id, label, base_url, model, is_active, api_key, created_at")
    .order("created_at", { ascending: false });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const providers = (data ?? []).map((p: any) => ({
    id: p.id, label: p.label, base_url: p.base_url, model: p.model,
    is_active: p.is_active, key_masked: maskKey(p.api_key), created_at: p.created_at
  }));
  return Response.json({ providers });
}

export async function POST(req: Request) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  let body: any;
  try { body = await req.json(); } catch { return Response.json({ error: "Bad JSON" }, { status: 400 }); }
  const label = (typeof body?.label === "string" ? body.label : "").trim();
  const base_url = (typeof body?.base_url === "string" ? body.base_url : "").trim();
  const api_key = (typeof body?.api_key === "string" ? body.api_key : "").trim();
  const model = (typeof body?.model === "string" ? body.model : "").trim();
  if (!label || !base_url || !api_key || !model) {
    return Response.json({ error: "label, base_url, api_key and model are all required" }, { status: 400 });
  }

  const db = adminDb();
  // New provider becomes the active one.
  await db.from("ai_providers").update({ is_active: false }).eq("is_active", true);
  const { data, error } = await db
    .from("ai_providers")
    .insert({ label, base_url, api_key, model, is_active: true })
    .select("id")
    .single();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true, id: data?.id });
}
