import { createClient } from "@supabase/supabase-js";
import type { Job } from "../../../../lib/parse";
import { adminDb } from "../../../../lib/admin";
import { runJobAlerts } from "../../../../lib/alertsRun";

// Search-driven job alerts. The browser posts the jobs a signed-in user just
// searched; we match them against EVERY opted-in profile and email whoever fits.
// Requires a valid Supabase user token (keeps the endpoint from being a spam
// vector) but the matching spans all users, not just the caller.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_JOBS = 400;

function sanitize(raw: any): Job | null {
  if (!raw || typeof raw !== "object") return null;
  const apply_link = typeof raw.apply_link === "string" ? raw.apply_link : "";
  const title = typeof raw.title === "string" ? raw.title : "";
  if (!apply_link || !title) return null;
  return {
    id: String(raw.id ?? apply_link),
    title,
    company: typeof raw.company === "string" ? raw.company : "Unknown",
    location: typeof raw.location === "string" ? raw.location : "—",
    region: typeof raw.region === "string" ? raw.region : "Other",
    category: typeof raw.category === "string" ? raw.category : "General",
    tech_tags: Array.isArray(raw.tech_tags) ? raw.tech_tags.filter((t: any) => typeof t === "string").slice(0, 12) : [],
    salary: typeof raw.salary === "string" ? raw.salary : "Not disclosed",
    posted: typeof raw.posted === "string" ? raw.posted : "Recent",
    ts: typeof raw.ts === "number" ? raw.ts : 0,
    workMode: (raw.workMode === "Remote" || raw.workMode === "Hybrid" || raw.workMode === "Onsite") ? raw.workMode : "",
    source: typeof raw.source === "string" ? raw.source : "",
    apply_link,
    snippet: typeof raw.snippet === "string" ? raw.snippet.slice(0, 1000) : ""
  } as Job;
}

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) return Response.json({ error: "Server not configured" }, { status: 500 });

  // Must be a signed-in user (any user) — limits abuse of the fan-out.
  const header = req.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return Response.json({ error: "Not signed in" }, { status: 401 });
  const sb = createClient(url, anon, { auth: { persistSession: false } });
  const { data: u, error: authErr } = await sb.auth.getUser(token);
  if (authErr || !u.user) return Response.json({ error: "Invalid session" }, { status: 401 });

  let body: any;
  try { body = await req.json(); } catch { return Response.json({ error: "Bad JSON" }, { status: 400 }); }
  const incoming: Job[] = Array.isArray(body?.jobs)
    ? body.jobs.slice(0, MAX_JOBS).map(sanitize).filter(Boolean)
    : [];
  if (incoming.length === 0) return Response.json({ ok: true, optedIn: 0, emailed: 0, items: 0 });

  try {
    const result = await runJobAlerts(adminDb(), incoming);
    return Response.json(result);
  } catch (e) {
    return Response.json({ ok: false, error: e instanceof Error ? e.message : "alert run failed" }, { status: 502 });
  }
}
