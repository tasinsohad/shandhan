import { verifyAdmin } from "../../../../../lib/admin";
import { listModels } from "../../../../../lib/ai";

// List the models available for a base URL + API key (so the admin can pick one
// before saving). Does not store anything.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  let body: any;
  try { body = await req.json(); } catch { return Response.json({ error: "Bad JSON" }, { status: 400 }); }
  const base_url = typeof body?.base_url === "string" ? body.base_url : "";
  const api_key = typeof body?.api_key === "string" ? body.api_key : "";
  if (!base_url || !api_key) return Response.json({ error: "base_url and api_key are required" }, { status: 400 });

  try {
    const models = await listModels(base_url, api_key);
    return Response.json({ ok: true, models });
  } catch (e) {
    return Response.json({ ok: false, error: e instanceof Error ? e.message : "Failed to list models" }, { status: 502 });
  }
}
