"use client";
import { supabase } from "./supabase";

// Anonymous per-browser id (not personal) so anon activity can be grouped.
function sid(): string {
  try {
    let s = localStorage.getItem("sandhan-sid");
    if (!s) { s = (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)); localStorage.setItem("sandhan-sid", s); }
    return s;
  } catch { return "anon"; }
}

/** Record a product-analytics event (best-effort, never throws, never blocks). */
export async function track(type: string, meta?: Record<string, unknown>): Promise<void> {
  if (typeof window === "undefined") return;
  // Keep the numbers honest: no local development traffic, and nothing from the
  // admin panel itself (the admin watching the dashboard isn't a visitor).
  const host = location.hostname;
  if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost")) return;
  if (host.startsWith("admin.") || location.pathname.startsWith("/admin")) return;
  try {
    let token = "";
    if (supabase) {
      const { data } = await supabase.auth.getSession();
      token = data.session?.access_token ?? "";
    }
    await fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ type, meta: meta ?? {}, path: location.pathname, sid: sid() }),
      keepalive: true
    });
  } catch { /* ignore */ }
}
