// Bangladesh job-circular tracking. Unlike the live job search, circulars are
// collected on a schedule (see app/api/cron/circulars) into the `circulars`
// table and shown as a persistent feed. Source adapters here must be
// server-safe (no DOMParser) — BD Jobs Careers exposes a clean WordPress REST
// feed that already aggregates govt / bank / NGO / company / newspaper circulars.

export type CircularType = "govt" | "bank" | "ngo" | "company" | "teacher" | "defense" | "other";

export const CIRCULAR_TYPES: CircularType[] = ["govt", "bank", "ngo", "company", "teacher", "defense", "other"];

export const CIRCULAR_TYPE_LABELS: Record<CircularType, string> = {
  govt: "Government", bank: "Bank", ngo: "NGO", company: "Company",
  teacher: "Teacher", defense: "Defense", other: "Other"
};

export type Circular = {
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

/** Fetch recent circulars from BD Jobs Careers' public WordPress REST feed.
 *  Server-safe (JSON only). Returns normalized Circular records. */
export async function fetchBDJobsCareersCirculars(perPage = 100, signal?: AbortSignal): Promise<Circular[]> {
  const res = await fetch(`https://bdjobscareers.com/wp-json/wp/v2/posts?per_page=${perPage}&_embed=1`, {
    cache: "no-store",
    headers: { "User-Agent": "SandhanBot/1.0 (+https://shandhan.vercel.app)" },
    signal
  });
  if (!res.ok) throw new Error(`BD Jobs Careers: HTTP ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error("BD Jobs Careers: unexpected response");
  return (data as WPPost[]).filter((p) => p && p.id && p.link).map(mapWpToCircular);
}

/** All source adapters for the circular cron. Add more here (JSON-safe only). */
export async function collectCirculars(signal?: AbortSignal): Promise<Circular[]> {
  const settled = await Promise.allSettled([fetchBDJobsCareersCirculars(100, signal)]);
  const out: Circular[] = [];
  const seen = new Set<string>();
  for (const s of settled) {
    if (s.status !== "fulfilled") continue;
    for (const c of s.value) {
      const key = `${c.source}:${c.source_ref}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(c);
    }
  }
  return out;
}
