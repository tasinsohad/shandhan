import { verifyAdmin, adminDb } from "../../../../lib/admin";
import { allRows, cleanReferralSettings, referralSettings, referralSummary, summarize } from "../../../../lib/referralServer";

// Admin side of the referral programme: reward amounts, who has referred whom,
// what each referrer is owed, and recording payouts.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  const db = adminDb();
  try {
    const [settings, rows, payouts, users] = await Promise.all([
      referralSettings(db),
      allRows<any>((a, b) => db.from("referrals").select("*").order("created_at", { ascending: false }).range(a, b)),
      allRows<any>((a, b) => db.from("referral_payouts").select("*").order("created_at", { ascending: false }).range(a, b)),
      db.auth.admin.listUsers({ page: 1, perPage: 1000 })
    ]);
    const email = new Map<string, string>();
    for (const u of users.data?.users ?? []) email.set(u.id, u.email ?? "");

    const byReferrer = new Map<string, { rows: any[]; payouts: any[] }>();
    const bucket = (id: string) => byReferrer.get(id) ?? byReferrer.set(id, { rows: [], payouts: [] }).get(id)!;
    for (const r of rows) bucket(r.referrer_id).rows.push(r);
    for (const p of payouts) bucket(p.user_id).payouts.push(p);
    const referrers = Array.from(byReferrer, ([user_id, v]) => ({ user_id, email: email.get(user_id) ?? "", ...summarize(v.rows, v.payouts) }))
      .sort((a, b) => b.balance - a.balance || b.joined - a.joined);

    return Response.json({
      settings,
      totals: summarize(rows, payouts),
      referrers,
      recent: rows.slice(0, 50).map((r) => ({
        id: r.id, created_at: r.created_at, paid_at: r.paid_at,
        reward: Number(r.signup_reward) + Number(r.paid_reward),
        referrer: email.get(r.referrer_id) ?? r.referrer_id, referred: email.get(r.referred_id) ?? r.referred_id
      })),
      payouts: payouts.slice(0, 30).map((p) => ({ id: p.id, email: email.get(p.user_id) ?? p.user_id, amount: Number(p.amount), note: p.note, created_at: p.created_at }))
    });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await verifyAdmin(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  let body: any;
  try { body = await req.json(); } catch { return Response.json({ error: "Bad request" }, { status: 400 }); }
  const db = adminDb();

  try {
    if (body?.action === "save_settings") {
      const { error } = await db.from("app_settings").upsert({ key: "ph_referral", value: cleanReferralSettings(body), updated_at: new Date().toISOString() });
      if (error) throw new Error(error.message);
      return Response.json({ ok: true });
    }

    if (body?.action === "payout") {
      if (!UUID.test(body.user_id || "")) return Response.json({ error: "Unknown user" }, { status: 400 });
      const paid = Math.round(Number(body.amount) * 100) / 100;
      if (!Number.isFinite(paid) || paid <= 0) return Response.json({ error: "Enter the amount you paid." }, { status: 400 });
      const { balance } = await referralSummary(db, body.user_id);
      if (paid > balance) return Response.json({ error: `That is more than this person is owed (${balance}).` }, { status: 400 });
      const { error } = await db.from("referral_payouts").insert({
        user_id: body.user_id, amount: paid, paid_by: auth.email,
        note: typeof body.note === "string" && body.note.trim() ? body.note.trim().slice(0, 300) : null
      });
      if (error) throw new Error(error.message);
      return Response.json({ ok: true });
    }

    return Response.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
