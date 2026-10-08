import { createClient } from "@supabase/supabase-js";
import { adminDb } from "../../../../lib/admin";
import { chatComplete, type ChatMessage } from "../../../../lib/ai";

// AI help for the CV builder, powered by the admin-configured provider.
// Signed-in users only. Returns a friendly error if no provider is set up.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return Response.json({ error: "Server not configured" }, { status: 500 });

  // Must be signed in (AI is an account feature).
  const header = req.headers.get("authorization") || "";
  const tok = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!tok) return Response.json({ error: "Not signed in" }, { status: 401 });
  const sb = createClient(url, anon, { auth: { persistSession: false } });
  const { data: u, error: authErr } = await sb.auth.getUser(tok);
  if (authErr || !u.user) return Response.json({ error: "Invalid session" }, { status: 401 });

  let body: any;
  try { body = await req.json(); } catch { return Response.json({ error: "Bad JSON" }, { status: 400 }); }
  const task = body?.task;

  let messages: ChatMessage[];
  if (task === "summary") {
    const headline = String(body?.headline || "").slice(0, 120);
    const years = String(body?.years || "").slice(0, 10);
    const skills = Array.isArray(body?.skills) ? body.skills.slice(0, 20).join(", ") : "";
    const roles = Array.isArray(body?.experienceTitles) ? body.experienceTitles.slice(0, 6).join(", ") : "";
    messages = [
      { role: "system", content: "You are a professional CV writer. Write ATS-friendly, concise, truthful content. No placeholders, no markdown, plain text only." },
      { role: "user", content: `Write a 2-3 sentence professional summary for a CV. Role/target: ${headline || "professional"}. Years of experience: ${years || "n/a"}. Key skills: ${skills || "n/a"}. Past roles: ${roles || "n/a"}. Do not start with "I". Return only the summary text.` }
    ];
  } else if (task === "bullets") {
    const role = String(body?.role || "").slice(0, 120);
    const company = String(body?.company || "").slice(0, 120);
    const text = String(body?.text || "").slice(0, 2000);
    if (!text.trim()) return Response.json({ error: "Nothing to rewrite" }, { status: 400 });
    messages = [
      { role: "system", content: "You rewrite work descriptions into strong, ATS-friendly CV bullet points. Start each with a past-tense action verb, quantify impact where plausible, keep each to one line. No markdown, no numbering, no leading dashes." },
      { role: "user", content: `Role: ${role || "n/a"}${company ? ` at ${company}` : ""}. Rewrite the following into 3-4 achievement-oriented bullet points, one per line:\n\n${text}` }
    ];
  } else {
    return Response.json({ error: "Unknown task" }, { status: 400 });
  }

  try {
    const out = await chatComplete(adminDb(), messages, { maxTokens: 400, temperature: 0.6 });
    if (task === "bullets") {
      const bullets = out.split("\n").map((l) => l.replace(/^[\s•\-*\d.)]+/, "").trim()).filter(Boolean).slice(0, 6);
      return Response.json({ ok: true, bullets });
    }
    return Response.json({ ok: true, text: out.trim() });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "AI request failed";
    const code = /no ai provider/i.test(msg) ? 400 : 502;
    return Response.json({ ok: false, error: msg }, { status: code });
  }
}
