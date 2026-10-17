// Server-side proxy for PhilJobNet, the Philippine government job portal.
// PhilJobNet uses ASP.NET WebForms with __VIEWSTATE / __doPostBack pagination
// which can't be done client-side. This route fetches page 1, then uses POST
// with the ViewState to paginate, returning all results as JSON.
// 4,200+ vacancies are on the portal; 10 per page.

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const query = (searchParams.get("q") ?? "").slice(0, 120).trim();
  const maxPages = Math.min(Math.max(parseInt(searchParams.get("pages") ?? "1", 10) || 1, 1), 50);

  const base = query
    ? `https://philjobnet.gov.ph/job-vacancies/0/${encodeURIComponent(query)}/0`
    : "https://philjobnet.gov.ph/job-vacancies/";

  type RawJob = {
    slug: string; title: string; company: string; location: string;
    salary: string; info: string[]; logo: string;
  };

  const strip = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/&[^;]+;/g, " ").replace(/\s+/g, " ").trim();

  const parseJobs = (html: string): RawJob[] => {
    const out: RawJob[] = [];
    // Each vacancy is an <a href="/job-vacancies/job/..."> block
    const linkRe = /<a[^>]*href="(\/job-vacancies\/job\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    for (let m = linkRe.exec(html); m; m = linkRe.exec(html)) {
      const href = m[1];
      const block = m[2];
      const slug = href.replace("/job-vacancies/job/", "");

      const text = (re: RegExp): string => {
        const match = re.exec(block);
        return match ? strip(match[1]) : "";
      };

      const title = text(/class="jobtitle"[^>]*>([\s\S]*?)<\//i);
      if (!title) continue;
      const company = text(/class="companytitle"[^>]*>([\s\S]*?)<\//i) || "Unknown";
      const salary = text(/class="salary"[^>]*>([\s\S]*?)<\//i);

      // Location is in the col with bi-geo-alt icon
      const locMatch = /bi-geo-alt[\s\S]*?<\/i>([\s\S]*?)<\/div>/i.exec(block);
      const location = locMatch ? strip(locMatch[1]) : "Philippines";

      // Extra info columns (education, job type, date)
      const info: string[] = [];
      const infoBlock = /class="titlewrapper jobinfo[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>\s*<\/div>/i.exec(block);
      if (infoBlock) {
        const colRe = /col-(?:lg-\d+\s+)?col-sm-12[^>]*>([\s\S]*?)<\/div>/gi;
        for (let c = colRe.exec(infoBlock[1]); c; c = colRe.exec(infoBlock[1])) {
          const v = strip(c[1]);
          if (v && v !== location) info.push(v);
        }
      }

      // Posted date
      const dateMatch = /Posted on\s+(\d{1,2}\/\d{1,2}\/\d{4})/i.exec(block);
      if (dateMatch) info.push(`Posted ${dateMatch[1]}`);

      const imgMatch = /src="(https:\/\/[^"]+)"/i.exec(block);
      const logo = imgMatch ? imgMatch[1].split("?")[0] : "";

      out.push({ slug, title, company, location, salary, info, logo });
    }
    return out;
  };

  const extractViewState = (html: string) => {
    const vs = /id="__VIEWSTATE"[^>]*value="([^"]*)"/i.exec(html);
    const vsg = /id="__VIEWSTATEGENERATOR"[^>]*value="([^"]*)"/i.exec(html);
    const ev = /id="__EVENTVALIDATION"[^>]*value="([^"]*)"/i.exec(html);
    return vs && ev ? { vs: vs[1], vsg: vsg?.[1] ?? "", ev: ev[1] } : null;
  };

  try {
    // Fetch page 1
    const res1 = await fetch(base, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,*/*"
      },
      cache: "no-store",
      signal: AbortSignal.timeout(12000)
    });
    if (!res1.ok) {
      return Response.json({ error: `PhilJobNet: HTTP ${res1.status}` }, { status: 502 });
    }
    let html = await res1.text();
    const allJobs = parseJobs(html);
    const seenSlugs = new Set(allJobs.map((j) => j.slug));

    // Paginate using ASP.NET PostBack
    for (let page = 2; page <= maxPages && !AbortSignal.timeout(0).aborted; page++) {
      const state = extractViewState(html);
      if (!state) break;

      const body = new URLSearchParams({
        __EVENTTARGET: "ctl00$BodyContentPlaceHolder$GridView1",
        __EVENTARGUMENT: `Page$${page}`,
        __VIEWSTATE: state.vs,
        __VIEWSTATEGENERATOR: state.vsg,
        __EVENTVALIDATION: state.ev
      });

      const res = await fetch("https://philjobnet.gov.ph/job-vacancies/", {
        method: "POST",
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "text/html,application/xhtml+xml,*/*"
        },
        body: body.toString(),
        cache: "no-store",
        signal: AbortSignal.timeout(10000)
      });
      if (!res.ok) break;
      html = await res.text();
      const pageJobs = parseJobs(html);
      if (pageJobs.length === 0) break;

      let added = 0;
      for (const j of pageJobs) {
        if (!seenSlugs.has(j.slug)) {
          seenSlugs.add(j.slug);
          allJobs.push(j);
          added++;
        }
      }
      if (added === 0) break; // no new jobs = we're cycling
    }

    return Response.json({ jobs: allJobs, total: allJobs.length }, {
      headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=300" }
    });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "PhilJobNet proxy failed" },
      { status: 502 }
    );
  }
}
