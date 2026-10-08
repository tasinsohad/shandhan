// Bring-your-own AI provider. Admin configures an OpenAI-compatible endpoint
// (base URL + API key + model) in the admin panel; the app calls it for AI
// features (CV assist, etc.). OpenAI, OpenRouter, NVIDIA NIM and Google (via its
// OpenAI-compatible endpoint) all speak the same /models + /chat/completions API.
import type { SupabaseClient } from "@supabase/supabase-js";

export type AIPreset = { key: string; label: string; base_url: string; hint?: string };

/** Known providers — base URLs for their OpenAI-compatible API. "Custom" lets an
 *  admin paste any other compatible base URL. */
export const AI_PRESETS: AIPreset[] = [
  { key: "openai", label: "OpenAI", base_url: "https://api.openai.com/v1" },
  { key: "google", label: "Google (Gemini)", base_url: "https://generativelanguage.googleapis.com/v1beta/openai", hint: "Uses Gemini's OpenAI-compatible endpoint" },
  { key: "openrouter", label: "OpenRouter", base_url: "https://openrouter.ai/api/v1" },
  { key: "nvidia", label: "NVIDIA NIM", base_url: "https://integrate.api.nvidia.com/v1" },
  { key: "custom", label: "Custom (OpenAI-compatible)", base_url: "" }
];

export type Provider = { id: string; label: string; base_url: string; api_key: string; model: string; is_active: boolean };

function normalizeBase(base: string): string {
  return (base || "").trim().replace(/\/+$/, "");
}

/** List the model ids available for a given base URL + key (GET {base}/models). */
export async function listModels(base_url: string, api_key: string): Promise<string[]> {
  const base = normalizeBase(base_url);
  if (!base) throw new Error("Base URL is required");
  const res = await fetch(`${base}/models`, {
    headers: { Authorization: `Bearer ${api_key}` },
    cache: "no-store"
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Provider returned HTTP ${res.status}${body ? `: ${body.slice(0, 200)}` : ""}`);
  }
  const data = await res.json();
  const arr: Array<{ id?: string }> = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
  const ids = arr.map((m) => (typeof m?.id === "string" ? m.id : "")).filter(Boolean);
  return Array.from(new Set(ids)).sort();
}

/** The currently-active provider, or null if none configured. Service-role client. */
export async function getActiveProvider(db: SupabaseClient<any>): Promise<Provider | null> {
  const { data } = await db
    .from("ai_providers")
    .select("id, label, base_url, api_key, model, is_active")
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  return (data as Provider) ?? null;
}

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

/** One chat completion via the active provider. Throws if none is configured. */
export async function chatComplete(
  db: SupabaseClient<any>,
  messages: ChatMessage[],
  opts: { maxTokens?: number; temperature?: number } = {}
): Promise<string> {
  const p = await getActiveProvider(db);
  if (!p) throw new Error("No AI provider is configured");
  if (!p.model) throw new Error("The active AI provider has no model selected");
  const base = normalizeBase(p.base_url);

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${p.api_key}`
  };
  // OpenRouter prefers these attribution headers (optional elsewhere).
  if (base.includes("openrouter.ai")) {
    headers["HTTP-Referer"] = "https://sandhan.xyz";
    headers["X-Title"] = "Sandhan";
  }

  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers,
    cache: "no-store",
    body: JSON.stringify({
      model: p.model,
      messages,
      temperature: opts.temperature ?? 0.5,
      max_tokens: opts.maxTokens ?? 800
    })
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`AI request failed (HTTP ${res.status})${body ? `: ${body.slice(0, 200)}` : ""}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) throw new Error("AI returned an empty response");
  return text.trim();
}

/** Show only the last 4 chars of a key in admin listings. */
export function maskKey(key: string): string {
  if (!key) return "";
  return key.length <= 4 ? "••••" : `••••${key.slice(-4)}`;
}
