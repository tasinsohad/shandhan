// Shared logic for profile-matched email alerts (server-side).
// Jobs are matched with the same scorer the UI uses (lib/match). Circulars have
// a lighter matcher since they carry less structure than a parsed Job.
import type { Profile } from "./profile";

/** Minimum job match score (0–100) to email someone about a job. */
export const JOB_ALERT_THRESHOLD = 60;
/** Don't email the same user more than once per this window (ms), across sources. */
export const ALERT_COOLDOWN_MS = 6 * 60 * 60 * 1000;
/** Max items listed in one digest email, per section. */
export const DIGEST_MAX = 12;

export type CircularLite = {
  id: number;
  title: string;
  organization: string | null;
  type: string;
  location: string | null;
  deadline: string | null;
  excerpt: string | null;
  apply_link: string;
};

export type CircularMatch = { score: number; reasons: string[] };

/** True once a profile has enough signal to match anything. */
export function canMatch(p: Profile): boolean {
  return (p.skills?.length ?? 0) > 0 || (p.desiredTitles?.length ?? 0) > 0;
}

/** Lightweight relevance of a circular to a profile. Matches the user's skills
 *  and desired-role keywords against the circular text; region is a soft bonus. */
export function matchCircular(profile: Profile, c: CircularLite): CircularMatch {
  const hay = `${c.title} ${c.organization ?? ""} ${c.type} ${c.location ?? ""} ${c.excerpt ?? ""}`.toLowerCase();
  const titleL = `${c.title} ${c.organization ?? ""}`.toLowerCase();
  const reasons: string[] = [];
  let score = 0;

  for (const s of profile.skills ?? []) {
    if (s && hay.includes(s.toLowerCase())) { reasons.push(s); score += 3; }
  }
  for (const t of profile.desiredTitles ?? []) {
    const words = t.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
    if (words.length && words.every((w) => titleL.includes(w))) { reasons.push(t); score += 4; }
    else if (words.some((w) => titleL.includes(w))) { reasons.push(t); score += 2; }
  }
  // Region bonus: Bangladesh circulars are relevant to users who want Bangladesh.
  if ((profile.regions ?? []).includes("Bangladesh")) score += 1;

  // de-dupe reasons, keep order
  const seen = new Set<string>();
  const uniq = reasons.filter((r) => { const k = r.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
  return { score, reasons: uniq.slice(0, 5) };
}

/** Circular is worth emailing when at least one skill/title actually matched. */
export function circularRelevant(m: CircularMatch): boolean {
  return m.reasons.length > 0 && m.score >= 3;
}

/** Stable per-item keys for the alert_sent dedup table. */
export function jobKey(applyLink: string): string {
  const norm = (applyLink || "").split("#")[0].split("?")[0].replace(/\/+$/, "").toLowerCase();
  return `job:${norm}`;
}
export function circKey(id: number): string {
  return `circ:${id}`;
}
