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
