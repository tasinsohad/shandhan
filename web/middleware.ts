import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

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
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.svg|favicon.ico|og.png|sitemap.xml|robots.txt|manifest.webmanifest|sw.js|offline.html|icons/|.well-known/).*)"]
};
