// Bangladesh job-circular tracking. Unlike the live job search, circulars are
// collected on a schedule (see app/api/cron/circulars) into the `circulars`
// table and shown as a persistent feed. Source adapters here must be
// server-safe (no DOMParser) — BD Jobs Careers exposes a clean WordPress REST
// feed that already aggregates govt / bank / NGO / company / newspaper circulars.

import { embeddedJobs } from "./sources";

export type CircularType = "govt" | "bank" | "ngo" | "company" | "teacher" | "defense" | "other";

export const CIRCULAR_TYPES: CircularType[] = ["govt", "bank", "ngo", "company", "teacher", "defense", "other"];

export const CIRCULAR_TYPE_LABELS: Record<CircularType, string> = {
  govt: "Government", bank: "Bank", ngo: "NGO", company: "Company",
  teacher: "Teacher", defense: "Defense", other: "Other"
};

export type Circular = {
  region: "bd" | "ph";          // which version of the site it belongs to
  source: string;
  source_ref: string;
  title: string;
  organization: string | null;
  type: CircularType;
  location: string | null;
  deadline: string | null;      // YYYY-MM-DD
  published_at: string | null;  // ISO timestamp
  apply_link: string;
  image_url: string | null;
  excerpt: string | null;
};

/* ---------------- helpers ---------------- */

/** Keep only well-formed https image URLs (the feed is served over https). */
function httpsUrlOrNull(u: string | null | undefined): string | null {
  if (!u) return null;
  try {
    const url = new URL(u.trim());
    return url.protocol === "https:" ? url.href : null;
  } catch { return null; }
}

function decodeEntities(s: string): string {
  return (s || "")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => { try { return String.fromCharCode(parseInt(h, 16)); } catch { return " "; } })
    .replace(/&#(\d+);/g, (_, n) => { try { return String.fromCharCode(parseInt(n, 10)); } catch { return " "; } });
}

function clean(html: string, max = 400): string {
  return decodeEntities(html || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&amp;|&lt;|&gt;|&quot;|&#39;|&hellip;/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function cleanTitle(raw: string): string {
  return decodeEntities(raw || "")
    .replace(/[←-⇿⌀-➿⬀-⯿️❤☀-⛿]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Reduce a "… Job Circular 2026 নিয়োগ" style title to the employer name. */
function circularOrg(rawTitle: string): string | null {
  let t = cleanTitle(rawTitle);
  t = t.split(/\b(?:job\s*circular|recruitment|vacanc|hiring|career\b|admit card|result|exam)/i)[0];
  t = t.split("নিয়োগ")[0].split("চাকরি")[0].split("বিজ্ঞপ্তি")[0];
  t = t.replace(/\b(?:19|20)\d{2}\b.*$/, "");
  t = t.replace(/\s*[|–—].*$/, "");
  t = t.replace(/\s+/g, " ").trim();
  return t || null;
}

const BD_CITIES = [
  "Dhaka", "Chattogram", "Chittagong", "Khulna", "Rajshahi", "Sylhet", "Barishal", "Barisal",
  "Rangpur", "Mymensingh", "Gazipur", "Narayanganj", "Cumilla", "Comilla", "Bogura", "Bogra",
  "Jashore", "Jessore", "Savar", "Tangail"
];
function bdCity(text: string): string | null {
  const hit = BD_CITIES.find((c) => new RegExp(`\\b${c}\\b`, "i").test(text));
  return hit || null;
}

function classify(text: string): CircularType {
  const t = ` ${text.toLowerCase()} `;
  if (/\b(army|navy|air\s?force|bgb|border guard|rab|ansar|sainik|soldier|defen[cs]e|cantonment|ispr)\b/.test(t)) return "defense";
  if (/\bbank\b|\bnbfi\b/.test(t)) return "bank";
  if (/\b(ngo|ingo|foundation|brac|unicef|undp|usaid|unhcr|save the children|care bangladesh|development (project|organization|society))\b/.test(t)) return "ngo";
  if (/\b(teacher|lecturer|professor|school|college|madrasa|madrasah|university|primary|secondary|education board)\b/.test(t)) return "teacher";
  if (/\b(govt|government|sarkari|ministry|ministr|directorate|division|corporation|authority|commission|council|teletalk|bcs|public service|upazila|zila|municipalit|city corporation|cantonment board)\b/.test(t)) return "govt";
  if (/\b(ltd|limited|company|companies|group|industries|pharmaceutical|pharma|garments|textile|multinational|private|pvt)\b/.test(t)) return "company";
  return "other";
}

function parseDeadline(text: string): string | null {
  if (!text) return null;
  const toIso = (d: Date) => (isNaN(+d) ? null : d.toISOString().slice(0, 10));
  const m1 = text.match(/(?:deadline|last date|apply by|closing date|application deadline)[:\s-]*([0-9]{1,2}\s+[A-Za-z]{3,}\s+[0-9]{4})/i);
  if (m1) { const r = toIso(new Date(m1[1])); if (r) return r; }
  const m2 = text.match(/(?:deadline|last date|apply by|closing date|application deadline)[:\s-]*([0-9]{1,2})[\/.-]([0-9]{1,2})[\/.-]([0-9]{4})/i);
  if (m2) { const r = toIso(new Date(+m2[3], +m2[2] - 1, +m2[1])); if (r) return r; }
  return null;
}

/* ---------------- BD Jobs Careers (WordPress REST) ---------------- */
type WPPost = {
  id: number; link: string; date?: string;
  title?: { rendered?: string };
  excerpt?: { rendered?: string };
  jetpack_featured_media_url?: string;
  _embedded?: {
    "wp:featuredmedia"?: Array<{ source_url?: string }>;
    "wp:term"?: Array<Array<{ name?: string }>>;
  };
};

function mapWpToCircular(p: WPPost): Circular {
  const rawTitle = p.title?.rendered ?? "";
  const title = cleanTitle(rawTitle) || "Job circular";
  const terms = (p._embedded?.["wp:term"] ?? []).flat().map((t) => t?.name ?? "").filter(Boolean);
  const excerpt = clean(p.excerpt?.rendered ?? "");
  const text = `${title} ${terms.join(" ")} ${excerpt}`;
  const img = p._embedded?.["wp:featuredmedia"]?.[0]?.source_url || p.jetpack_featured_media_url || null;
  return {
    region: "bd",
    source: "BD Jobs Careers",
    source_ref: String(p.id),
    title,
    organization: circularOrg(rawTitle),
    type: classify(text),
    location: bdCity(`${terms.join(" ")} ${title} ${excerpt}`),
    deadline: parseDeadline(`${title} ${excerpt}`),
    published_at: p.date ? new Date(p.date).toISOString() : null,
    apply_link: p.link,
    image_url: img && /^https?:\/\//.test(img) ? img : null,
    excerpt: excerpt || null
  };
}

/** Fetch recent circulars from BD Jobs Careers' public WordPress REST feed,
 *  paginating a few pages for broader govt/newspaper/company coverage.
 *  Server-safe (JSON only). Returns normalized Circular records. */
export async function fetchBDJobsCareersCirculars(pages = 3, signal?: AbortSignal): Promise<Circular[]> {
  const out: Circular[] = [];
  for (let page = 1; page <= pages; page++) {
    const res = await fetch(`https://bdjobscareers.com/wp-json/wp/v2/posts?per_page=100&page=${page}&_embed=1`, {
      cache: "no-store",
      headers: { "User-Agent": "SandhanBot/1.0 (+https://shandhan.vercel.app)" },
      signal
    });
    if (!res.ok) {
      if (page > 1) break; // WP returns 400 once the page is past the last one
      throw new Error(`BD Jobs Careers: HTTP ${res.status}`);
    }
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) break;
    out.push(...(data as WPPost[]).filter((p) => p && p.id && p.link).map(mapWpToCircular));
    if (data.length < 100) break;
  }
  return out;
}

function isoOrNull(s?: string): string | null {
  if (!s) return null;
  const d = new Date(s);
  return isNaN(+d) ? null : d.toISOString();
}
function dateOnlyOrNull(s?: string): string | null {
  const iso = isoOrNull(s);
  return iso ? iso.slice(0, 10) : null;
}

/* ---------------- bdjobs (public search API, JSON) ---------------- */
// Circular-oriented keyword seeds: biased to govt / sector circulars so the
// feed complements the company-heavy live search.
const BDJOBS_CIRCULAR_KEYWORDS = [
  "government", "ministry", "sarkari", "bank", "ngo", "army", "navy",
  "police", "defense", "teacher", "railway", "hospital"
];
const BDJOBS_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
  Accept: "application/json, text/plain, */*",
  "Accept-Language": "en-US,en;q=0.9",
  Referer: "https://bdjobs.com/h/jobs/",
  Origin: "https://bdjobs.com"
} as const;

type BDJobsItem = {
  Jobid: string; jobTitle?: string; companyName?: string; location?: string;
  publishDate?: string; deadline?: string; jobContext?: string; jobDescription?: string;
  logoUrl?: string;
};
type BDJobsResponse = { data?: BDJobsItem[]; premiumData?: BDJobsItem[]; error?: string };

function mapBdjobsCircular(j: BDJobsItem): Circular {
  const text = `${j.jobTitle ?? ""} ${j.companyName ?? ""} ${clean(j.jobContext ?? "")}`;
  const loc = j.location ? (bdCity(j.location) || j.location.split(/[,·]/)[0].trim().slice(0, 40)) : null;
  return {
    region: "bd",
    source: "bdjobs",
    source_ref: String(j.Jobid),
    title: cleanTitle(j.jobTitle ?? "") || "Job circular",
    organization: j.companyName ? cleanTitle(j.companyName) : null,
    type: classify(text),
    location: loc,
    deadline: dateOnlyOrNull(j.deadline),
    published_at: isoOrNull(j.publishDate),
    apply_link: `https://bdjobs.com/h/details/${j.Jobid}`,
    image_url: httpsUrlOrNull(j.logoUrl),
    excerpt: clean(j.jobContext ?? j.jobDescription ?? "") || null
  };
}

async function fetchBdjobsCirculars(signal?: AbortSignal): Promise<Circular[]> {
  const settled = await Promise.allSettled(
    BDJOBS_CIRCULAR_KEYWORDS.map(async (kw) => {
      const url = `https://api.bdjobs.com/Jobs/api/JobSearch/GetJobSearch?Keyword=${encodeURIComponent(kw)}&pg=1`;
      const res = await fetch(url, { headers: BDJOBS_HEADERS, cache: "no-store", signal });
      if (!res.ok) throw new Error(`bdjobs ${kw}: HTTP ${res.status}`);
      const data: BDJobsResponse = await res.json();
      if (data.error) throw new Error(`bdjobs ${kw}: ${data.error}`);
      return [...(data.premiumData ?? []), ...(data.data ?? [])];
    })
  );
  const seen = new Set<string>();
  const out: Circular[] = [];
  for (const s of settled) {
    if (s.status !== "fulfilled") continue;
    for (const it of s.value) {
      if (!it?.Jobid || seen.has(it.Jobid)) continue;
      seen.add(it.Jobid);
      out.push(mapBdjobsCircular(it));
    }
  }
  if (settled.every((s) => s.status === "rejected")) throw new Error("bdjobs: all keyword requests failed");
  return out;
}

/* ---------------- Skill Jobs (public listing page) ---------------- */
type SkillJob = {
  id: number; slug: string; title: string;
  company_info?: { name?: string; logo?: string }; company_name?: string;
  location?: string; division?: string; end_date?: string; created_at?: string;
  level?: string; type?: string; workplace?: string;
};

async function fetchSkillJobsCirculars(signal?: AbortSignal): Promise<Circular[]> {
  const res = await fetch("https://skill.jobs/browse-jobs", {
    headers: { "User-Agent": "SandhanBot/1.0", Accept: "text/html" },
    cache: "no-store",
    signal
  });
  if (!res.ok) throw new Error(`Skill Jobs: HTTP ${res.status}`);
  const items = embeddedJobs<SkillJob>(await res.text()).filter((j) => j && j.slug && j.title);
  if (items.length === 0) throw new Error("Skill Jobs: no jobs on the page");
  return items.map((j) => {
    const company = j.company_info?.name || j.company_name || null;
    const text = `${j.title} ${company ?? ""} ${j.level ?? ""} ${j.type ?? ""}`;
    return {
      region: "bd",
    source: "Skill Jobs",
      source_ref: String(j.id),
      title: cleanTitle(j.title) || "Job circular",
      organization: company ? cleanTitle(company) : null,
      type: classify(text),
      location: j.location || j.division || null,
      deadline: dateOnlyOrNull(j.end_date),
      published_at: isoOrNull(j.created_at),
      apply_link: `https://skill.jobs/jobs/${j.slug}`,
      // logo is a site-relative path like /media/logo/x.png
      image_url: httpsUrlOrNull(j.company_info?.logo ? new URL(j.company_info.logo, "https://studio.skill.jobs").href : null),
      excerpt: null
    } as Circular;
  });
}

/* ---------------- Philippines: Kalibrr (roles with an application deadline) ---------------- */
type KalibrrCircular = {
  id: number; name: string; slug?: string; function?: string; tenure?: string;
  activation_date?: string; application_end_date?: string; description?: string;
  company?: { code?: string; name?: string; logo_small?: string; industry?: string };
  company_name?: string;
  google_location?: { address_components?: { city?: string; region?: string; country?: string } };
};

function classifyPH(text: string): CircularType {
  const t = ` ${text.toLowerCase()} `;
  if (/\b(armed forces|\bafp\b|philippine (army|navy|air force)|coast guard|\bpnp\b|police)\b/.test(t)) return "defense";
  if (/\b(bank|banking|bancorp|savings|lending|microfinance|financial services)\b/.test(t)) return "bank";
  if (/\b(ngo|non-?profit|foundation|charity|humanitarian|unicef|undp|world vision|save the children|red cross)\b/.test(t)) return "ngo";
  if (/\b(teacher|instructor|lecturer|professor|school|college|university|academy|education and training)\b/.test(t)) return "teacher";
  if (/\b(government|department of|bureau of|commission|authority|city of|municipality|provincial|\blgu\b|civil service)\b/.test(t)) return "govt";
  return "company";
}

async function fetchKalibrrCirculars(signal?: AbortSignal): Promise<Circular[]> {
  const out: Circular[] = [];
  for (let offset = 0; offset < 1500; offset += 100) {
    const res = await fetch(`https://www.kalibrr.com/kjs/job_board/search?limit=100&offset=${offset}&country=Philippines&sort=Freshness`, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; Sandhan/1.0; +https://www.sandhan.xyz)", Accept: "application/json" },
      cache: "no-store", signal
    });
    if (!res.ok) { if (offset === 0) throw new Error(`Kalibrr HTTP ${res.status}`); break; }
    const jobs = ((await res.json())?.jobs ?? []) as KalibrrCircular[];
    for (const j of jobs) {
      const deadline = dateOnlyOrNull(j.application_end_date);
      if (!j?.id || !j.name || !deadline) continue; // a circular needs a closing date
      const org = j.company?.name || j.company_name || null;
      const a = j.google_location?.address_components ?? {};
      out.push({
        region: "ph",
        source: "Kalibrr",
        source_ref: String(j.id),
        title: cleanTitle(j.name),
        organization: org,
        type: classifyPH(`${j.name} ${org ?? ""} ${j.company?.industry ?? ""} ${j.function ?? ""}`),
        location: [a.city, a.region && a.region !== a.city ? a.region : ""].filter(Boolean).join(", ") || "Philippines",
        deadline,
        published_at: isoOrNull(j.activation_date),
        apply_link: `https://www.kalibrr.com/c/${j.company?.code ?? "company"}/jobs/${j.id}/${j.slug ?? ""}`,
        image_url: httpsUrlOrNull(j.company?.logo_small),
        excerpt: clean(j.description ?? "", 300) || null
      });
    }
    if (jobs.length < 100) break;
  }
  return out;
}

/* ---------------- Philippines: PhilJobNet (government job portal, via /api/philjobnet) ---------------- */
// The cron runs server-side, so it can call the internal API route which handles
// PhilJobNet's ASP.NET ViewState pagination, pulling hundreds of vacancies
// instead of just the first 10.
async function fetchPhilJobNetCirculars(signal?: AbortSignal): Promise<Circular[]> {
  // In the cron context we need the full URL; build it from NEXT_PUBLIC_SITE_URL
  // or VERCEL_URL. Locally, localhost:3000.
  const host = process.env.NEXT_PUBLIC_SITE_URL
    || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");
  const res = await fetch(`${host}/api/philjobnet?pages=30`, {
    cache: "no-store", signal
  });
  if (!res.ok) throw new Error(`PhilJobNet circular HTTP ${res.status}`);
  const data = await res.json();
  type Raw = { slug: string; title: string; company: string; location: string; salary: string; info: string[]; logo: string };
  const jobs = (data?.jobs ?? []) as Raw[];
  const nice = (s: string) => clean(s, 200).replace(/\b([A-Z])([A-Z]+)\b/g, (_, f: string, r: string) => f + r.toLowerCase());
  return jobs.map((j) => ({
    region: "ph" as const,
    source: "PhilJobNet",
    source_ref: j.slug.split("-").pop() || j.slug,
    title: nice(j.title),
    organization: j.company && j.company !== "Unknown" ? nice(j.company) : null,
    type: classifyPH(`${j.title} ${j.company ?? ""}`),
    location: nice(j.location) || "Philippines",
    deadline: null,
    published_at: null,
    apply_link: `https://philjobnet.gov.ph/job-vacancies/job/${j.slug}`,
    image_url: httpsUrlOrNull(j.logo),
    excerpt: "Listed on PhilJobNet, the Philippine government job portal."
  }));
}

/** All source adapters for the circular cron. Add more here (JSON-safe only;
 *  no DOMParser — this runs in a Node route, not the browser). */
export async function collectCirculars(signal?: AbortSignal): Promise<Circular[]> {
  const settled = await Promise.allSettled([
    fetchBDJobsCareersCirculars(3, signal),
    fetchBdjobsCirculars(signal),
    fetchSkillJobsCirculars(signal),
    fetchKalibrrCirculars(signal),
    fetchPhilJobNetCirculars(signal)
  ]);
  const out: Circular[] = [];
  const seen = new Set<string>();
  const seenRole = new Set<string>();
  const norm = (s: string) => (s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  for (const s of settled) {
    if (s.status !== "fulfilled") continue;
    for (const c of s.value) {
      c.region = c.region ?? "bd";
      const key = `${c.source}:${c.source_ref}`;
      if (seen.has(key)) continue;
      // cross-source dedup by title@organization
      const role = `${norm(c.title)}@${norm(c.organization ?? "")}`;
      if (c.organization && seenRole.has(role)) continue;
      seen.add(key);
      if (c.organization) seenRole.add(role);
      out.push(c);
    }
  }
  return out;
}
