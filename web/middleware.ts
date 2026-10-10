import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { REGION_COOKIE, regionFromCountry } from "./lib/region";

/** Tell the browser which version this visitor gets. In production that comes
 *  from the visitor's country; on a local dev host `?region=ph` (or `bd`)
 *  switches it for testing and the choice sticks. */
function withRegion(req: NextRequest, res: NextResponse, isLocal: boolean): NextResponse {
  const current = req.cookies.get(REGION_COOKIE)?.value;
  let region: string | undefined;
  if (isLocal) {
    const q = req.nextUrl.searchParams.get("region");
    region = q === "ph" || q === "bd" ? q : current ? undefined : "bd";
  } else {
    region = regionFromCountry(req.headers.get("x-vercel-ip-country"));
  }
  if (region && region !== current) res.cookies.set(REGION_COOKIE, region, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 30 });
  return res;
}

// Host-based routing for the admin subdomain.
// - admin.sandhan.xyz/* is served from the /admin app.
// - On every other host, /admin is hidden (redirects home), except in local dev
//   where it's reachable directly for testing. The /api/admin routes are
//   admin-gated server-side regardless of host.
export function middleware(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].toLowerCase();
  const isLocal = host === "localhost" || host.endsWith(".localhost") || host === "127.0.0.1";
  const isAdminHost = host.startsWith("admin.");
  const { pathname } = req.nextUrl;

  if (isAdminHost) {
    if (!pathname.startsWith("/admin") && !pathname.startsWith("/api") && !pathname.startsWith("/_next")) {
      const url = req.nextUrl.clone();
      url.pathname = `/admin${pathname === "/" ? "" : pathname}`;
      return NextResponse.rewrite(url);
    }
    return NextResponse.next();
  }

  if (!isLocal && pathname.startsWith("/admin")) {
    return NextResponse.redirect(new URL("/", req.url));
  }
  return withRegion(req, NextResponse.next(), isLocal);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.svg|favicon.ico|og.png|sitemap.xml|robots.txt|manifest.webmanifest|sw.js|offline.html|icons/|.well-known/).*)"]
};
