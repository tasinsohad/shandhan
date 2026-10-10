// Ported from lib/excel.py + config.yaml (tech_tags, regions, category rules).
// Runs 100% in the user's browser — no server, no cron.

export type Job = {
  id: string;
  title: string;
  company: string;
  location: string;
  region: string;
  category: string;
  tech_tags: string[];
  salary: string;
  posted: string;
  ts: number; // epoch ms the role was posted (0 if unknown) — for sorting + "New"
  workMode: WorkMode; // "" when it can't be determined
  source: string;
  apply_link: string;
  snippet: string;
  logo?: string; // company logo URL when the source provides one
};

export type WorkMode = "Remote" | "Hybrid" | "Onsite" | "";

/** Infer whether a role is Remote / Hybrid / Onsite from its text. */
export function detectWorkMode(text: string): WorkMode {
  const t = (text || "").toLowerCase();
  if (/\bhybrid\b/.test(t)) return "Hybrid";
  if (/\bremote\b|work from home|work-from-home|\bwfh\b|fully remote|100% remote|\banywhere\b|worldwide|distributed team|home office|homeoffice/.test(t)) return "Remote";
  if (/\bon-?site\b|in-office|in office|on location|on-location|in-person|in person/.test(t)) return "Onsite";
  return "";
}

const TECH_RULES: Array<[RegExp, string]> = [
  [/langchain/i, "LangChain"],
  [/llama/i, "LlamaIndex"],
  [/\bn8n\b/i, "n8n"],
  [/zapier/i, "Zapier"],
  [/make(\.com|$|\s)/i, "Make.com"],
  [/cursor/i, "Cursor"],
  [/copilot/i, "GitHub Copilot"],
  [/openai/i, "OpenAI"],
  [/anthropic|claude/i, "Anthropic"],
  [/\bllm\b/i, "LLM"],
  [/\bagent\b/i, "AI Agents"],
  [/\brag\b/i, "RAG"],
  [/\bvibe\b/i, "Vibe Coding"],
  [/\bautomation\b/i, "Automation"],
  [/\bpython\b/i, "Python"],
  [/\btypescript\b|\bnode\b/i, "TypeScript"],
  [/\breact\b|\bnext\b/i, "React/Next"],
  [/\bsql\b/i, "SQL"],
  [/\baws\b|\bazure\b|\bgcp\b/i, "Cloud"],
  [/\bdocker\b|\bkubernetes\b/i, "Docker/K8s"],
  [/\bfigma\b/i, "Figma"],
  [/\bseo\b/i, "SEO"],
  [/\bsalesforce\b|\bhubspot\b/i, "CRM"],
  [/\bexcel\b/i, "Excel"],
];

export function detectTechTags(text: string): string[] {
  const hits: string[] = [];
  for (const [re, label] of TECH_RULES) {
    if (re.test(text) && !hits.includes(label)) hits.push(label);
  }
  return hits;
}

export function detectCategory(text: string): string {
  const t = text.toLowerCase();
  const has = (...words: string[]) => words.some((w) => t.includes(w));
  if (has("vibe coding", "ai agent", "agentic", "langchain", "langgraph", "llamaindex", "n8n", "zapier", "make.com", "workflow automation", "prompt engineer", "llm")) return "AI & Automation";
  if (has("devops", "site reliability", "sre", "kubernetes", "terraform", "ci/cd", "platform engineer", "cloud engineer")) return "DevOps & Cloud";
  if (has("data scientist", "data analyst", "data engineer", "machine learning", " ml ", "analytics engineer", "bi analyst", "business intelligence")) return "Data & Analytics";
  if (has("frontend", "front-end", "backend", "back-end", "full-stack", "fullstack", "full stack", "software engineer", "software developer", "web developer", "ios", "android", "mobile developer", "qa engineer", "test engineer", "embedded")) return "Software Engineering";
  if (has("ux ", "ui ", "product designer", "web designer", "graphic designer", "figma")) return "Design";
  if (has("product manager", "product owner", "product lead", "scrum master", "project manager", "program manager")) return "Product";
  if (has("marketing", "seo", "content writer", "copywriter", "growth", "social media", "brand")) return "Marketing";
  if (has("sales", "account executive", "sdr", "business development", "account manager")) return "Sales";
  if (has("customer support", "customer success", "support specialist", "help desk", "technical support")) return "Customer Support";
  if (has("recruiter", "talent", "human resources", " hr ", "people ops", "operations manager", "office manager", "virtual assistant", "executive assistant")) return "Operations & HR";
  if (has("accountant", "finance", "bookkeeper", "controller", "legal", "counsel", "paralegal")) return "Finance & Legal";
  return "General";
}

export function inferRegion(text: string): string {
  if (/(bangladesh|dhaka|chattogram|chittagong|sylhet|khulna|rajshahi|barishal|barisal|rangpur|mymensingh|comilla|cumilla|\bbdt\b|taka|৳)/i.test(text))
    return "Bangladesh";
  if (/(philippines|metro manila|\bmanila\b|makati|taguig|quezon city|pasig|mandaluyong|para[nñ]aque|muntinlupa|\bcebu\b|davao|\bbgc\b|ortigas|alabang|pampanga|laguna|\bphp\b|₱)/i.test(text))
    return "Philippines";
  if (/(united states|\bUSA\b|\bu\.s\.|san francisco|new york|austin|seattle|boston|chicago|denver|los angeles|remote · us|us-only)/i.test(text))
    return "USA";
  if (/(canada|toronto|vancouver|montreal|ottawa|calgary|ontario|quebec)/i.test(text)) return "Canada";
  if (/(germany|berlin|netherlands|amsterdam|france|paris|spain|madrid|italy|milan|ireland|dublin|united kingdom|\buk\b|london|sweden|stockholm|poland|portugal|lisbon|europe|emea)/i.test(text))
    return "EU";
  if (/(australia|sydney|melbourne|brisbane|perth|adelaide|canberra|apac|\baus\b)/i.test(text))
    return "Australia";
  if (/remote/i.test(text)) return "Remote";
  return "Other";
}

export function parseSalary(text: string): string {
  const m = text.match(/\$(\d+[kK]?)\s*[–\-to]+\s*\$?(\d+[kK]?)/);
  if (m) {
    const norm = (x: string) => (x.toLowerCase().includes("k") ? `$${x.toUpperCase()}` : `$${x}`);
    return `${norm(m[1])} – ${norm(m[2])}`;
  }
  // Bangladeshi Taka: "Tk 30,000 - 40,000", "BDT 50k", "৳25,000"
  const b = text.match(/(?:৳|Tk\.?|BDT|Taka)\s?([\d,]+[kK]?)\s*[–\-to]+\s?(?:৳|Tk\.?|BDT|Taka)?\s?([\d,]+[kK]?)/i);
  if (b) return `৳${b[1]} – ৳${b[2]}`;
  const lakh = text.match(/([\d.]+)\s*(lakh|lac)/i);
  if (lakh) return `BDT ${lakh[1]} ${lakh[2].toLowerCase()}`;
  if (/competitive/i.test(text)) return "Competitive";
  return "Not disclosed";
}

/** Parse a date value to epoch ms; 0 when unknown/unparseable.
 *  Handles ISO strings AND Unix timestamps (some boards, e.g. Arbeitnow,
 *  send seconds as a number or numeric string). */
export function toTs(iso?: string | number | null): number {
  if (iso == null || iso === "") return 0;
  if (typeof iso === "number") return iso < 1e12 ? iso * 1000 : iso;
  const s = String(iso).trim();
  if (/^\d+$/.test(s)) {
    const n = parseInt(s, 10);
    return n < 1e12 ? n * 1000 : n;
  }
  const t = Date.parse(s);
  return Number.isNaN(t) ? 0 : t;
}

/** Posted within the last 24h (and we actually know when). */
export function isNew(ts: number): boolean {
  return ts > 0 && Date.now() - ts < 24 * 36e5;
}

/** Up to two initials for a company avatar. */
export function initials(name: string): string {
  const parts = (name || "")
    .replace(/\b(inc|llc|ltd|limited|gmbh|co|corp|company|technologies|labs|group)\b\.?/gi, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

// Calm, legible avatar tints (bg / ink) that work on both themes.
const AVATAR_PALETTE = [
  ["#e0f2fe", "#075985"], ["#dcfce7", "#166534"], ["#fae8ff", "#86198f"],
  ["#fef3c7", "#92400e"], ["#ffe4e6", "#9f1239"], ["#e0e7ff", "#3730a3"],
  ["#ccfbf1", "#115e59"], ["#fce7f3", "#9d174d"], ["#ecfccb", "#3f6212"]
];

/** Deterministic avatar colors from a company name. */
export function avatarColors(name: string): { bg: string; fg: string } {
  let h = 0;
  for (let i = 0; i < (name || "").length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  const [bg, fg] = AVATAR_PALETTE[h % AVATAR_PALETTE.length];
  return { bg, fg };
}

export function timeAgo(iso: string | number): string {
  const then = toTs(iso);
  if (!then) return "Recent";
  const diffH = (Date.now() - then) / 36e5;
  if (diffH < 24) return "Today";
  const d = Math.floor(diffH / 24);
  if (d === 1) return "Yesterday";
  if (d < 7) return `${d} days ago`;
  if (d < 30) return `${Math.floor(d / 7)} wk ago`;
  return `${Math.floor(d / 30)} mo ago`;
}

/* ---------------- Query matching ---------------- */

function queryWords(query: string): string[] {
  return query.trim().toLowerCase().split(/\s+/).filter((w) => w.length >= 2);
}

/** Strict: every word must appear. */
export function matchesAllWords(hay: string, query: string): boolean {
  const words = queryWords(query);
  if (words.length === 0) return true;
  const h = hay.toLowerCase();
  return words.every((w) => h.includes(w));
}

/** Relaxed: any word appears. Used as fallback so broad searches still collect. */
export function matchesAnyWord(hay: string, query: string): boolean {
  const words = queryWords(query);
  if (words.length === 0) return true;
  const h = hay.toLowerCase();
  return words.some((w) => h.includes(w));
}

/** Does the query match the job's title, skills, company, OR description?
 *  This mirrors how the source sites' own search works (full-text), so Sandhan
 *  surfaces as many matches as they do; `queryRelevance` still ranks title
 *  matches first, keeping the most relevant roles on top. */
export function matchesJobQuery(
  job: { title: string; company: string; tech_tags: string[]; snippet?: string },
  query: string
): boolean {
  const words = queryWords(query);
  if (words.length === 0) return true;
  const hay = `${job.title} ${job.tech_tags.join(" ")} ${job.company} ${job.snippet ?? ""}`.toLowerCase();
  return words.every((w) => hay.includes(w));
}

/** Lower = more relevant. Title matches rank above skill/company matches. */
export function queryRelevance(
  job: { title: string; company: string; tech_tags: string[] },
  query: string
): number {
  const words = queryWords(query);
  if (words.length === 0) return 9;
  const title = job.title.toLowerCase();
  const tags = job.tech_tags.join(" ").toLowerCase();
  const company = job.company.toLowerCase();
  if (title.startsWith(words[0])) return 0;
  if (words.every((w) => title.includes(w))) return 1;
  if (words.some((w) => title.includes(w))) return 2;
  if (words.every((w) => tags.includes(w))) return 3;
  if (words.every((w) => company.includes(w))) return 4;
  return 5;
}

/** Strict AND first; if that yields almost nothing, fall back to OR
 *  so a search always collects everything vaguely relevant. */
export function applyQueryFilter<T>(items: T[], hay: (t: T) => string, query: string, minResults = 5): T[] {
  if (!query.trim()) return items;
  const strict = items.filter((it) => matchesAllWords(hay(it), query));
  if (strict.length >= Math.min(minResults, items.length) || queryWords(query).length <= 1) return strict;
  return items.filter((it) => matchesAnyWord(hay(it), query));
}
