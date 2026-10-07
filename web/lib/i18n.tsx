"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type Lang = "en" | "bn";

// UI-chrome translations (English + Bengali). Job/circular content comes from the
// sources and isn't translated. Add keys here as more surfaces are localized.
const DICT: Record<string, { en: string; bn: string }> = {
  "nav.find": { en: "Find jobs", bn: "চাকরি খুঁজুন" },
  "nav.circulars": { en: "Circulars", bn: "বিজ্ঞপ্তি" },
  "nav.saved": { en: "Saved", bn: "সংরক্ষিত" },
  "nav.about": { en: "About", bn: "পরিচিতি" },
  "nav.profile": { en: "Profile", bn: "প্রোফাইল" },
  "nav.signin": { en: "Sign in", bn: "সাইন ইন" },
  "nav.signout": { en: "Sign out", bn: "সাইন আউট" },
  "nav.createAccount": { en: "Create account", bn: "অ্যাকাউন্ট খুলুন" },

  "hero.eyebrow": { en: "Bengali for “the search”", bn: "সব চাকরি, এক অনুসন্ধানে" },
  "hero.title1": { en: "Every job board.", bn: "প্রতিটি জব বোর্ড।" },
  "hero.title2": { en: "One search.", bn: "এক অনুসন্ধানে।" },
  "hero.subtitle": {
    en: "Sandhan scans {count} free job boards at once — from Dhaka to fully remote — and streams fresh roles straight into your browser. No account needed to look.",
    bn: "সন্ধান একসাথে {count}টি ফ্রি জব বোর্ড খোঁজে — ঢাকা থেকে সম্পূর্ণ রিমোট পর্যন্ত — আর নতুন চাকরি সরাসরি আপনার ব্রাউজারে দেখায়। দেখতে কোনো অ্যাকাউন্ট লাগে না।"
  },
  "hero.popular": { en: "Popular", bn: "জনপ্রিয়" },

  "search.what": { en: "Job title, skill, or company", bn: "পদের নাম, দক্ষতা বা কোম্পানি" },
  "search.where": { en: "Dhaka, remote, anywhere", bn: "ঢাকা, রিমোট, যেকোনো জায়গা" },
  "search.button": { en: "Search", bn: "খুঁজুন" },
  "search.searching": { en: "Searching", bn: "খোঁজা হচ্ছে" },

  "toolbar.results": { en: "results", bn: "ফলাফল" },
  "toolbar.saved": { en: "saved", bn: "সংরক্ষিত" },
  "toolbar.sort": { en: "Sort", bn: "সাজান" },
  "toolbar.filters": { en: "Filters", bn: "ফিল্টার" },
  "sort.match": { en: "Best match", bn: "সেরা মিল" },
  "sort.relevance": { en: "Relevance", bn: "প্রাসঙ্গিকতা" },
  "sort.newest": { en: "Newest first", bn: "নতুন আগে" }
};

type LangValue = { lang: Lang; setLang: (l: Lang) => void; t: (key: string, vars?: Record<string, string | number>) => string };

const LangCtx = createContext<LangValue>({ lang: "en", setLang: () => {}, t: (k) => k });

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    try {
      const s = localStorage.getItem("sandhan-lang");
      if (s === "bn" || s === "en") setLangState(s);
    } catch {}
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try { localStorage.setItem("sandhan-lang", l); } catch {}
    try { document.documentElement.lang = l; } catch {}
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      const entry = DICT[key];
      let str = entry ? entry[lang] ?? entry.en : key;
      if (vars) str = str.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
      return str;
    },
    [lang]
  );

  return <LangCtx.Provider value={{ lang, setLang, t }}>{children}</LangCtx.Provider>;
}

export const useT = () => useContext(LangCtx);
