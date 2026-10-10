"use client";
import { useT, type Lang } from "../lib/i18n";

/** Compact EN / বাংলা language switch. */
export function LangToggle({ className = "" }: { className?: string }) {
  const { lang, setLang } = useT();
  const opt = (l: Lang, label: string) => (
    <button
      type="button"
      onClick={() => setLang(l)}
      aria-pressed={lang === l}
      className={`focus-ring rounded-full px-2 py-1 text-[12px] font-semibold transition-colors ${
        lang === l ? "bg-ink text-white" : "text-muted hover:text-ink"
      }`}
    >
      {label}
    </button>
  );
  return (
    <div className={`bd-only inline-flex items-center rounded-full border border-line bg-surface p-0.5 ${className}`}>
      {opt("en", "EN")}
      {opt("bn", "বাংলা")}
    </div>
  );
}
