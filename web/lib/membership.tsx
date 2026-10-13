"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useAuth } from "./auth";
import { useT } from "./i18n";
import { supabase } from "./supabase";
import { readRegionCookie, type Region } from "./region";

// Which version of Sandhan this visitor gets (free Bangladesh / paid
// Philippines) and, in the paid version, what their plan allows.
type Membership = {
  region: Region;
  ready: boolean;              // false until the version is known for sure
  isPH: boolean;
  subscribed: boolean;
  /** Paid version without a subscription: results are capped and extras are locked. */
  locked: boolean;
  expiresAt: string | null;
  searchesLeft: number | null; // null = unlimited
  pendingRequest: boolean;
  refresh: () => Promise<void>;
  setSearchesLeft: (n: number | null) => void;
};

const Ctx = createContext<Membership>({
  region: "bd", ready: false, isPH: false, subscribed: false, locked: false, expiresAt: null,
  searchesLeft: null, pendingRequest: false, refresh: async () => {}, setSearchesLeft: () => {}
});

const REF_KEY = "sandhan-ref";

export async function authHeader(): Promise<Record<string, string>> {
  if (!supabase) return {};
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function MembershipProvider({ children }: { children: React.ReactNode }) {
  const { user, ready: authReady } = useAuth();
  const [region, setRegion] = useState<Region>("bd");
  const [ready, setReady] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [searchesLeft, setSearchesLeft] = useState<number | null>(null);
  const [pendingRequest, setPendingRequest] = useState(false);

  const refresh = useCallback(async () => {
    const fallback = readRegionCookie();
    if (!user) {
      setRegion(fallback); setSubscribed(false); setExpiresAt(null); setSearchesLeft(null); setPendingRequest(false); setReady(true);
      return;
    }
    try {
      const res = await fetch("/api/me", { headers: await authHeader(), cache: "no-store" });
      const j = await res.json();
      if (!res.ok) throw new Error();
      setRegion(j.region === "ph" ? "ph" : "bd");
      setSubscribed(!!j.subscribed); setExpiresAt(j.expiresAt ?? null);
      setSearchesLeft(typeof j.searchesLeft === "number" ? j.searchesLeft : null);
      setPendingRequest(!!j.pendingRequest);
    } catch {
      setRegion(fallback);
    }
    setReady(true);
  }, [user]);

  useEffect(() => { if (authReady) void refresh(); }, [authReady, refresh]);

  // A visitor who arrives through a friend's link (?ref=CODE) carries the code
  // until they have an account; then it is handed to the server once.
  useEffect(() => {
    try {
      const code = new URLSearchParams(window.location.search).get("ref")?.trim().toUpperCase();
      if (code && /^[A-Z0-9]{6,12}$/.test(code)) localStorage.setItem(REF_KEY, code);
    } catch { /* storage unavailable */ }
  }, []);
  useEffect(() => {
    if (!ready || !user || region !== "ph") return;
    let code: string | null = null;
    try { code = localStorage.getItem(REF_KEY); } catch { /* storage unavailable */ }
    if (!code) return;
    void (async () => {
      try {
        const res = await fetch("/api/referral", { method: "POST", headers: { "Content-Type": "application/json", ...(await authHeader()) }, body: JSON.stringify({ code }) });
        const j = await res.json();
        if (j?.final) localStorage.removeItem(REF_KEY);
      } catch { /* try again on the next visit */ }
    })();
  }, [ready, user, region]);

  // Keep the page-level marker in step with the account (it starts from the
  // location cookie, but a saved account version wins).
  useEffect(() => { if (ready) document.documentElement.dataset.region = region; }, [region, ready]);

  const isPH = region === "ph";
  // The paid version is English-only (the language switch is hidden there).
  const { lang, setLang } = useT();
  useEffect(() => { if (ready && isPH && lang !== "en") setLang("en"); }, [ready, isPH, lang, setLang]);
  // ...and so is the tab title: drop the Bengali name from it, on every page.
  useEffect(() => {
    if (!ready || !isPH) return;
    const strip = () => {
      const clean = document.title.replace(/\s*\([ঀ-৿\s]+\)/g, "");
      if (clean !== document.title) document.title = clean;
    };
    strip();
    const watch = new MutationObserver(strip);
    watch.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => watch.disconnect();
  }, [ready, isPH]);
  return (
    <Ctx.Provider value={{ region, ready, isPH, subscribed, locked: isPH && !subscribed, expiresAt, searchesLeft, pendingRequest, refresh, setSearchesLeft }}>
      {children}
    </Ctx.Provider>
  );
}

export const useMembership = () => useContext(Ctx);
