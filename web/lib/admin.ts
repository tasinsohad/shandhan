import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Admin access is gated to an email allowlist (ADMIN_EMAILS, comma-separated).
// Falls back to the project owner so it works before the env var is set.
export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || "tasinsohad@outlook.com")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email?: string | null): boolean {
  return !!email && adminEmails().includes(email.toLowerCase());
}

/** Next.js caches GET fetches made while handling a request, and Supabase reads
 *  are GETs, so without this a route can keep answering with rows it read
 *  earlier (a subscription that was just granted would still look missing). */
export const noStoreFetch: typeof fetch = (input, init) => fetch(input, { ...init, cache: "no-store" });

/** Service-role client for admin reads/writes (bypasses RLS). Server-only. */
export function adminDb(): SupabaseClient<any> {
  return createClient<any>(
    process.env.NEXT_PUBLIC_SUPABASE_URL as string,
    process.env.SUPABASE_SERVICE_ROLE_KEY as string,
    { auth: { persistSession: false }, global: { fetch: noStoreFetch } }
  );
}

type AdminAuth = { ok: true; email: string } | { ok: false; status: number; error: string };

/** Verify the caller is a signed-in admin by validating their Supabase access
 *  token (sent as `Authorization: Bearer <access_token>`) and checking the
 *  allowlist. Use at the top of every /api/admin route. */
export async function verifyAdmin(req: Request): Promise<AdminAuth> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) return { ok: false, status: 500, error: "Server not configured" };

  const header = req.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return { ok: false, status: 401, error: "Not signed in" };

  const sb = createClient(url, anon, { auth: { persistSession: false }, global: { fetch: noStoreFetch } });
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return { ok: false, status: 401, error: "Invalid session" };
  if (!isAdminEmail(data.user.email)) return { ok: false, status: 403, error: "Not an admin" };
  return { ok: true, email: data.user.email as string };
}
