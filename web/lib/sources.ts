// Client-side job sources. Most APIs send `Access-Control-Allow-Origin: *`,
// so the browser calls them directly — no server, no key. bdjobs and the two
// no-CORS boards (Himalayas, We Work Remotely) are read through a thin,
// host-allowlisted proxy under /api.
import {
  Job, detectTechTags, detectCategory, inferRegion, parseSalary, timeAgo, toTs, detectWorkMode, applyQueryFilter, matchesJobQuery
} from "./parse";

export type SourceStatus = {
  name: string;
  state: "waiting" | "loading" | "done" | "failed";
  count: number;
  error?: string;
};

export const SOURCE_NAMES = [
  "bdjobs", "Skill Jobs", "Shomvob", "job.com.bd", "Chakrie", "BD Jobs Careers", "BD-Career", "MyJobs",
  "The Muse", "Greenhouse", "Ashby", "Lever", "Arbeitnow", "Remotive",
  "RemoteOK", "Jobicy", "Himalayas", "We Work Remotely", "HN Hiring", "Kalibrr", "JobStreet", "PhilJobNet", "LinkedIn PH"
] as const;

/** Boards that only carry Bangladesh jobs. */
export const BD_SOURCE_NAMES: readonly string[] = ["bdjobs", "Skill Jobs", "Shomvob", "job.com.bd", "Chakrie", "BD Jobs Careers", "BD-Career", "MyJobs"];
/** Boards that only carry Philippines jobs. */
export const PH_SOURCE_NAMES: readonly string[] = ["Kalibrr", "JobStreet", "PhilJobNet", "LinkedIn PH"];
/** What each version of the site searches: its own country's boards plus the
 *  international + remote ones. */
export const BD_VERSION_SOURCES: string[] = SOURCE_NAMES.filter((n) => !PH_SOURCE_NAMES.includes(n));
export const PH_VERSION_SOURCES: string[] = [...PH_SOURCE_NAMES, ...SOURCE_NAMES.filter((n) => !BD_SOURCE_NAMES.includes(n) && !PH_SOURCE_NAMES.includes(n))];

function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => {
      try { return String.fromCharCode(parseInt(h, 16)); } catch { return " "; }
    })
    .replace(/&#(\d+);/g, (_, n) => {
      try { return String.fromCharCode(parseInt(n, 10)); } catch { return " "; }
    });
}

function clean(html: string, max = 600): string {
  return decodeEntities(html || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&amp;|&lt;|&gt;|&quot;|&#39;|&hellip;|\/;/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function mergeTags(...groups: string[][]): string[] {
  const out: string[] = [];
  for (const g of groups)
    for (const t of g) {
      const v = (t || "").trim();
      if (v && !out.some((x) => x.toLowerCase() === v.toLowerCase())) out.push(v);
    }
  return out.slice(0, 8);
}

function proxied(url: string): string {
  return `/api/proxy?url=${encodeURIComponent(url)}`;
}

/* ---------------- Arbeitnow ---------------- */
type ArbeitnowItem = {
  slug: string; title: string; company_name: string;
  location: string; remote?: boolean; url: string;
  description?: string; created_at?: string; tags?: string[];
};

async function fetchArbeitnow(query: string, signal?: AbortSignal): Promise<Job[]> {
  const res = await fetch("https://www.arbeitnow.com/api/job-board-api", { cache: "no-store", signal });
  if (!res.ok) throw new Error(`Arbeitnow: HTTP ${res.status}`);
  const data = await res.json();
  const items: ArbeitnowItem[] = data?.data ?? [];
  const filtered = applyQueryFilter(
    items,
    (j) => `${j.title} ${j.company_name} ${j.description ?? ""} ${(j.tags ?? []).join(" ")}`,
    query
  );
  return filtered.slice(0, 1000).map((j) => {
    const text = `${j.title} ${j.company_name} ${j.description ?? ""}`;
    const loc = j.remote ? `Remote — ${j.location || "Worldwide"}` : j.location || "—";
    return {
      id: `arbeitnow-${j.slug}`,
      title: j.title,
      company: j.company_name,
      location: loc,
      region: inferRegion(`${loc} ${text}`),
      category: detectCategory(text),
      tech_tags: mergeTags(j.tags ?? [], detectTechTags(text)),
      salary: parseSalary(j.description ?? ""),
      posted: j.created_at ? timeAgo(j.created_at) : "Recent",
      ts: toTs(j.created_at),
      workMode: j.remote ? "Remote" : (detectWorkMode(`${loc} ${text}`) || "Onsite"),
      source: "Arbeitnow",
      apply_link: j.url,
      snippet: clean(j.description ?? "")
    } as Job;
  });
}

/* ---------------- Remotive ---------------- */
type RemotiveItem = {
  id: number; title: string; company_name: string;
  candidate_required_location: string; url: string;
  description?: string; publication_date?: string; tags?: string[];
  company_logo?: string; company_logo_url?: string;
};

async function fetchRemotive(query: string, signal?: AbortSignal): Promise<Job[]> {
  const url = `https://remotive.com/api/remote-jobs?limit=200${query ? `&search=${encodeURIComponent(query)}` : ""}`;
  const res = await fetch(url, { cache: "no-store", signal });
  if (!res.ok) throw new Error(`Remotive: HTTP ${res.status}`);
  const data = await res.json();
  const items: RemotiveItem[] = data?.jobs ?? [];
  return items.map((j) => {
    const text = `${j.title} ${j.company_name} ${clean(j.description ?? "")}`;
    return {
      id: `remotive-${j.id}`,
      title: j.title,
      company: j.company_name,
      location: j.candidate_required_location || "Remote",
      region: inferRegion(`${j.candidate_required_location} ${text}`),
      category: detectCategory(text),
      tech_tags: mergeTags(j.tags ?? [], detectTechTags(text)),
      salary: parseSalary(text),
      posted: j.publication_date ? timeAgo(j.publication_date) : "Recent",
      ts: toTs(j.publication_date),
      workMode: detectWorkMode(`${j.candidate_required_location} ${text}`) || "Remote",
      source: "Remotive",
      apply_link: j.url,
      logo: j.company_logo || j.company_logo_url,
      snippet: clean(j.description ?? "")
    } as Job;
  });
}

/* ---------------- RemoteOK ---------------- */
type RemoteOKItem = {
  slug?: string; id?: string | number; company?: string; position?: string;
  tags?: string[]; description?: string; location?: string;
  salary_min?: number | null; salary_max?: number | null;
  date?: string; url?: string; apply_url?: string;
  company_logo?: string; logo?: string;
};

function remoteokSalary(j: RemoteOKItem): string {
  if (j.salary_min && j.salary_max) {
    const f = (n: number) => (n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${n}`);
    return `${f(j.salary_min)} – ${f(j.salary_max)}`;
  }
  return "Not disclosed";
}

async function fetchRemoteOK(query: string, signal?: AbortSignal): Promise<Job[]> {
  const res = await fetch("https://remoteok.com/api", { cache: "no-store", signal });
  if (!res.ok) throw new Error(`RemoteOK: HTTP ${res.status}`);
  const data: unknown = await res.json();
  if (!Array.isArray(data)) throw new Error("RemoteOK: unexpected response");
  const items = (data as RemoteOKItem[]).filter((x) => x && typeof x === "object" && (x.position || x.slug));
  const filtered = applyQueryFilter(
    items,
    (j) => `${j.position ?? ""} ${j.company ?? ""} ${(j.tags ?? []).join(" ")}`,
    query
  );
  return filtered.slice(0, 1000).map((j) => {
    const text = `${j.position ?? ""} ${j.company ?? ""} ${(j.tags ?? []).join(" ")} ${clean(j.description ?? "").slice(0, 200)}`;
    const rawLogo = j.company_logo || j.logo || "";
    const logo = rawLogo ? (rawLogo.startsWith("http") ? rawLogo : `https://remoteok.com${rawLogo}`) : undefined;
    return {
      id: `remoteok-${j.id ?? j.slug}`,
      title: j.position || "Untitled role",
      company: j.company || "Unknown",
      location: j.location || "Remote",
      region: inferRegion(`${j.location ?? ""} Remote ${text}`),
      category: detectCategory(text),
      tech_tags: mergeTags(j.tags ?? [], detectTechTags(text)),
      salary: remoteokSalary(j),
      posted: j.date ? timeAgo(j.date) : "Recent",
      ts: toTs(j.date),
      workMode: detectWorkMode(text) || "Remote",
      source: "RemoteOK",
      apply_link: j.apply_url || j.url || `https://remoteok.com/${j.slug ?? ""}`,
      logo,
      snippet: clean(j.description ?? "")
    } as Job;
  });
}

/* ---------------- Jobicy ---------------- */
type JobicyItem = {
  id: number; url: string; jobTitle: string; companyName: string;
  companyLogo?: string; jobIndustry?: string[]; jobType?: string[];
  jobGeo?: string; jobLevel?: string; jobExcerpt?: string;
  jobDescription?: string; pubDate?: string;
  salaryMin?: number | null; salaryMax?: number | null; salaryCurrency?: string;
};

function jobicySalary(j: JobicyItem): string {
  if (j.salaryMin && j.salaryMax) {
    const cur = j.salaryCurrency || "USD";
    const sym = cur === "USD" ? "$" : `${cur} `;
    const f = (n: number) => (n >= 1000 ? `${sym}${Math.round(n / 1000)}k` : `${sym}${n}`);
    return `${f(j.salaryMin)} – ${f(j.salaryMax)}`;
  }
  return "Not disclosed";
}

async function fetchJobicyPage(cursor: string | null, signal?: AbortSignal): Promise<{ items: JobicyItem[]; nextCursor: string | null; hasMore: boolean }> {
  const url = `https://jobicy.com/api/v2/remote-jobs?count=200${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
  const res = await fetch(url, { cache: "no-store", signal });
  if (!res.ok) throw new Error(`Jobicy: HTTP ${res.status}`);
  const data = await res.json();
  return { items: data?.jobs ?? [], nextCursor: data?.nextCursor ?? null, hasMore: data?.hasMore === true };
}

function mapJobicyItem(j: JobicyItem): Job {
  const text = `${j.jobTitle} ${j.companyName} ${(j.jobIndustry ?? []).join(" ")} ${j.jobExcerpt ?? ""}`;
  const loc = j.jobGeo && j.jobGeo !== "Remote" ? j.jobGeo : "Remote";
  return {
    id: `jobicy-${j.id}`,
    title: j.jobTitle,
    company: j.companyName,
    location: loc,
    region: inferRegion(`${loc} ${text}`),
    category: detectCategory(text),
    tech_tags: mergeTags(j.jobIndustry ?? [], detectTechTags(text)),
    salary: jobicySalary(j),
    posted: j.pubDate ? timeAgo(j.pubDate) : "Recent",
    ts: toTs(j.pubDate),
    workMode: detectWorkMode(`${loc} ${text} ${(j.jobType ?? []).join(" ")}`) || "Remote",
    source: "Jobicy",
    apply_link: j.url,
    logo: j.companyLogo,
    snippet: clean(j.jobExcerpt ?? j.jobDescription ?? "")
  } as Job;
}

let jobicyCursor: string | null = null;

async function fetchJobicy(query: string, signal?: AbortSignal): Promise<Job[]> {
  const page = await fetchJobicyPage(null, signal);
  jobicyCursor = page.hasMore ? page.nextCursor : null;
  const filtered = applyQueryFilter(
    page.items,
    (j) => `${j.jobTitle} ${j.companyName} ${(j.jobIndustry ?? []).join(" ")} ${j.jobExcerpt ?? ""}`,
    query
  );
  return filtered.slice(0, 1000).map(mapJobicyItem);
}

/* ---------------- The Muse ---------------- */
type MuseItem = {
  id: number; name: string; contents?: string; publication_date?: string;
  company?: { name?: string }; locations?: { name: string }[];
  categories?: { name: string }[]; levels?: { name: string }[];
  refs?: { landing_page?: string };
};

function museLocation(j: MuseItem): string {
  const names = (j.locations ?? []).map((l) => l.name).filter(Boolean);
  if (names.length === 0) return "—";
  if (names.some((n) => /flexible|remote/i.test(n))) return names.find((n) => /remote|flexible/i.test(n))!;
  return names.slice(0, 2).join(", ");
}

function mapMuseItem(j: MuseItem): Job {
  const cats = (j.categories ?? []).map((c) => c.name);
  const loc = museLocation(j);
  const body = clean(j.contents ?? "");
  const text = `${j.name} ${j.company?.name ?? ""} ${cats.join(" ")} ${loc} ${body}`;
  return {
    id: `muse-${j.id}`,
    title: j.name,
    company: j.company?.name || "Unknown",
    location: loc,
    region: inferRegion(`${loc} ${text}`),
    category: detectCategory(text),
    tech_tags: mergeTags(detectTechTags(text)),
    salary: parseSalary(body),
    posted: j.publication_date ? timeAgo(j.publication_date) : "Recent",
    ts: toTs(j.publication_date),
    workMode: detectWorkMode(`${loc} ${body}`) || "Onsite",
    source: "The Muse",
    apply_link: j.refs?.landing_page || `https://www.themuse.com/jobs`,
    snippet: body
  } as Job;
}

async function fetchMusePage(page: number, signal?: AbortSignal): Promise<MuseItem[]> {
  const res = await fetch(`https://www.themuse.com/api/public/jobs?page=${page}&descending=true`, { cache: "no-store", signal });
  if (!res.ok) throw new Error(`The Muse: HTTP ${res.status}`);
  const data = await res.json();
  return data?.results ?? [];
}

async function fetchMuse(query: string, signal?: AbortSignal): Promise<Job[]> {
  const pages = await Promise.all([1, 2, 3, 4, 5, 6].map((p) => fetchMusePage(p, signal).catch(() => [])));
  const items = pages.flat();
  if (items.length === 0) throw new Error("The Muse: no results");
  const filtered = applyQueryFilter(
    items,
    (j) => `${j.name} ${j.company?.name ?? ""} ${(j.categories ?? []).map((c) => c.name).join(" ")} ${museLocation(j)} ${clean(j.contents ?? "", 300)}`,
    query
  );
  return filtered.slice(0, 1000).map(mapMuseItem);
}

/* ---------------- Greenhouse (curated company boards) ---------------- */
// Each public board sends CORS `*`. We fan out across a curated set and filter
// client-side; `content=false` keeps each response light.
// Real logos for the curated company boards (Greenhouse/Ashby/Lever don't return
// a logo in their list APIs). Keyed by board slug → company domain; served by a
// free keyless logo CDN, falling back to initials on error.
const COMPANY_DOMAINS: Record<string, string> = {
  // Greenhouse
  stripe: "stripe.com", anthropic: "anthropic.com", figma: "figma.com", discord: "discord.com",
  robinhood: "robinhood.com", dropbox: "dropbox.com", airbnb: "airbnb.com", gusto: "gusto.com",
  brex: "brex.com", twitch: "twitch.tv", pinterest: "pinterest.com", lyft: "lyft.com",
  flexport: "flexport.com", chime: "chime.com", affirm: "affirm.com", twilio: "twilio.com",
  gitlab: "gitlab.com", instacart: "instacart.com", asana: "asana.com", coinbase: "coinbase.com",
  databricks: "databricks.com", datadog: "datadoghq.com", mongodb: "mongodb.com", cloudflare: "cloudflare.com",
  reddit: "reddit.com", elastic: "elastic.co", roblox: "roblox.com", samsara: "samsara.com",
  sofi: "sofi.com", faire: "faire.com",
  // Ashby
  openai: "openai.com", ramp: "ramp.com", notion: "notion.so", linear: "linear.app",
  perplexity: "perplexity.ai", cohere: "cohere.com", elevenlabs: "elevenlabs.io", harvey: "harvey.ai",
  sierra: "sierra.ai", vanta: "vanta.com", replit: "replit.com", writer: "writer.com",
  benchling: "benchling.com", baseten: "baseten.co",
  hex: "hex.tech", modal: "modal.com", astronomer: "astronomer.io", posthog: "posthog.com",
  // Lever
  palantir: "palantir.com", gopuff: "gopuff.com", spotify: "spotify.com",
  contentsquare: "contentsquare.com", swile: "swile.co", alloy: "alloy.com", binance: "binance.com"
};
function clearbitLogo(slug: string): string | undefined {
  const d = COMPANY_DOMAINS[slug];
  return d ? `https://icons.duckduckgo.com/ip3/${d}.ico` : undefined;
}

const GREENHOUSE: Array<[slug: string, name: string]> = [
  ["stripe", "Stripe"], ["anthropic", "Anthropic"], ["figma", "Figma"],
  ["discord", "Discord"], ["robinhood", "Robinhood"], ["dropbox", "Dropbox"],
  ["airbnb", "Airbnb"], ["gusto", "Gusto"], ["brex", "Brex"], ["twitch", "Twitch"],
  // onsite-heavy enterprises (global offices)
  ["pinterest", "Pinterest"], ["lyft", "Lyft"], ["flexport", "Flexport"],
  ["chime", "Chime"], ["affirm", "Affirm"], ["twilio", "Twilio"],
  ["gitlab", "GitLab"], ["instacart", "Instacart"], ["asana", "Asana"], ["coinbase", "Coinbase"],
  // large tech boards (thousands of roles each)
  ["databricks", "Databricks"], ["datadog", "Datadog"], ["mongodb", "MongoDB"], ["cloudflare", "Cloudflare"],
  ["reddit", "Reddit"], ["elastic", "Elastic"], ["roblox", "Roblox"], ["samsara", "Samsara"],
  ["sofi", "SoFi"], ["faire", "Faire"],
  // employers with teams in the Philippines
  ["xendit", "Xendit"], ["thunes", "Thunes"], ["payoneer", "Payoneer"]
];

type GHJob = {
  id: number; title: string; updated_at?: string;
  absolute_url: string; location?: { name?: string };
  departments?: { name?: string }[];
};

async function fetchGHBoard(slug: string, name: string, signal?: AbortSignal): Promise<Job[]> {
  const res = await fetch(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=false`, { cache: "no-store", signal });
  if (!res.ok) throw new Error(`Greenhouse ${slug}: HTTP ${res.status}`);
  const data = await res.json();
  const jobs: GHJob[] = data?.jobs ?? [];
  return jobs.map((j) => {
    const dept = (j.departments ?? []).map((d) => d.name).filter(Boolean).join(" · ");
    const loc = j.location?.name || "—";
    const text = `${j.title} ${name} ${dept} ${loc}`;
    return {
      id: `gh-${slug}-${j.id}`,
      title: j.title,
      company: name,
      location: loc,
      region: inferRegion(`${loc} ${text}`),
      category: detectCategory(text),
      tech_tags: detectTechTags(text).slice(0, 8),
      salary: "Not disclosed",
      posted: j.updated_at ? timeAgo(j.updated_at) : "Recent",
      ts: toTs(j.updated_at),
      workMode: detectWorkMode(`${loc} ${j.title}`) || "Onsite",
      source: "Greenhouse",
      apply_link: j.absolute_url,
      logo: clearbitLogo(slug),
      snippet: `${dept ? dept + ". " : ""}Open role at ${name}${loc && loc !== "—" ? ` — ${loc}` : ""}. Open the posting for the full description and to apply.`
    } as Job;
  });
}

async function fetchGreenhouse(query: string, signal?: AbortSignal): Promise<Job[]> {
  const settled = await Promise.allSettled(GREENHOUSE.map(([slug, name]) => fetchGHBoard(slug, name, signal)));
  if (settled.every((s) => s.status === "rejected")) throw new Error("Greenhouse: all boards failed");
  const out: Job[] = [];
  for (const s of settled) {
    if (s.status !== "fulfilled") continue;
    const kept = applyQueryFilter(s.value, (j) => `${j.title} ${j.company} ${j.location} ${j.snippet}`, query, 3)
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 60); // cap per company
    out.push(...kept);
  }
  return out.sort((a, b) => b.ts - a.ts).slice(0, 1500);
}

/* ---------------- Ashby (startup boards — onsite + remote) ---------------- */
// Public posting API, CORS `*`. Rich data incl. an explicit workplaceType.
const ASHBY: Array<[slug: string, name: string]> = [
  ["openai", "OpenAI"], ["ramp", "Ramp"], ["notion", "Notion"], ["linear", "Linear"],
  ["perplexity", "Perplexity"], ["cohere", "Cohere"], ["elevenlabs", "ElevenLabs"],
  ["harvey", "Harvey"], ["sierra", "Sierra"], ["vanta", "Vanta"], ["replit", "Replit"],
  ["writer", "Writer"], ["benchling", "Benchling"], ["baseten", "Baseten"],
  ["hex", "Hex"], ["modal", "Modal"], ["astronomer", "Astronomer"], ["posthog", "PostHog"]
];

type AshbyJob = {
  id: string; title: string; department?: string; team?: string;
  employmentType?: string; location?: string; isRemote?: boolean;
  workplaceType?: string; publishedAt?: string; isListed?: boolean;
  jobUrl?: string; applyUrl?: string; descriptionPlain?: string;
};

function ashbyWorkMode(j: AshbyJob): "Remote" | "Hybrid" | "Onsite" | "" {
  const w = (j.workplaceType || "").toLowerCase();
  if (w.includes("remote")) return "Remote";
  if (w.includes("hybrid")) return "Hybrid";
  if (w.includes("onsite") || w.includes("on-site") || w.includes("in office")) return "Onsite";
  if (j.isRemote) return "Remote";
  return detectWorkMode(`${j.location ?? ""} ${j.title}`) || "Onsite";
}

async function fetchAshbyBoard(slug: string, name: string, signal?: AbortSignal): Promise<Job[]> {
  const res = await fetch(`https://api.ashbyhq.com/posting-api/job-board/${slug}`, { cache: "no-store", signal });
  if (!res.ok) throw new Error(`Ashby ${slug}: HTTP ${res.status}`);
  const data = await res.json();
  const jobs: AshbyJob[] = (data?.jobs ?? []).filter((j: AshbyJob) => j.isListed !== false);
  return jobs.map((j) => {
    const dept = [j.department, j.team].filter(Boolean).join(" · ");
    const loc = j.location || "—";
    const body = clean(j.descriptionPlain ?? "");
    const text = `${j.title} ${name} ${dept} ${loc} ${body}`;
    return {
      id: `ashby-${slug}-${j.id}`,
      title: j.title.trim(),
      company: name,
      location: loc,
      region: inferRegion(`${loc} ${text}`),
      category: detectCategory(text),
      tech_tags: detectTechTags(text).slice(0, 8),
      salary: parseSalary(body),
      posted: j.publishedAt ? timeAgo(j.publishedAt) : "Recent",
      ts: toTs(j.publishedAt),
      workMode: ashbyWorkMode(j),
      source: "Ashby",
      logo: clearbitLogo(slug),
      apply_link: j.jobUrl || j.applyUrl || `https://jobs.ashbyhq.com/${slug}/${j.id}`,
      snippet: body || `${dept ? dept + ". " : ""}Open role at ${name}.`
    } as Job;
  });
}

async function fetchAshby(query: string, signal?: AbortSignal): Promise<Job[]> {
  const settled = await Promise.allSettled(ASHBY.map(([slug, name]) => fetchAshbyBoard(slug, name, signal)));
  if (settled.every((s) => s.status === "rejected")) throw new Error("Ashby: all boards failed");
  const out: Job[] = [];
  for (const s of settled) {
    if (s.status !== "fulfilled") continue;
    const kept = applyQueryFilter(s.value, (j) => `${j.title} ${j.company} ${j.location} ${j.snippet}`, query, 3)
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 60);
    out.push(...kept);
  }
  return out.sort((a, b) => b.ts - a.ts).slice(0, 1500);
}

/* ---------------- Lever (company boards — onsite + remote) ---------------- */
// Public postings API, CORS `*`. Includes an explicit workplaceType.
const LEVER: Array<[slug: string, name: string]> = [
  ["palantir", "Palantir"], ["gopuff", "Gopuff"], ["spotify", "Spotify"],
  ["contentsquare", "Contentsquare"], ["swile", "Swile"], ["alloy", "Alloy"], ["binance", "Binance"],
  // employers with teams in the Philippines
  ["coins", "Coins.ph"], ["ninjavan", "Ninja Van"], ["lalamove", "Lalamove"]
];

type LeverJob = {
  id: string; text: string; createdAt?: number;
  categories?: { commitment?: string; location?: string; team?: string; department?: string };
  country?: string; workplaceType?: string;
  hostedUrl?: string; applyUrl?: string; descriptionPlain?: string;
};

function leverWorkMode(j: LeverJob): "Remote" | "Hybrid" | "Onsite" | "" {
  const w = (j.workplaceType || "").toLowerCase();
  if (w.includes("remote")) return "Remote";
  if (w.includes("hybrid")) return "Hybrid";
  if (w.includes("on-site") || w.includes("onsite")) return "Onsite";
  return detectWorkMode(`${j.categories?.location ?? ""} ${j.text}`) || "Onsite";
}

async function fetchLeverBoard(slug: string, name: string, signal?: AbortSignal): Promise<Job[]> {
  const res = await fetch(`https://api.lever.co/v0/postings/${slug}?mode=json&limit=200`, { cache: "no-store", signal });
  if (!res.ok) throw new Error(`Lever ${slug}: HTTP ${res.status}`);
  const jobs: LeverJob[] = await res.json();
  if (!Array.isArray(jobs)) throw new Error(`Lever ${slug}: unexpected response`);
  return jobs.map((j) => {
    const loc = j.categories?.location || j.country || "—";
    const dept = [j.categories?.department, j.categories?.team].filter(Boolean).join(" · ");
    const body = clean(j.descriptionPlain ?? "");
    const text = `${j.text} ${name} ${dept} ${loc} ${body}`;
    return {
      id: `lever-${slug}-${j.id}`,
      title: j.text,
      company: name,
      location: loc,
      region: inferRegion(`${loc} ${text}`),
      category: detectCategory(text),
      tech_tags: detectTechTags(text).slice(0, 8),
      salary: parseSalary(body),
      posted: j.createdAt ? timeAgo(j.createdAt) : "Recent",
      ts: toTs(j.createdAt),
      workMode: leverWorkMode(j),
      source: "Lever",
      logo: clearbitLogo(slug),
      apply_link: j.hostedUrl || j.applyUrl || `https://jobs.lever.co/${slug}/${j.id}`,
      snippet: body || `${dept ? dept + ". " : ""}Open role at ${name}.`
    } as Job;
  });
}

async function fetchLever(query: string, signal?: AbortSignal): Promise<Job[]> {
  const settled = await Promise.allSettled(LEVER.map(([slug, name]) => fetchLeverBoard(slug, name, signal)));
  if (settled.every((s) => s.status === "rejected")) throw new Error("Lever: all boards failed");
  const out: Job[] = [];
  for (const s of settled) {
    if (s.status !== "fulfilled") continue;
    const kept = applyQueryFilter(s.value, (j) => `${j.title} ${j.company} ${j.location} ${j.snippet}`, query, 3)
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 60);
    out.push(...kept);
  }
  return out.sort((a, b) => b.ts - a.ts).slice(0, 1000);
}

/* ---------------- Himalayas (remote, via proxy) ---------------- */
type HimalayasItem = {
  title: string; excerpt?: string; companyName?: string; companyLogo?: string; description?: string;
  minSalary?: number | null; maxSalary?: number | null; currency?: string | null;
  locationRestrictions?: string[]; categories?: string[];
  pubDate?: number | string; applicationLink?: string; guid?: string | number;
};

function himalayasSalary(j: HimalayasItem): string {
  if (j.minSalary && j.maxSalary) {
    const cur = j.currency || "USD";
    const sym = cur === "USD" ? "$" : `${cur} `;
    const f = (n: number) => (n >= 1000 ? `${sym}${Math.round(n / 1000)}k` : `${sym}${n}`);
    return `${f(j.minSalary)} – ${f(j.maxSalary)}`;
  }
  return "Not disclosed";
}

function himalayasTs(pub?: number | string): number {
  if (typeof pub === "number") return pub < 1e12 ? pub * 1000 : pub;
  return toTs(pub);
}

function mapHimalayas(j: HimalayasItem): Job {
  const loc = (j.locationRestrictions ?? []).filter(Boolean).join(", ") || "Remote";
  const cats = j.categories ?? [];
  const body = clean(j.description ?? j.excerpt ?? "");
  const text = `${j.title} ${j.companyName ?? ""} ${cats.join(" ")} ${loc} ${j.excerpt ?? ""}`;
  const ts = himalayasTs(j.pubDate);
  return {
    id: `himalayas-${j.guid ?? j.applicationLink}`,
    title: j.title,
    company: j.companyName || "Unknown",
    location: /remote/i.test(loc) ? loc : `Remote — ${loc}`,
    region: "Remote",
    category: detectCategory(text),
    tech_tags: mergeTags(cats.map((c) => c.replace(/-/g, " ")), detectTechTags(text)),
    salary: himalayasSalary(j),
    posted: ts ? timeAgo(new Date(ts).toISOString()) : "Recent",
    ts,
    workMode: detectWorkMode(`${loc} ${text}`) || "Remote",
    source: "Himalayas",
    apply_link: j.applicationLink || "https://himalayas.app/jobs",
    logo: j.companyLogo,
    snippet: body || clean(j.excerpt ?? "")
  } as Job;
}

let himalayasCursor: string | null = null;

async function fetchHimalayasPage(cursor: string | null, signal?: AbortSignal): Promise<{ items: HimalayasItem[]; nextCursor: string | null }> {
  const url = `https://himalayas.app/jobs/api?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
  const res = await fetch(proxied(url), { cache: "no-store", signal });
  if (!res.ok) throw new Error(`Himalayas: HTTP ${res.status}`);
  const data = await res.json();
  if (data?.error) throw new Error(`Himalayas: ${data.error}`);
  return { items: data?.jobs ?? [], nextCursor: data?.nextCursor ?? null };
}

async function fetchHimalayas(query: string, signal?: AbortSignal): Promise<Job[]> {
  const { items, nextCursor } = await fetchHimalayasPage(null, signal);
  himalayasCursor = nextCursor;
  const filtered = applyQueryFilter(
    items,
    (j) => `${j.title} ${j.companyName ?? ""} ${(j.categories ?? []).join(" ")} ${j.excerpt ?? ""}`,
    query
  );
  return filtered.slice(0, 1000).map(mapHimalayas);
}

/* ---------------- We Work Remotely (RSS, via proxy) ---------------- */
function mapWWR(title: string, link: string, description: string, region: string, ts: number): Job {
  // WWR titles are usually "Company: Job Title".
  let company = "Unknown";
  let role = title;
  const idx = title.indexOf(":");
  if (idx > 0 && idx < title.length - 1) {
    company = title.slice(0, idx).trim();
    role = title.slice(idx + 1).trim();
  }
  const body = clean(description);
  const loc = region || "Remote";
  const text = `${role} ${company} ${loc} ${body}`;
  return {
    id: `wwr-${link}`,
    title: role || title,
    company,
    location: /remote/i.test(loc) ? loc : `Remote — ${loc}`,
    region: inferRegion(`${loc} remote ${text}`) === "Other" ? "Remote" : inferRegion(`${loc} remote ${text}`),
    category: detectCategory(text),
    tech_tags: detectTechTags(text).slice(0, 8),
    salary: parseSalary(body),
    posted: ts ? timeAgo(new Date(ts).toISOString()) : "Recent",
    ts,
    workMode: detectWorkMode(`${loc} ${text}`) || "Remote",
    source: "We Work Remotely",
    apply_link: link,
    snippet: body
  };
}

async function fetchWWR(query: string, signal?: AbortSignal): Promise<Job[]> {
  const res = await fetch(proxied("https://weworkremotely.com/remote-jobs.rss"), { cache: "no-store", signal });
  if (!res.ok) throw new Error(`We Work Remotely: HTTP ${res.status}`);
  const xml = await res.text();
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  if (doc.querySelector("parsererror")) throw new Error("We Work Remotely: bad feed");
  const items = Array.from(doc.querySelectorAll("item"));
  const get = (el: Element, tag: string) => el.querySelector(tag)?.textContent?.trim() ?? "";
  const mapped = items.map((el) => {
    const title = get(el, "title");
    const link = get(el, "link") || get(el, "guid");
    const description = get(el, "description");
    const region = get(el, "region");
    const pub = get(el, "pubDate");
    return mapWWR(title, link, description, region, toTs(pub));
  }).filter((j) => j.apply_link);
  return applyQueryFilter(mapped, (j) => `${j.title} ${j.company} ${j.snippet}`, query).slice(0, 1000);
}

/* ---------------- Jobs embedded in a public page ---------------- */
/** Skill Jobs and Shomvob are Next.js sites whose public listing page carries
 *  its jobs inside the HTML (as `initialJobs`). This reads that list from the
 *  page a visitor gets — no API, no key. */
export function embeddedJobs<T>(html: string): T[] {
  let text = "";
  const chunk = /self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g;
  for (let m = chunk.exec(html); m; m = chunk.exec(html)) {
    try { text += JSON.parse(`"${m[1]}"`); } catch { /* skip a chunk that isn't plain text */ }
  }
  const at = text.indexOf('"initialJobs":[');
  if (at < 0) return [];
  const start = at + '"initialJobs":'.length;
  let depth = 0, inString = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (c === "\\") i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === "[" || c === "{") depth++;
    else if ((c === "]" || c === "}") && --depth === 0) {
      try { const list = JSON.parse(text.slice(start, i + 1)); return Array.isArray(list) ? list : []; } catch { return []; }
    }
  }
  return [];
}

/* ---------------- Skill Jobs (Bangladesh, public page via proxy) ---------------- */
type SkillJob = {
  id: number; slug: string; title: string; type?: string;
  company_info?: { name?: string; logo?: string }; company_name?: string;
  end_date?: string; location?: string; division?: string;
  min_salary?: number; max_salary?: number; isNegotiable?: boolean;
  level?: string; workplace?: string; no_of_vacancy?: number; created_at?: string;
};

function skillWorkMode(w?: string): "Remote" | "Hybrid" | "Onsite" | "" {
  const s = (w || "").toLowerCase();
  if (s.includes("home") || s.includes("remote")) return "Remote";
  if (s.includes("hybrid")) return "Hybrid";
  if (s.includes("office")) return "Onsite";
  return "";
}

function skillSalary(j: SkillJob): string {
  if (j.min_salary && j.max_salary) return `৳${j.min_salary.toLocaleString()} – ৳${j.max_salary.toLocaleString()}`;
  if (j.max_salary) return `Up to ৳${j.max_salary.toLocaleString()}`;
  if (j.isNegotiable) return "Negotiable";
  return "Not disclosed";
}

function mapSkillJob(j: SkillJob): Job {
  const company = j.company_info?.name || j.company_name || "Unknown";
  const rawLogo = j.company_info?.logo || "";
  const logo = rawLogo ? (rawLogo.startsWith("http") ? rawLogo : `https://studio.skill.jobs${rawLogo}`) : undefined;
  const loc = j.location || j.division || "Bangladesh";
  const text = `${j.title} ${company} ${loc} ${j.level ?? ""} ${j.type ?? ""}`;
  const parts = [j.type, j.level, j.workplace].filter(Boolean).join(" · ");
  return {
    id: `skilljobs-${j.id}`,
    title: j.title,
    company,
    location: loc,
    region: inferRegion(`${loc} ${j.division ?? ""} Bangladesh`),
    category: detectCategory(text),
    tech_tags: detectTechTags(text).slice(0, 8),
    salary: skillSalary(j),
    posted: j.created_at ? timeAgo(j.created_at) : "Recent",
    ts: toTs(j.created_at),
    workMode: skillWorkMode(j.workplace) || "Onsite",
    source: "Skill Jobs",
    apply_link: `https://skill.jobs/jobs/${j.slug}`,
    logo,
    snippet: `${parts}${j.no_of_vacancy ? ` · ${j.no_of_vacancy} vacancy` : ""}${j.end_date ? `. Deadline: ${j.end_date}.` : ""}`.trim()
  } as Job;
}

async function fetchSkillJobs(query: string, signal?: AbortSignal): Promise<Job[]> {
  const res = await fetch(proxied("https://skill.jobs/browse-jobs"), { cache: "no-store", signal });
  if (!res.ok) throw new Error(`Skill Jobs: HTTP ${res.status}`);
  const items = embeddedJobs<SkillJob>(await res.text()).filter((j) => j && j.slug && j.title);
  if (items.length === 0) throw new Error("Skill Jobs: no jobs on the page");
  return applyQueryFilter(items.map(mapSkillJob), (j) => `${j.title} ${j.company} ${j.snippet}`, query).slice(0, 1000);
}

/* ---------------- Shomvob (Bangladesh, public homepage via proxy) ---------------- */
type ShomvobJob = {
  id: number; job_title?: string; company_name?: string; company_logo?: string; salary_range?: string;
  job_locations_en?: string; job_locations?: string; location_type?: string;
  job_live_at?: string; application_deadline?: string;
  job_type_en?: string; employment_status_en?: string; work_exp_en?: string; vacancy?: number;
};

function mapShomvob(j: ShomvobJob): Job {
  const loc = j.job_locations_en || j.job_locations || "Bangladesh";
  const pay = (j.salary_range || "").trim();
  // Salary is written in Bengali; without a figure it just says "negotiable".
  const salary = !pay || /^(--|n\/a)$/i.test(pay) ? "Not disclosed" : /[0-9\u09E6-\u09EF]/.test(pay) ? pay.replace(/tk\.?\s*/i, "৳") : "Negotiable";
  const text = `${j.job_title ?? ""} ${j.company_name ?? ""} ${j.job_type_en ?? ""} ${loc}`;
  const parts = [j.employment_status_en, j.job_type_en, j.work_exp_en ? `${j.work_exp_en} experience` : ""].filter(Boolean).join(" · ");
  return {
    id: `shomvob-${j.id}`,
    title: j.job_title || "Untitled role",
    company: j.company_name || "Unknown",
    location: loc,
    region: inferRegion(`${loc} Bangladesh`),
    category: detectCategory(text),
    tech_tags: detectTechTags(text).slice(0, 8),
    salary,
    posted: j.job_live_at ? timeAgo(j.job_live_at) : "Recent",
    ts: toTs(j.job_live_at),
    workMode: detectWorkMode(`${j.location_type ?? ""} ${text}`) || "Onsite",
    source: "Shomvob",
    apply_link: `https://app.shomvob.co/single-job-description?id=${j.id}`,
    logo: j.company_logo && j.company_logo.startsWith("https://") ? j.company_logo : undefined,
    snippet: `${parts}${j.vacancy ? ` · ${j.vacancy} vacancy` : ""}${j.application_deadline ? `. Deadline: ${j.application_deadline}.` : ""}`.trim()
  } as Job;
}

async function fetchShomvob(query: string, signal?: AbortSignal): Promise<Job[]> {
  const res = await fetch(proxied("https://shomvob.com/"), { cache: "no-store", signal });
  if (!res.ok) throw new Error(`Shomvob: HTTP ${res.status}`);
  const items = embeddedJobs<ShomvobJob>(await res.text()).filter((j) => j && j.id && j.job_title);
  if (items.length === 0) throw new Error("Shomvob: no jobs on the page");
  return applyQueryFilter(items.map(mapShomvob), (j) => `${j.title} ${j.company} ${j.location} ${j.snippet}`, query).slice(0, 1000);
}

/* ---------------- Shared helpers for Bangladesh HTML/REST portals ---------------- */
// These portals don't send CORS, so they're read through the host-allowlisted
// proxy. Pages come back as HTML we parse with DOMParser (same pattern as
// LinkedIn / We Work Remotely); bdjobscareers exposes a WordPress REST feed.

const BD_CITIES = [
  "Dhaka", "Chattogram", "Chittagong", "Khulna", "Rajshahi", "Sylhet", "Barishal", "Barisal",
  "Rangpur", "Mymensingh", "Gazipur", "Narayanganj", "Cumilla", "Comilla", "Bogura", "Bogra",
  "Jashore", "Jessore", "Savar", "Tangail", "Cox's Bazar"
];
function bdCity(text: string, fallback = "Bangladesh"): string {
  const hit = BD_CITIES.find((c) => new RegExp(`\\b${c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text));
  return hit || fallback;
}

/** Strip emoji / decoration and cut a "… Job Circular 2026 নিয়োগ" style post
 *  title down to the employer name. */
function circularCompany(rawTitle: string): string {
  let t = decodeEntities(rawTitle || "").replace(/\s+/g, " ").trim();
  t = t.replace(/[←-⇿⌀-➿⬀-⯿️❤☀-⛿]/g, " ");
  t = t.split(/\b(?:job\s*circular|recruitment|vacanc|hiring|career\b)/i)[0];
  t = t.split("নিয়োগ")[0].split("চাকরি")[0].split("বিজ্ঞপ্তি")[0];
  t = t.replace(/\b(?:19|20)\d{2}\b.*$/, "");
  t = t.replace(/\s*[|–—].*$/, "");
  t = t.replace(/\s+/g, " ").trim();
  return t || "Bangladesh employer";
}
function cleanTitle(rawTitle: string): string {
  return decodeEntities(rawTitle || "")
    .replace(/[←-⇿⌀-➿⬀-⯿️❤☀-⛿]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchProxiedDoc(url: string, mime: "text/html" | "text/xml", label: string, signal?: AbortSignal): Promise<Document> {
  const res = await fetch(proxied(url), { cache: "no-store", signal });
  if (!res.ok) throw new Error(`${label}: HTTP ${res.status}`);
  const text = await res.text();
  const doc = new DOMParser().parseFromString(text, mime);
  if (doc.querySelector("parsererror")) throw new Error(`${label}: bad document`);
  return doc;
}
const txt = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, " ").trim() ?? "";

/* ---------------- BD Jobs Careers (WordPress REST, via proxy) ---------------- */
type WPPost = {
  id: number; link: string; date?: string;
  title?: { rendered?: string };
  excerpt?: { rendered?: string };
  jetpack_featured_media_url?: string;
  _embedded?: {
    "wp:featuredmedia"?: Array<{ source_url?: string }>;
    "wp:term"?: Array<Array<{ name?: string; taxonomy?: string }>>;
  };
};

function mapWPPost(p: WPPost, source: string): Job {
  const rawTitle = p.title?.rendered ?? "";
  const title = cleanTitle(rawTitle) || "Job circular";
  const company = circularCompany(rawTitle);
  const terms = (p._embedded?.["wp:term"] ?? []).flat().map((t) => t?.name ?? "").filter(Boolean);
  const excerpt = clean(p.excerpt?.rendered ?? "");
  const text = `${title} ${company} ${terms.join(" ")} ${excerpt}`;
  const loc = bdCity(`${terms.join(" ")} ${title} ${excerpt}`);
  const img = p._embedded?.["wp:featuredmedia"]?.[0]?.source_url || p.jetpack_featured_media_url;
  return {
    id: `${source}-${p.id}`,
    title,
    company,
    location: loc,
    region: inferRegion(`${loc} Bangladesh`),
    category: detectCategory(text),
    tech_tags: mergeTags(terms.filter((t) => !/jobs?$|epaper|newspaper|today|prothom|pratidin|all jobs/i.test(t)), detectTechTags(text)),
    salary: "Not disclosed",
    posted: p.date ? timeAgo(p.date) : "Recent",
    ts: toTs(p.date),
    workMode: detectWorkMode(text) || "Onsite",
    source,
    apply_link: p.link,
    logo: img && /^https?:\/\//.test(img) ? img : undefined,
    snippet: excerpt || `${company} job circular published on ${source}. Open the posting for the full circular and how to apply.`
  } as Job;
}

async function fetchBDJobsCareers(query: string, signal?: AbortSignal): Promise<Job[]> {
  const base = "https://bdjobscareers.com/wp-json/wp/v2/posts?per_page=50&_embed=1";
  const url = query.trim() ? `${base}&search=${encodeURIComponent(query.trim())}` : base;
  const res = await fetch(proxied(url), { cache: "no-store", signal });
  if (!res.ok) throw new Error(`BD Jobs Careers: HTTP ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error("BD Jobs Careers: unexpected response");
  const items = (data as WPPost[]).filter((p) => p && p.id && p.link);
  return applyQueryFilter(items.map((p) => mapWPPost(p, "BD Jobs Careers")), (j) => `${j.title} ${j.company} ${j.snippet}`, query).slice(0, 1000);
}

/* ---------------- BD-Career (circular cards, via proxy) ---------------- */
// company-jobs is the deep one (paginate it); the others carry a single page.
const BDCAREER_DEEP = "company-jobs";
const BDCAREER_CATS = ["bank-jobs", "ngo-jobs", "govt-jobs"];

function mapBDCareerCard(card: Element): Job | null {
  const link = card.querySelector<HTMLAnchorElement>("a.bdc-card__thumb[href], a.bdc-card__title[href], a[href*='job-circular'], a[href]");
  const href = link?.getAttribute("href") || "";
  if (!href || !/^https?:\/\//.test(href) || /\/category\//.test(href)) return null;
  const rawTitle = txt(card.querySelector(".bdc-card__title")) || link?.getAttribute("title") || txt(link);
  if (!rawTitle) return null;
  const title = cleanTitle(rawTitle);
  const company = circularCompany(rawTitle);
  const cat = txt(card.querySelector(".bdc-card__cat"));
  const meta = txt(card.querySelector(".bdc-card__meta"));
  const img = card.querySelector<HTMLImageElement>(".bdc-card__thumb img, img")?.getAttribute("src") || undefined;
  const text = `${title} ${company} ${cat}`;
  const loc = bdCity(text);
  return {
    id: `bdcareer-${href.replace(/\W+/g, "-").slice(-60)}`,
    title: title || "Job circular",
    company,
    location: loc,
    region: inferRegion(`${loc} Bangladesh`),
    category: detectCategory(text),
    tech_tags: detectTechTags(text).slice(0, 8),
    salary: "Not disclosed",
    posted: meta && toTs(meta) ? timeAgo(new Date(toTs(meta)).toISOString()) : "Recent",
    ts: toTs(meta),
    workMode: "Onsite",
    source: "BD-Career",
    apply_link: href,
    logo: img && /^https?:\/\//.test(img) ? img : undefined,
    snippet: `${company} job circular${cat ? ` · ${cat}` : ""}. Open the posting on BD-Career for the full circular and how to apply.`
  } as Job;
}

async function fetchBDCareer(query: string, signal?: AbortSignal): Promise<Job[]> {
  // Paginate the deep category via ?paged=N; the smaller ones have one page.
  const urls = [
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((p) => `https://bd-career.com/category/${BDCAREER_DEEP}/${p > 1 ? `?paged=${p}` : ""}`),
    ...BDCAREER_CATS.map((c) => `https://bd-career.com/category/${c}/`)
  ];
  const settled = await Promise.allSettled(
    urls.map((u) => fetchProxiedDoc(u, "text/html", "BD-Career", signal))
  );
  if (settled.every((s) => s.status === "rejected")) throw new Error("BD-Career: all categories failed");
  const out: Job[] = [];
  const seen = new Set<string>();
  for (const s of settled) {
    if (s.status !== "fulfilled") continue;
    for (const card of Array.from(s.value.querySelectorAll(".bdc-card"))) {
      const job = mapBDCareerCard(card);
      if (job && !seen.has(job.apply_link)) { seen.add(job.apply_link); out.push(job); }
    }
  }
  return applyQueryFilter(out, (j) => `${j.title} ${j.company} ${j.snippet}`, query).slice(0, 1000);
}

/* ---------------- job.com.bd (listing cards, via proxy) ---------------- */
function mapJobComBDCard(card: Element): Job | null {
  const a = card.querySelector<HTMLAnchorElement>("a[href*='jobs/details']");
  const href = a?.getAttribute("href") || "";
  const id = href.match(/[?&]i=(\d+)/)?.[1];
  if (!id) return null;
  const title = txt(card.querySelector(".job-title")) || txt(a);
  if (!title) return null;
  const company = txt(card.querySelector(".company-name")) || "Unknown";
  const info = txt(card.querySelector(".job-info")) || txt(card.querySelector(".job-details"));
  const type = txt(card.querySelector(".job-type-badge"));
  const whole = `${title} ${company} ${info} ${type}`;
  const loc = bdCity(`${info} ${whole}`);
  return {
    id: `jobcombd-${id}`,
    title,
    company,
    location: loc,
    region: inferRegion(`${loc} Bangladesh`),
    category: detectCategory(whole),
    tech_tags: detectTechTags(whole).slice(0, 8),
    salary: parseSalary(info) || "Not disclosed",
    posted: "Recent",
    ts: 0,
    workMode: detectWorkMode(whole) || "Onsite",
    source: "job.com.bd",
    apply_link: `https://job.com.bd/jobs/details/?i=${id}`,
    snippet: `${type ? type + ". " : ""}${info || `Open role at ${company}`}`.trim().slice(0, 400)
  } as Job;
}

async function fetchJobComBD(query: string, signal?: AbortSignal): Promise<Job[]> {
  const doc = await fetchProxiedDoc("https://job.com.bd/jobs/", "text/html", "job.com.bd", signal);
  const cards = Array.from(doc.querySelectorAll(".job-card"));
  if (cards.length === 0) throw new Error("job.com.bd: no cards");
  const seen = new Set<string>();
  const out: Job[] = [];
  for (const card of cards) {
    const job = mapJobComBDCard(card);
    if (job && !seen.has(job.apply_link)) { seen.add(job.apply_link); out.push(job); }
  }
  return applyQueryFilter(out, (j) => `${j.title} ${j.company} ${j.snippet}`, query).slice(0, 1000);
}

/* ---------------- Chakrie (listing cards, via proxy) ---------------- */
function mapChakrieCard(card: Element): Job | null {
  const a = card.querySelector<HTMLAnchorElement>("a[href*='/job/']");
  let href = a?.getAttribute("href") || "";
  if (href && !/^https?:\/\//.test(href)) href = `https://chakrie.com${href.startsWith("/") ? "" : "/"}${href}`;
  if (!href) return null;
  const title = txt(card.querySelector(".job-result-card__title")) || txt(a);
  if (!title) return null;
  const company = txt(card.querySelector(".job-result-card__company")) || "Unknown";
  const loc = txt(card.querySelector(".job-result-card__location")) || "Bangladesh";
  const meta = txt(card.querySelector(".job-result-card__meta"));
  const img = card.querySelector<HTMLImageElement>("img")?.getAttribute("src") || undefined;
  const whole = `${title} ${company} ${loc} ${meta}`;
  return {
    id: `chakrie-${href.split("/").filter(Boolean).pop() || title}`,
    title: cleanTitle(title),
    company,
    location: loc || "Bangladesh",
    region: inferRegion(`${loc} Bangladesh ${whole}`),
    category: detectCategory(whole),
    tech_tags: detectTechTags(whole).slice(0, 8),
    salary: parseSalary(meta) || "Not disclosed",
    posted: "Recent",
    ts: 0,
    workMode: detectWorkMode(`${loc} ${whole}`) || "Onsite",
    source: "Chakrie",
    apply_link: href,
    logo: img && /^https?:\/\//.test(img) ? img : img ? `https://chakrie.com${img}` : undefined,
    snippet: `${meta ? meta + ". " : ""}Open role at ${company}${loc ? ` — ${loc}` : ""}. Open on Chakrie to apply.`.trim()
  } as Job;
}

async function fetchChakrie(query: string, signal?: AbortSignal): Promise<Job[]> {
  const base = `https://chakrie.com/jobs/?q=${encodeURIComponent(query.trim())}`;
  const settled = await Promise.allSettled([1, 2, 3, 4, 5, 6, 7, 8].map((p) => fetchProxiedDoc(`${base}&page=${p}`, "text/html", "Chakrie", signal)));
  if (settled[0].status === "rejected") throw settled[0].reason;
  const cards = settled.flatMap((s) => (s.status === "fulfilled" ? Array.from(s.value.querySelectorAll(".job-result-card")) : []));
  if (cards.length === 0) throw new Error("Chakrie: no cards");
  const seen = new Set<string>();
  const out: Job[] = [];
  for (const card of cards) {
    const job = mapChakrieCard(card);
    if (job && !seen.has(job.apply_link)) { seen.add(job.apply_link); out.push(job); }
  }
  return applyQueryFilter(out, (j) => `${j.title} ${j.company} ${j.snippet}`, query).slice(0, 1000);
}

/* ---------------- MyJobs (homepage featured roles, via proxy) ---------------- */
async function fetchMyJobs(query: string, signal?: AbortSignal): Promise<Job[]> {
  const doc = await fetchProxiedDoc("https://myjobs.com.bd/", "text/html", "MyJobs", signal);
  const anchors = Array.from(doc.querySelectorAll<HTMLAnchorElement>("a[href*='/job-details/']"));
  const seen = new Set<string>();
  const out: Job[] = [];
  for (const a of anchors) {
    const hrefRaw = a.getAttribute("href") || "";
    const m = hrefRaw.match(/\/job-details\/(\d+)\/([a-z0-9-]+)/i);
    if (!m) continue;
    const id = m[1];
    if (seen.has(id)) continue;
    seen.add(id);
    const slugTitle = m[2].replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    const title = txt(a) && txt(a).length > 3 ? txt(a) : slugTitle;
    const href = /^https?:\/\//.test(hrefRaw) ? hrefRaw : `https://myjobs.com.bd${hrefRaw.startsWith("/") ? "" : "/"}${hrefRaw}`;
    const whole = `${title}`;
    out.push({
      id: `myjobs-${id}`,
      title,
      company: "Via MyJobs",
      location: "Bangladesh",
      region: "South Asia",
      category: detectCategory(whole),
      tech_tags: detectTechTags(whole).slice(0, 8),
      salary: "Not disclosed",
      posted: "Recent",
      ts: 0,
      workMode: detectWorkMode(whole) || "Onsite",
      source: "MyJobs",
      apply_link: href,
      snippet: `${title} — listed on MyJobs Bangladesh. Open the posting for company details and how to apply.`
    } as Job);
  }
  if (out.length === 0) throw new Error("MyJobs: no roles found");
  return applyQueryFilter(out, (j) => `${j.title} ${j.company}`, query).slice(0, 40);
}

/* ---------------- HN Who's Hiring ---------------- */
type HNComment = {
  id: number; text?: string | null; author?: string;
  created_at?: string; children?: HNComment[];
};

let cachedThreadId: number | null = null;

async function latestHiringThreadId(signal?: AbortSignal): Promise<number> {
  if (cachedThreadId) return cachedThreadId;
  const res = await fetch(
    "https://hn.algolia.com/api/v1/search_by_date?query=Who%20is%20hiring&tags=story",
    { cache: "no-store", signal }
  );
  if (!res.ok) throw new Error(`HN Hiring: HTTP ${res.status}`);
  const data = await res.json();
  const hits: Array<{ objectID: string; title?: string }> = data?.hits ?? [];
  const match = hits.find((h) => /ask hn:?\s*who is hiring/i.test(h.title ?? ""));
  if (!match) throw new Error("HN Hiring: no monthly thread found");
  cachedThreadId = parseInt(match.objectID, 10);
  return cachedThreadId;
}

function parseHNFirstLine(firstLine: string): { company: string; title: string; location: string } {
  let loc = "";
  const paren = firstLine.match(/\(([^)]*(remote|onsite|hybrid|worldwide|usa|europe|uk|canada|australia)[^)]*)\)/i);
  if (paren) loc = paren[1].trim();
  else if (/\bremote\b/i.test(firstLine)) loc = "Remote";

  const stripLoc = (s: string) => s.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
  const pipe = firstLine.split(/\s*[|｜]\s*/).map((s) => s.trim()).filter(Boolean);
  if (pipe.length >= 2) {
    return { company: stripLoc(pipe[0]).slice(0, 60) || "Unknown", title: pipe[1].slice(0, 90), location: loc || "—" };
  }
  const dash = firstLine.split(/\s+[–—-]\s+/).map((s) => s.trim()).filter(Boolean);
  if (dash.length >= 2) {
    return { company: stripLoc(dash[0]).slice(0, 60) || "Unknown", title: dash.slice(1).join(" – ").slice(0, 90), location: loc || "—" };
  }
  return { company: "Unknown", title: firstLine.slice(0, 90) || "HN hiring post", location: loc || "—" };
}

async function fetchHackerNews(query: string, signal?: AbortSignal): Promise<Job[]> {
  const threadId = await latestHiringThreadId(signal);
  const res = await fetch(`https://hn.algolia.com/api/v1/items/${threadId}`, { cache: "no-store", signal });
  if (!res.ok) throw new Error(`HN Hiring: HTTP ${res.status}`);
  const data = await res.json();
  const comments: HNComment[] = (data?.children ?? []).filter((c: HNComment) => c && c.text);

  const mapped: Job[] = comments.map((c) => {
    const rawFirst = (c.text ?? "").split("<p>")[0];
    const firstLine = clean(rawFirst);
    const { company, title, location } = parseHNFirstLine(firstLine);
    const full = clean(c.text ?? "");
    const text = `${title} ${company} ${full}`;
    return {
      id: `hn-${c.id}`,
      title,
      company,
      location,
      region: inferRegion(`${location} ${text}`),
      category: detectCategory(text),
      tech_tags: detectTechTags(text).slice(0, 8),
      salary: parseSalary(full),
      posted: c.created_at ? timeAgo(c.created_at) : "Recent",
      ts: toTs(c.created_at),
      workMode: detectWorkMode(`${location} ${full}`),
      source: "HN Hiring",
      apply_link: `https://news.ycombinator.com/item?id=${c.id}`,
      snippet: full
    } as Job;
  });

  return applyQueryFilter(mapped, (j) => `${j.title} ${j.company} ${j.snippet}`, query).slice(0, 1000);
}

/* ---------------- bdjobs (Bangladesh, via proxy) ---------------- */
type BDJobsItem = {
  Jobid: string; jobTitle?: string; companyName?: string;
  location?: string; publishDate?: string; deadline?: string;
  Salary?: string; WorkPlace?: string; experience?: string;
  jobContext?: string; jobDescription?: string; OnlineJob?: string;
};

type BDJobsResponse = { data?: BDJobsItem[]; premiumData?: BDJobsItem[]; error?: string };

async function fetchBDSeed(keyword: string, signal?: AbortSignal, pg = 1): Promise<BDJobsItem[]> {
  const res = await fetch(`/api/bdjobs?Keyword=${encodeURIComponent(keyword)}&pg=${pg}`, { cache: "no-store", signal });
  if (!res.ok) throw new Error(`bdjobs: HTTP ${res.status}`);
  const data: BDJobsResponse = await res.json();
  if (data.error) throw new Error(`bdjobs: ${data.error}`);
  return [...(data.premiumData ?? []), ...(data.data ?? [])];
}

function mapBDJob(j: BDJobsItem): Job {
  const text = `${j.jobTitle ?? ""} ${j.companyName ?? ""} ${clean(j.jobContext ?? "")}`;
  const loc = j.location || "Bangladesh";
  const deadline = j.deadline ? ` Deadline: ${j.deadline}.` : "";
  return {
    id: `bdjobs-${j.Jobid}`,
    title: j.jobTitle || "Untitled role",
    company: j.companyName || "Unknown",
    location: loc,
    region: inferRegion(`${loc} Bangladesh ${text}`),
    category: detectCategory(text),
    tech_tags: detectTechTags(text).slice(0, 8),
    salary: j.Salary && j.Salary !== "--" ? parseSalary(j.Salary) : "Not disclosed",
    posted: j.publishDate ? timeAgo(j.publishDate) : "Recent",
    ts: toTs(j.publishDate),
    workMode: detectWorkMode(`${loc} ${j.WorkPlace ?? ""} ${text}`) || "Onsite",
    source: "bdjobs",
    apply_link: `https://bdjobs.com/h/details/${j.Jobid}`,
    snippet: (clean(j.jobContext ?? j.jobDescription ?? "") + deadline).slice(0, 600)
  } as Job;
}

/** First page (100 newest) of the keyword — or of the whole board when there
 *  is no keyword. The background pass reads the remaining pages. */
async function fetchBDJobs(query: string, signal?: AbortSignal): Promise<Job[]> {
  const seen = new Set<string>();
  const out: Job[] = [];
  for (const item of await fetchBDSeed(query.trim(), signal)) {
    if (!item?.Jobid || seen.has(item.Jobid)) continue;
    seen.add(item.Jobid);
    out.push(mapBDJob(item));
  }
  return applyQueryFilter(out, (j) => `${j.title} ${j.company} ${j.snippet}`, query).slice(0, 1000);
}

/* ---------------- Kalibrr (Philippines, via proxy) ---------------- */
type KalibrrJob = {
  id: number; name: string; slug?: string; function?: string; tenure?: string;
  activation_date?: string; application_end_date?: string; description?: string;
  is_work_from_home?: boolean; is_hybrid?: boolean; is_open_to_fresh_grads?: boolean;
  company?: { code?: string; name?: string; logo_small?: string };
  company_name?: string;
  google_location?: { address_components?: { city?: string; region?: string; country?: string } };
};

export function kalibrrUrl(j: KalibrrJob): string {
  return `https://www.kalibrr.com/c/${j.company?.code ?? "company"}/jobs/${j.id}/${j.slug ?? ""}`;
}
export function kalibrrLocation(j: KalibrrJob): string {
  const a = j.google_location?.address_components ?? {};
  return [a.city, a.region && a.region !== a.city ? a.region : "", a.country || "Philippines"].filter(Boolean).join(", ");
}

function mapKalibrr(j: KalibrrJob): Job {
  const company = j.company?.name || j.company_name || "Unknown";
  const loc = kalibrrLocation(j);
  const body = clean(j.description ?? "", 500);
  const text = `${j.name} ${company} ${j.function ?? ""} ${body}`;
  const logo = j.company?.logo_small && j.company.logo_small.startsWith("https://") ? j.company.logo_small : undefined;
  const lead = [j.tenure, j.function, j.is_open_to_fresh_grads ? "Open to fresh graduates" : ""].filter(Boolean).join(" · ");
  return {
    id: `kalibrr-${j.id}`,
    title: j.name,
    company,
    location: loc,
    region: "Philippines",
    category: detectCategory(text),
    tech_tags: detectTechTags(text).slice(0, 8),
    salary: "Not disclosed",
    posted: j.activation_date ? timeAgo(j.activation_date) : "Recent",
    ts: toTs(j.activation_date),
    workMode: j.is_work_from_home ? "Remote" : j.is_hybrid ? "Hybrid" : "Onsite",
    source: "Kalibrr",
    apply_link: kalibrrUrl(j),
    logo,
    snippet: `${lead}${lead && body ? ". " : ""}${body}`.trim()
  } as Job;
}

async function fetchKalibrrPage(query: string, offset: number, signal?: AbortSignal): Promise<KalibrrJob[]> {
  const q = query.trim();
  const url = `https://www.kalibrr.com/kjs/job_board/search?limit=100&offset=${offset}&country=Philippines${q ? `&text=${encodeURIComponent(q)}` : "&sort=Freshness"}`;
  const res = await fetch(proxied(url), { cache: "no-store", signal });
  if (!res.ok) throw new Error(`Kalibrr: HTTP ${res.status}`);
  const data = await res.json();
  if (data?.error) throw new Error(`Kalibrr: ${data.error}`);
  return ((data?.jobs ?? []) as KalibrrJob[]).filter((j) => j && j.id && j.name);
}

let kalibrrMore = false;
async function fetchKalibrr(query: string, signal?: AbortSignal): Promise<Job[]> {
  const first = await fetchKalibrrPage(query, 0, signal);
  const second = first.length === 100 ? await fetchKalibrrPage(query, 100, signal).catch(() => []) : [];
  kalibrrMore = second.length === 100;
  return [...first, ...second].map(mapKalibrr).slice(0, 1000);
}

/* ---------------- JobStreet Philippines (via proxy) ---------------- */
type JobStreetJob = {
  id: string | number; title: string; companyName?: string; advertiser?: { description?: string };
  locations?: { label?: string }[]; workTypes?: string[];
  workArrangements?: { displayText?: string };
  salaryLabel?: string; listingDate?: string; teaser?: string; bulletPoints?: string[];
  classifications?: { classification?: { description?: string }; subclassification?: { description?: string } }[];
  branding?: { serpLogoUrl?: string };
};

function mapJobStreet(j: JobStreetJob): Job {
  const company = j.companyName || j.advertiser?.description || "Unknown";
  const loc = j.locations?.[0]?.label || "Philippines";
  const cls = j.classifications?.[0];
  const field = [cls?.classification?.description, cls?.subclassification?.description].filter(Boolean).join(" · ");
  const body = [j.teaser, ...(j.bulletPoints ?? [])].filter(Boolean).join(" · ");
  const text = `${j.title} ${company} ${field} ${body}`;
  const arrangement = (j.workArrangements?.displayText || "").toLowerCase();
  const logo = j.branding?.serpLogoUrl && j.branding.serpLogoUrl.startsWith("https://") ? j.branding.serpLogoUrl : undefined;
  return {
    id: `jobstreet-${j.id}`,
    title: j.title,
    company,
    location: loc,
    region: "Philippines",
    category: detectCategory(text),
    tech_tags: detectTechTags(text).slice(0, 8),
    salary: j.salaryLabel || "Not disclosed",
    posted: j.listingDate ? timeAgo(j.listingDate) : "Recent",
    ts: toTs(j.listingDate),
    workMode: arrangement.includes("remote") ? "Remote" : arrangement.includes("hybrid") ? "Hybrid" : "Onsite",
    source: "JobStreet",
    apply_link: `https://ph.jobstreet.com/job/${j.id}`,
    logo,
    snippet: [[(j.workTypes ?? []).join(", "), field].filter(Boolean).join(" · "), clean(body, 420)].filter(Boolean).join(". ")
  } as Job;
}

async function fetchJobStreetPage(query: string, page: number, signal?: AbortSignal): Promise<JobStreetJob[]> {
  const q = query.trim();
  const url = `https://ph.jobstreet.com/api/jobsearch/v5/search?siteKey=PH-Main&where=Philippines&pageSize=100&page=${page}&locale=en-PH${q ? `&keywords=${encodeURIComponent(q)}` : "&sortmode=ListedDate"}`;
  const res = await fetch(proxied(url), { cache: "no-store", signal });
  if (!res.ok) throw new Error(`JobStreet: HTTP ${res.status}`);
  const data = await res.json();
  if (data?.error) throw new Error(`JobStreet: ${data.error}`);
  return ((data?.data ?? []) as JobStreetJob[]).filter((j) => j && j.id && j.title);
}

let jobStreetMore = false;
async function fetchJobStreet(query: string, signal?: AbortSignal): Promise<Job[]> {
  const first = await fetchJobStreetPage(query, 1, signal);
  const second = first.length === 100 ? await fetchJobStreetPage(query, 2, signal).catch(() => []) : [];
  jobStreetMore = second.length === 100;
  return [...first, ...second].map(mapJobStreet).slice(0, 1000);
}

/* ---------------- PhilJobNet (Philippine government job portal, server route) ---------------- */
// PhilJobNet is an ASP.NET site with ViewState pagination that needs POST
// requests — handled server-side by /api/philjobnet. Pass 1 fetches one page;
// pass 2 goes deeper.
type PhilJobNetRaw = {
  slug: string; title: string; company: string; location: string;
  salary: string; info: string[]; logo: string;
};

function titleCase(s: string): string {
  return s.replace(/\b([A-Z])([A-Z]+)\b/g, (_, f: string, r: string) => f + r.toLowerCase());
}

function mapPhilJobNet(j: PhilJobNetRaw): Job {
  const id = j.slug.split("-").pop() || j.slug;
  const extras = j.info.filter((s) => s && !/not specified/i.test(s));
  const text = `${j.title} ${j.company} ${j.location} ${extras.join(" ")}`;
  // Extract date from info like "Posted 10/17/2026"
  const dateInfo = j.info.find((s) => /^Posted\s/i.test(s));
  const dateStr = dateInfo?.replace(/^Posted\s+/i, "");
  let ts = 0;
  if (dateStr) {
    const parts = dateStr.split("/");
    if (parts.length === 3) ts = toTs(`${parts[2]}-${parts[0].padStart(2, "0")}-${parts[1].padStart(2, "0")}`);
  }
  return {
    id: `philjobnet-${id}`,
    title: titleCase(j.title),
    company: titleCase(j.company),
    location: titleCase(j.location),
    region: "Philippines",
    category: detectCategory(text),
    tech_tags: detectTechTags(text).slice(0, 8),
    salary: j.salary && !/not specified/i.test(j.salary) ? j.salary : "Not disclosed",
    posted: dateStr ? timeAgo(dateStr.replace(/(\d+)\/(\d+)\/(\d+)/, "$3-$1-$2")) : "Recent",
    ts,
    workMode: "Onsite",
    source: "PhilJobNet",
    apply_link: `https://philjobnet.gov.ph/job-vacancies/job/${j.slug}`,
    logo: j.logo && j.logo.startsWith("https://") ? j.logo : undefined,
    snippet: [`Listed on PhilJobNet, the Philippine government job portal`, ...extras.filter((s) => !/^Posted\s/i.test(s))].join(". ")
  } as Job;
}

async function fetchPhilJobNetPage(query: string, pages: number, signal?: AbortSignal): Promise<PhilJobNetRaw[]> {
  const q = query.trim();
  const url = `/api/philjobnet?pages=${pages}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  const res = await fetch(url, { cache: "no-store", signal });
  if (!res.ok) throw new Error(`PhilJobNet: HTTP ${res.status}`);
  const data = await res.json();
  return (data?.jobs ?? []) as PhilJobNetRaw[];
}

let philJobNetMore = false;
async function fetchPhilJobNet(query: string, signal?: AbortSignal): Promise<Job[]> {
  // Pass 1: grab first 5 pages (50 jobs) for quick results
  const raw = await fetchPhilJobNetPage(query, 5, signal);
  philJobNetMore = raw.length >= 50;
  return raw.map(mapPhilJobNet);
}

/* ---------------- LinkedIn Philippines (via /api/linkedin) ---------------- */
// LinkedIn's guest jobs API returns HTML fragments with job cards.
// Parsed server-side by /api/linkedin, returned as JSON.
type LinkedInRaw = {
  urn: string; title: string; company: string; location: string;
  date: string; link: string; logo: string;
};

function mapLinkedIn(j: LinkedInRaw): Job {
  const text = `${j.title} ${j.company} ${j.location}`;
  return {
    id: `linkedin-${j.urn}`,
    title: j.title,
    company: j.company,
    location: j.location,
    region: "Philippines",
    category: detectCategory(text),
    tech_tags: detectTechTags(text).slice(0, 8),
    salary: "Not disclosed",
    posted: j.date ? timeAgo(j.date) : "Recent",
    ts: toTs(j.date),
    workMode: detectWorkMode(text),
    source: "LinkedIn PH",
    apply_link: j.link,
    logo: j.logo && j.logo.startsWith("https://") ? j.logo : undefined,
    snippet: `Listed on LinkedIn Jobs Philippines`
  } as Job;
}

async function fetchLinkedInPage(query: string, start: number, signal?: AbortSignal): Promise<LinkedInRaw[]> {
  const q = query.trim();
  const url = `/api/linkedin?start=${start}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  const res = await fetch(url, { cache: "no-store", signal });
  if (!res.ok) throw new Error(`LinkedIn: HTTP ${res.status}`);
  const data = await res.json();
  return (data?.jobs ?? []) as LinkedInRaw[];
}

let linkedInMore = false;
async function fetchLinkedIn(query: string, signal?: AbortSignal): Promise<Job[]> {
  const first = await fetchLinkedInPage(query, 0, signal);
  const second = first.length >= 10 ? await fetchLinkedInPage(query, 25, signal).catch(() => []) : [];
  linkedInMore = second.length >= 10;
  return [...first, ...second].map(mapLinkedIn);
}

/* ---------------- Progressive runner ---------------- */

const FETCHERS: Array<{ name: (typeof SOURCE_NAMES)[number]; fn: (q: string, signal?: AbortSignal) => Promise<Job[]> }> = [
  { name: "bdjobs", fn: fetchBDJobs },
  { name: "Skill Jobs", fn: fetchSkillJobs },
  { name: "Shomvob", fn: fetchShomvob },
  { name: "job.com.bd", fn: fetchJobComBD },
  { name: "Chakrie", fn: fetchChakrie },
  { name: "BD Jobs Careers", fn: fetchBDJobsCareers },
  { name: "BD-Career", fn: fetchBDCareer },
  { name: "MyJobs", fn: fetchMyJobs },
  { name: "The Muse", fn: fetchMuse },
  { name: "Greenhouse", fn: fetchGreenhouse },
  { name: "Ashby", fn: fetchAshby },
  { name: "Lever", fn: fetchLever },
  { name: "Arbeitnow", fn: fetchArbeitnow },
  { name: "Remotive", fn: fetchRemotive },
  { name: "RemoteOK", fn: fetchRemoteOK },
  { name: "Jobicy", fn: fetchJobicy },
  { name: "Himalayas", fn: fetchHimalayas },
  { name: "We Work Remotely", fn: fetchWWR },
  { name: "HN Hiring", fn: fetchHackerNews },
  { name: "Kalibrr", fn: fetchKalibrr },
  { name: "JobStreet", fn: fetchJobStreet },
  { name: "PhilJobNet", fn: fetchPhilJobNet },
  { name: "LinkedIn PH", fn: fetchLinkedIn }
];

export type ProgressUpdate = { jobs: Job[]; statuses: SourceStatus[]; done: boolean; background: boolean };

const MAX_JOBS = 12000;

/** A link with tracking parameters removed, for spotting the same posting twice.
 *  The rest of the query string stays: on some boards it is the job's id. */
function canonicalLink(link: string): string {
  const [path, qs = ""] = link.split("#")[0].split("?");
  const kept = qs.split("&").filter((p) => p && !/^(utm_|ref=|referrer=|source=|src=|gh_src=|lever-source)/i.test(p)).sort();
  return path.replace(/\/+$/, "") + (kept.length ? `?${kept.join("&")}` : "");
}

function isAbort(e: unknown): boolean {
  return e instanceof DOMException ? e.name === "AbortError" : (e as Error)?.name === "AbortError";
}

async function eachLimit<T>(items: T[], limit: number, fn: (t: T) => Promise<void>, signal?: AbortSignal) {
  for (let i = 0; i < items.length; i += limit) {
    if (signal?.aborted) return;
    await Promise.all(items.slice(i, i + limit).map(fn));
  }
}

/** Pass 1: one fast sweep of every source so results appear quickly.
 *  Pass 2 (background): keep digging — further pages of Kalibrr, JobStreet,
 *  bdjobs, The Muse, Jobicy and Himalayas — streaming new jobs in until caps hit. */
export async function searchJobsProgressive(
  query: string,
  onUpdate: (u: ProgressUpdate) => void,
  signal?: AbortSignal,
  only?: readonly string[]
): Promise<ProgressUpdate> {
  const fetchers = only ? FETCHERS.filter((f) => only.includes(f.name)) : FETCHERS;
  const uses = (name: string) => fetchers.some((f) => f.name === name);
  const statuses: SourceStatus[] = fetchers.map((f) => ({ name: f.name, state: "loading", count: 0 }));
  const collected: Job[] = [];

  const emit = (done: boolean, background: boolean) => {
    // Dedupe by canonical apply link AND by title+company, so the same role
    // cross-posted to several boards only shows once.
    const seenLink = new Set<string>();
    const seenRole = new Set<string>();
    const norm = (s: string) => (s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const jobs = collected.filter((j) => {
      if (!j.apply_link) return false;
      // keyword search matches the title / skills / company, not the body
      if (!matchesJobQuery(j, query)) return false;
      const link = canonicalLink(j.apply_link);
      const role = `${norm(j.title)}@${norm(j.company)}`;
      if (seenLink.has(link) || (j.company && j.company !== "Unknown" && seenRole.has(role))) return false;
      seenLink.add(link);
      seenRole.add(role);
      return true;
    }).slice(0, MAX_JOBS);
    onUpdate({ jobs, statuses: [...statuses], done, background });
    return { jobs, statuses, done, background };
  };
  const mark = (name: string, patch: Partial<SourceStatus>) => {
    const i = statuses.findIndex((s) => s.name === name);
    if (i >= 0) statuses[i] = { ...statuses[i], ...patch };
  };
  const bump = (name: string, add: number) => {
    const cur = statuses.find((s) => s.name === name);
    mark(name, { state: "done", count: (cur?.count ?? 0) + add });
  };

  onUpdate({ jobs: [], statuses: [...statuses], done: false, background: false });

  // ---- Pass 1 ----
  await Promise.all(
    fetchers.map(async (f) => {
      if (signal?.aborted) return;
      try {
        const found = await f.fn(query, signal);
        collected.push(...found);
        mark(f.name, { state: "done", count: found.length });
      } catch (e) {
        if (isAbort(e) || signal?.aborted) return;
        mark(f.name, { state: "failed", count: 0, error: e instanceof Error ? e.message : "failed" });
      }
      emit(false, false);
    })
  );
  if (signal?.aborted) return emit(true, false);

  // ---- Pass 2: background collection ----
  emit(false, true);

  // 2a. Kalibrr + JobStreet: the pages after the first two
  for (let offset = 200; uses("Kalibrr") && kalibrrMore && offset < 2000 && !signal?.aborted; offset += 100) {
    try {
      const items = await fetchKalibrrPage(query, offset, signal);
      if (items.length > 0) { collected.push(...items.map(mapKalibrr)); bump("Kalibrr", items.length); emit(false, true); }
      if (items.length < 100) break;
    } catch { break; }
  }
  for (let page = 3; uses("JobStreet") && jobStreetMore && page <= 10 && !signal?.aborted; page++) {
    try {
      const items = await fetchJobStreetPage(query, page, signal);
      if (items.length > 0) { collected.push(...items.map(mapJobStreet)); bump("JobStreet", items.length); emit(false, true); }
      if (items.length < 100) break;
    } catch { break; }
  }

  // 2b. bdjobs: the remaining pages of this search (or of the whole board)
  const seenBD = new Set<string>();
  for (const j of collected) {
    const m = /^bdjobs-(.+)$/.exec(j.id);
    if (m) seenBD.add(m[1]);
  }
  let bdDone = !uses("bdjobs") || seenBD.size < 100;
  const bdPages = Array.from({ length: 79 }, (_, i) => i + 2);
  await eachLimit(bdPages, 3, async (pg) => {
    if (bdDone || signal?.aborted || collected.length >= MAX_JOBS) return;
    let items: BDJobsItem[];
    try {
      items = await fetchBDSeed(query.trim(), signal, pg);
    } catch { bdDone = true; return; }
    const fresh = items.filter((it) => it?.Jobid && !seenBD.has(it.Jobid));
    for (const it of items) if (it?.Jobid) seenBD.add(it.Jobid);
    if (fresh.length === 0) { bdDone = true; return; }
    const kept = applyQueryFilter(fresh.map(mapBDJob), (j) => `${j.title} ${j.company} ${j.snippet}`, query);
    if (kept.length > 0) { collected.push(...kept); bump("bdjobs", kept.length); emit(false, true); }
  }, signal);

  // 2c. The Muse: a few more pages
  for (let p = 7; uses("The Muse") && p <= 22 && !signal?.aborted && collected.length < MAX_JOBS; p++) {
    try {
      const items = await fetchMusePage(p, signal);
      const kept = applyQueryFilter(
        items,
        (j) => `${j.name} ${j.company?.name ?? ""} ${(j.categories ?? []).map((c) => c.name).join(" ")} ${museLocation(j)}`,
        query
      ).slice(0, 60).map(mapMuseItem);
      if (kept.length > 0) { collected.push(...kept); bump("The Muse", kept.length); emit(false, true); }
    } catch (e) {
      if (isAbort(e)) break;
    }
  }

  // 2d. Jobicy: follow cursor pages
  let cursor = uses("Jobicy") ? jobicyCursor : null;
  for (let page = 0; page < 8 && cursor && !signal?.aborted; page++) {
    try {
      const res = await fetchJobicyPage(cursor, signal);
      cursor = res.hasMore ? res.nextCursor : null;
      const kept = applyQueryFilter(
        res.items,
        (j) => `${j.jobTitle} ${j.companyName} ${(j.jobIndustry ?? []).join(" ")} ${j.jobExcerpt ?? ""}`,
        query
      ).slice(0, 1000).map(mapJobicyItem);
      if (kept.length > 0) { collected.push(...kept); bump("Jobicy", kept.length); emit(false, true); }
    } catch (e) {
      if (isAbort(e)) break;
    }
  }

  // 2e. PhilJobNet: dig deeper (the government portal has 4,000+ vacancies)
  if (uses("PhilJobNet") && philJobNetMore && !signal?.aborted && collected.length < MAX_JOBS) {
    try {
      // Fetch up to 40 more pages (400 jobs) in the background
      const raw = await fetchPhilJobNetPage(query, 45, signal);
      // raw already includes the first 5 pages; filter to only the new ones
      const seenPJN = new Set(collected.filter((j) => j.source === "PhilJobNet").map((j) => j.id));
      const fresh = raw.map(mapPhilJobNet).filter((j) => !seenPJN.has(j.id));
      if (fresh.length > 0) { collected.push(...fresh); bump("PhilJobNet", fresh.length); emit(false, true); }
    } catch { /* PhilJobNet deep pagination failed, keep the initial results */ }
  }

  // 2f. LinkedIn PH: dig deeper (25 per page, up to 20 pages)
  for (let start = 50; uses("LinkedIn PH") && linkedInMore && start < 500 && !signal?.aborted && collected.length < MAX_JOBS; start += 25) {
    try {
      const items = await fetchLinkedInPage(query, start, signal);
      if (items.length > 0) { collected.push(...items.map(mapLinkedIn)); bump("LinkedIn PH", items.length); emit(false, true); }
      if (items.length < 10) break;
    } catch { break; }
  }

  // 2g. Himalayas: follow cursor pages
  let hcursor = uses("Himalayas") ? himalayasCursor : null;
  for (let page = 0; page < 40 && hcursor && !signal?.aborted && collected.length < MAX_JOBS; page++) {
    try {
      const res = await fetchHimalayasPage(hcursor, signal);
      hcursor = res.nextCursor;
      const kept = applyQueryFilter(
        res.items,
        (j) => `${j.title} ${j.companyName ?? ""} ${(j.categories ?? []).join(" ")} ${j.excerpt ?? ""}`,
        query
      ).slice(0, 1000).map(mapHimalayas);
      if (kept.length > 0) { collected.push(...kept); bump("Himalayas", kept.length); emit(false, true); }
    } catch (e) {
      if (isAbort(e)) break;
    }
  }

  return emit(true, false);
}

/** One-shot variant (kept for compatibility). */
export async function searchJobs(query: string): Promise<{ jobs: Job[]; errors: string[] }> {
  let last: ProgressUpdate = { jobs: [], statuses: [], done: false, background: false };
  await searchJobsProgressive(query, (u) => { last = u; });
  return {
    jobs: last.jobs,
    errors: last.statuses.filter((s) => s.state === "failed").map((s) => `${s.name}: ${s.error ?? "failed"}`)
  };
}
