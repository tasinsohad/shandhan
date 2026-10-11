// Thin proxy for the public bdjobs search API.
// The bdjobs API sends no CORS headers, so browsers block direct calls.
// This route just forwards the request server-side (no key needed) and
// caches for 10 minutes — trivial usage on the Vercel free plan.
// `isPro=0` is what makes the API return the regular listings; without it only
// the handful of featured ("premium") jobs come back.
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const keyword = (searchParams.get("Keyword") ?? "").slice(0, 80);
  const pg = Math.min(Math.max(parseInt(searchParams.get("pg") ?? "1", 10) || 1, 1), 200);
  const upstream = `https://api.bdjobs.com/Jobs/api/JobSearch/GetJobSearch?Keyword=${encodeURIComponent(keyword)}&pg=${pg}&rpp=100&isPro=0`;

  try {
    const res = await fetch(upstream, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
        Accept: "application/json, text/plain, */*",
        "Accept-Language": "en-US,en;q=0.9",
        Referer: "https://bdjobs.com/h/jobs/",
        Origin: "https://bdjobs.com"
      },
      cache: "no-store",
      signal: AbortSignal.timeout(9000)
    });
    if (!res.ok) {
      return Response.json({ error: `bdjobs upstream: HTTP ${res.status}` }, { status: 502 });
    }
    const data = await res.json();
    return Response.json(data, {
      headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=300" }
    });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "bdjobs proxy failed" },
      { status: 502 }
    );
  }
}
