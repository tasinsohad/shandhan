import { verifyAdmin, adminDb } from "../../../../../../lib/admin";

// Activate (PATCH) or remove (DELETE) a configured AI provider.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  const db = adminDb();
  // Exactly one active provider.
  await db.from("ai_providers").update({ is_active: false }).eq("is_active", true);
  const { error } = await db.from("ai_providers").update({ is_active: true }).eq("id", params.id);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  const db = adminDb();
  const { error } = await db.from("ai_providers").delete().eq("id", params.id);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
