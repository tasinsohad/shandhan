import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Host-based routing for the admin subdomain.
// - admin.sandhan.xyz/* is served from the /admin app.
// - TEMPORARY: /admin is also reachable on the main domain (e.g.
//   www.sandhan.xyz/admin) until the admin.sandhan.xyz DNS is live. It stays
//   server-side admin-gated (verifyAdmin on every /api/admin route), so the page
//   only ever shows a login form to non-admins. Re-add the main-domain redirect
//   once the subdomain resolves.
export function middleware(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].toLowerCase();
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

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.svg|robots.txt|manifest.webmanifest|sw.js|offline.html|icons/|.well-known/).*)"]
};
