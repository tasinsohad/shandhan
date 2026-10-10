import type { Job } from "./parse";
import type { Profile, ExpLevel } from "./profile";

export type MatchResult = {
  score: number;        // 0–100
  matched: string[];    // things about this job that fit the profile
  missing: string[];    // gaps / mismatches
};

const LEVEL_WORDS: Record<Exclude<ExpLevel, "">, string[]> = {
  Intern: ["intern", "internship", "trainee"],
  Entry: ["junior", "entry level", "entry-level", "graduate", "associate", "jr "],
  Mid: ["mid level", "mid-level", "intermediate"],
  Senior: ["senior", "sr.", "sr ", "experienced"],
  Lead: ["lead", "principal", "staff", "head of", "director", "manager", "architect"]
};

function detectJobLevel(title: string): ExpLevel {
  const t = ` ${title.toLowerCase()} `;
  for (const lvl of ["Lead", "Senior", "Mid", "Entry", "Intern"] as Exclude<ExpLevel, "">[]) {
    if (LEVEL_WORDS[lvl].some((w) => t.includes(w))) return lvl;
  }
  return "";
}

export const JOB_LEVELS = ["Intern", "Entry", "Mid", "Senior", "Lead"] as const;

/** Experience level a listing is asking for, for the Experience filter. The
 *  title wins ("Senior …", "Intern …"); otherwise a stated "N years" in the
 *  title or description decides. "" when the listing doesn't say. */
export function jobLevel(job: Pick<Job, "title" | "snippet">): ExpLevel {
  const byTitle = detectJobLevel(job.title);
  if (byTitle) return byTitle;
  const text = `${job.title} ${job.snippet ?? ""}`.toLowerCase();
  const m = text.match(/(\d{1,2})\s*(?:\+|plus)?\s*(?:(?:-|–|to)\s*\d{1,2}\s*\+?\s*)?(?:years?|yrs?)\b/);
  if (!m) return /\bfresh(?:er|ers)?\b|no experience (?:required|needed)/.test(text) ? "Entry" : "";
  const years = parseInt(m[1], 10);
  if (years <= 1) return "Entry";
  if (years <= 4) return "Mid";
  return years <= 25 ? "Senior" : "";
}

/** Score a job against a user profile. Only the preferences the user actually
 *  filled in contribute, so an incomplete profile isn't penalised. */
export function matchJob(job: Job, profile: Profile): MatchResult {
  const hay = `${job.title} ${job.company} ${job.tech_tags.join(" ")} ${job.snippet}`.toLowerCase();
  const titleL = job.title.toLowerCase();
  const matched: string[] = [];
  const missing: string[] = [];
  let total = 0;
  let got = 0;

  // Skills — the heaviest signal. "What fits" = your skills this job mentions.
  if (profile.skills.length) {
    const w = 50; total += w;
    const found = profile.skills.filter((s) => s && hay.includes(s.toLowerCase()));
    got += w * (found.length / profile.skills.length);
    found.forEach((s) => matched.push(s));
  }
  // Gaps = skills THIS JOB asks for that aren't in your profile (not your own
  // unused skills — those aren't gaps).
  if (job.tech_tags.length) {
    const have = new Set(profile.skills.map((s) => s.toLowerCase()));
    job.tech_tags.filter((t) => t && !have.has(t.toLowerCase())).slice(0, 6).forEach((t) => missing.push(t));
  }

  // Desired role / title
  if (profile.desiredTitles.length) {
    const w = 20; total += w;
    const strong = profile.desiredTitles.find((t) => {
      const words = t.toLowerCase().split(/\s+/).filter((x) => x.length > 2);
      return words.length > 0 && words.every((x) => titleL.includes(x));
    });
    const weak = strong || profile.desiredTitles.find((t) =>
      t.toLowerCase().split(/\s+/).some((x) => x.length > 2 && titleL.includes(x))
    );
    if (strong) { got += w; matched.push(`Role: ${strong}`); }
    else if (weak) { got += w * 0.6; matched.push(`Related role: ${weak}`); }
    else missing.push("Different role title");
  }

  // Category
  if (profile.categories.length) {
    const w = 10; total += w;
    if (profile.categories.includes(job.category)) { got += w; matched.push(job.category); }
    else missing.push(`${job.category} role`);
  }

  // Work mode
  if (profile.workModes.length && job.workMode) {
    const w = 10; total += w;
    if (profile.workModes.includes(job.workMode)) { got += w; matched.push(job.workMode); }
    else missing.push(`${job.workMode} (you prefer ${profile.workModes.join(" / ")})`);
  }

  // Region
  if (profile.regions.length) {
    const w = 10; total += w;
    if (profile.regions.includes(job.region)) { got += w; matched.push(job.region); }
    else missing.push(`Location: ${job.region}`);
  }

  // Seniority
  if (profile.experienceLevel) {
    const w = 10; total += w;
    const lvl = detectJobLevel(job.title);
    if (!lvl) got += w * 0.5; // unknown — neutral
    else if (lvl === profile.experienceLevel) { got += w; matched.push(`${lvl} level`); }
    else missing.push(`${lvl} role (you're ${profile.experienceLevel})`);
  }

  const score = total > 0 ? Math.round((got / total) * 100) : 0;
  return { score, matched, missing };
}

/** Colour band for a score (Tailwind text/bg tokens handled by the component). */
export function matchBand(score: number): "high" | "mid" | "low" {
  if (score >= 70) return "high";
  if (score >= 40) return "mid";
  return "low";
}
