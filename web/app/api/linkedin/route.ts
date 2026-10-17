// Server-side proxy for LinkedIn's public guest-jobs endpoint.
// Returns job listings as JSON parsed from the HTML fragments that LinkedIn
// serves without authentication.  The endpoint supports keyword + location
// search and pagination via `start` (0, 25, 50, ...).

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const keywords = (searchParams.get("q") ?? "").slice(0, 120).trim();
  const start = Math.min(Math.max(parseInt(searchParams.get("start") ?? "0", 10) || 0, 0), 975);

  const url = `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=${encodeURIComponent(keywords)}&location=Philippines&geoId=103121230&start=${start}`;

  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,*/*",
        "Accept-Language": "en-US,en;q=0.9"
      },
      cache: "no-store",
      signal: AbortSignal.timeout(12000)
    });
    if (!res.ok) {
      return Response.json({ error: `LinkedIn: HTTP ${res.status}` }, { status: 502 });
    }
    const html = await res.text();

    type RawJob = {
      urn: string; title: string; company: string; location: string;
      date: string; link: string; logo: string;
    };

    const jobs: RawJob[] = [];

    // Each job card is a <div data-entity-urn="urn:li:jobPosting:NNN"> block
    const urnRe = /data-entity-urn="urn:li:jobPosting:(\d+)"/g;
    const titleRe = /base-search-card__title[^>]*>\s*\n\s*(.+?)\s*\n/g;
    const companyRe = /hidden-nested-link[^>]*>\s*\n\s*(.+?)\s*\n/g;
    const locationRe = /job-search-card__location[^>]*>\s*\n\s*(.+?)\s*\n/g;
    const dateRe = /datetime="([^"]+)"/g;
    const linkRe = /base-card__full-link[^>]*href="([^"]+)"/g;
    const logoRe = /data-delayed-url="(https:\/\/media\.licdn\.com[^"]+)"/g;

    const urns: string[] = [];
    const titles: string[] = [];
    const companies: string[] = [];
    const locations: string[] = [];
    const dates: string[] = [];
    const links: string[] = [];
    const logos: string[] = [];

    for (let m = urnRe.exec(html); m; m = urnRe.exec(html)) urns.push(m[1]);
    for (let m = titleRe.exec(html); m; m = titleRe.exec(html)) titles.push(decodeEntities(m[1].trim()));
    for (let m = companyRe.exec(html); m; m = companyRe.exec(html)) companies.push(decodeEntities(m[1].trim()));
    for (let m = locationRe.exec(html); m; m = locationRe.exec(html)) locations.push(m[1].trim());
    for (let m = dateRe.exec(html); m; m = dateRe.exec(html)) dates.push(m[1]);
    for (let m = linkRe.exec(html); m; m = linkRe.exec(html)) links.push(m[1].split("?")[0]);
    for (let m = logoRe.exec(html); m; m = logoRe.exec(html)) logos.push(m[1]);

    for (let i = 0; i < urns.length; i++) {
      if (!titles[i]) continue;
      jobs.push({
        urn: urns[i],
        title: titles[i],
        company: companies[i] || "Unknown",
        location: locations[i] || "Philippines",
        date: dates[i] || "",
        link: links[i] || `https://www.linkedin.com/jobs/view/${urns[i]}`,
        logo: logos[i] || ""
      });
    }

    return Response.json({ jobs, total: jobs.length, hasMore: urns.length >= 10 }, {
      headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=300" }
    });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "LinkedIn proxy failed" },
      { status: 502 }
    );
  }
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => {
      try { return String.fromCharCode(parseInt(h, 16)); } catch { return " "; }
    })
    .replace(/&#(\d+);/g, (_, n) => {
      try { return String.fromCharCode(parseInt(n, 10)); } catch { return " "; }
    });
}
