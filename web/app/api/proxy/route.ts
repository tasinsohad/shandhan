// Host-allowlisted read proxy for public job feeds that don't send CORS headers
// (Himalayas JSON, We Work Remotely RSS). Strictly limited to known hosts so it
// can never be used as an open relay. No keys, GET-only, cached 10 minutes.
const ALLOWED_HOSTS = new Set([
  "himalayas.app",
  "weworkremotely.com",
  "www.weworkremotely.com",
  "skill.jobs",
  "shomvob.com",
  // Bangladesh portals read as HTML/JSON (no CORS)
  "bdjobscareers.com",
  "www.bdjobscareers.com",
  "bd-career.com",
  "www.bd-career.com",
  "job.com.bd",
  "www.job.com.bd",
  "chakrie.com",
  "www.chakrie.com",
  "myjobs.com.bd",
  "www.myjobs.com.bd",
  // Philippines
  "www.kalibrr.com",
  "ph.jobstreet.com",
  "philjobnet.gov.ph"
]);

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const target = searchParams.get("url") ?? "";

  let url: URL;
  try {
    url = new URL(target);
  } catch {
    return Response.json({ error: "Invalid url" }, { status: 400 });
  }
  if (url.protocol !== "https:" || !ALLOWED_HOSTS.has(url.hostname)) {
    return Response.json({ error: "Host not allowed" }, { status: 400 });
  }

  try {
    const res = await fetch(url.toString(), {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
        Accept: "text/html, application/json, application/rss+xml, text/xml, */*",
        "Accept-Language": "en-US,en;q=0.9"
      },
      cache: "no-store",
      signal: AbortSignal.timeout(9000)
    });
    if (!res.ok) {
      return Response.json({ error: `upstream HTTP ${res.status}` }, { status: 502 });
    }
    const body = await res.text();
    const ct = res.headers.get("content-type") ?? "text/plain; charset=utf-8";
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": ct,
        "Cache-Control": "public, s-maxage=600, stale-while-revalidate=300"
      }
    });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "proxy failed" },
      { status: 502 }
    );
  }
}
