// Server-side alert delivery, shared by the daily circular cron and the
// search-driven job ingest endpoint. Matches new items against every opted-in
// profile, de-dupes against alert_sent, respects a per-user cooldown, and emails
// a digest. Service-role client required.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Job } from "./parse";
import { matchJob } from "./match";
import { EMPTY_PROFILE, type Profile } from "./profile";
import {
  matchCircular, circularRelevant, canMatch, jobKey, circKey,
  JOB_ALERT_THRESHOLD, ALERT_COOLDOWN_MS, DIGEST_MAX, type CircularLite
} from "./alerts";
import { emailConfigured, sendDigest, type DigestJob, type DigestCircular } from "./email";

export type AlertRunResult = {
  ok: boolean;
  reason?: string;
  optedIn: number;
  emailed: number;    // users who received a digest
  items: number;      // total items emailed
};

type OptedUser = { uid: string; profile: Profile; email: string | null; lastSent: number };

/** All users with email alerts on and enough profile signal to match. */
async function loadOptedUsers(db: SupabaseClient<any>): Promise<OptedUser[]> {
  const { data: rows } = await db
    .from("profiles")
    .select("user_id, data, alerts_last_sent_at")
    .limit(5000);
  const candidates = (rows ?? [])
    .map((r: any) => ({
      uid: r.user_id as string,
      profile: { ...EMPTY_PROFILE, ...(r.data ?? {}) } as Profile,
      lastSent: r.alerts_last_sent_at ? new Date(r.alerts_last_sent_at).getTime() : 0
    }))
    .filter((u: { profile: Profile }) => u.profile.emailAlerts === true && canMatch(u.profile));
  if (candidates.length === 0) return [];

  // Map user_id -> email (service-role listing).
  const emails = new Map<string, string>();
  try {
    const { data } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
    for (const u of data?.users ?? []) if (u.id && u.email) emails.set(u.id, u.email);
  } catch { /* leave emails empty; users without a known address are skipped */ }

  return candidates.map((u: { uid: string; profile: Profile; lastSent: number }) => ({ ...u, email: emails.get(u.uid) ?? null }));
}

/** Keys this user has already been emailed, among `keys`. */
async function alreadySent(db: SupabaseClient<any>, uid: string, keys: string[]): Promise<Set<string>> {
  if (keys.length === 0) return new Set();
  const { data } = await db.from("alert_sent").select("item_key").eq("user_id", uid).in("item_key", keys);
  return new Set((data ?? []).map((r: any) => r.item_key as string));
}

async function recordSent(db: SupabaseClient<any>, uid: string, keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const now = new Date().toISOString();
  await db.from("alert_sent").upsert(keys.map((k) => ({ user_id: uid, item_key: k, sent_at: now })), { onConflict: "user_id,item_key" });
  await db.from("profiles").update({ alerts_last_sent_at: now }).eq("user_id", uid);
}

function cooldownActive(u: OptedUser): boolean {
  return u.lastSent > 0 && Date.now() - u.lastSent < ALERT_COOLDOWN_MS;
}

/** Match a batch of freshly-searched jobs against every opted-in profile. */
export async function runJobAlerts(db: SupabaseClient<any>, incoming: Job[]): Promise<AlertRunResult> {
  if (!emailConfigured()) return { ok: false, reason: "email_not_configured", optedIn: 0, emailed: 0, items: 0 };
  const jobs = (incoming ?? []).filter((j) => j && j.apply_link && j.title);
  if (jobs.length === 0) return { ok: true, optedIn: 0, emailed: 0, items: 0 };

  const users = await loadOptedUsers(db);
  let emailed = 0, items = 0;

  for (const u of users) {
    if (!u.email || cooldownActive(u)) continue;
    const scored = jobs
      .map((j) => ({ j, m: matchJob(j, u.profile) }))
      .filter((x) => x.m.score >= JOB_ALERT_THRESHOLD)
      .sort((a, b) => b.m.score - a.m.score);
    if (scored.length === 0) continue;

    const keys = scored.map((x) => jobKey(x.j.apply_link));
    const sent = await alreadySent(db, u.uid, keys);
    const fresh = scored.filter((x) => !sent.has(jobKey(x.j.apply_link))).slice(0, DIGEST_MAX);
    if (fresh.length === 0) continue;

    const digestJobs: DigestJob[] = fresh.map((x) => ({
      title: x.j.title, company: x.j.company, location: x.j.location, score: x.m.score, apply_link: x.j.apply_link, source: x.j.source
    }));
    try {
      await sendDigest(u.email, { name: u.profile.fullName || undefined, jobs: digestJobs, circulars: [] });
      await recordSent(db, u.uid, fresh.map((x) => jobKey(x.j.apply_link)));
      emailed++; items += fresh.length;
    } catch { /* skip this user on send failure; retried next ingest */ }
  }
  return { ok: true, optedIn: users.length, emailed, items };
}

/** Match recently-collected circulars against every opted-in profile. */
export async function runCircularAlerts(db: SupabaseClient<any>): Promise<AlertRunResult> {
  if (!emailConfigured()) return { ok: false, reason: "email_not_configured", optedIn: 0, emailed: 0, items: 0 };

  const sinceIso = new Date(Date.now() - 7 * 864e5).toISOString();
  const { data: rows } = await db
    .from("circulars")
    .select("id, title, organization, type, location, deadline, excerpt, apply_link, first_seen_at")
    .eq("region", "bd")
    .gt("first_seen_at", sinceIso)
    .order("first_seen_at", { ascending: false })
    .limit(400);
  const circulars = (rows ?? []) as CircularLite[];
  if (circulars.length === 0) return { ok: true, optedIn: 0, emailed: 0, items: 0 };

  const users = await loadOptedUsers(db);
  let emailed = 0, items = 0;

  for (const u of users) {
    if (!u.email || cooldownActive(u)) continue;
    const scored = circulars
      .map((c) => ({ c, m: matchCircular(u.profile, c) }))
      .filter((x) => circularRelevant(x.m))
      .sort((a, b) => b.m.score - a.m.score);
    if (scored.length === 0) continue;

    const keys = scored.map((x) => circKey(x.c.id));
    const sent = await alreadySent(db, u.uid, keys);
    const fresh = scored.filter((x) => !sent.has(circKey(x.c.id))).slice(0, DIGEST_MAX);
    if (fresh.length === 0) continue;

    const digestCirculars: DigestCircular[] = fresh.map((x) => ({
      title: x.c.title, organization: x.c.organization, deadline: x.c.deadline, apply_link: x.c.apply_link, reasons: x.m.reasons
    }));
    try {
      await sendDigest(u.email, { name: u.profile.fullName || undefined, jobs: [], circulars: digestCirculars });
      await recordSent(db, u.uid, fresh.map((x) => circKey(x.c.id)));
      emailed++; items += fresh.length;
    } catch { /* skip on send failure */ }
  }
  return { ok: true, optedIn: users.length, emailed, items };
}

/** Opted-in count for the admin dashboard (no sending). */
export async function countOptedIn(db: SupabaseClient<any>): Promise<number> {
  const { data: rows } = await db.from("profiles").select("data").limit(5000);
  return (rows ?? []).filter((r: any) => r?.data?.emailAlerts === true).length;
}
