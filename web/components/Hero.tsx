"use client";
import { SearchForm } from "./SearchForm";
import { useT } from "../lib/i18n";

const EXAMPLES = ["AI Engineer", "React Developer", "Remote Marketing", "Data Analyst", "Product Designer", "Customer Support"];

export function Hero({
  what, where, setWhat, setWhere, onSubmit, loading, onExample, sourcesCount, ph = false
}: {
  what: string; where: string;
  setWhat: (v: string) => void; setWhere: (v: string) => void;
  onSubmit: () => void; loading: boolean; onExample: (q: string) => void; sourcesCount: number; ph?: boolean;
}) {
  const { t } = useT();
  return (
    <section className="bg-surface">
      <div className="mx-auto max-w-[820px] px-4 pb-16 pt-14 text-center sm:px-6 sm:pb-[72px] sm:pt-24">
        <span className="animate-rise inline-flex items-center gap-2 rounded-full bg-surface-2 px-3.5 py-1.5 text-[13px] font-semibold text-muted">
          <span className="font-bengali bd-only text-brand-ink">সন্ধান</span>
          <span className="bd-only h-[3px] w-[3px] rounded-full bg-faint/60" aria-hidden />
          <span>{ph ? "Philippines, remote & international jobs" : t("hero.eyebrow")}</span>
        </span>
        <h1 className="mt-6 text-balance text-[38px] font-extrabold leading-[1.05] tracking-[-0.035em] text-ink sm:text-[58px]">
          <span className="animate-rise block" style={{ animationDelay: "90ms" }}>{t("hero.title1")}</span>
          <span className="animate-rise block" style={{ animationDelay: "210ms" }}>{t("hero.title2")}</span>
        </h1>
        <p className="animate-rise mx-auto mt-5 max-w-[52ch] text-pretty text-[16px] leading-relaxed text-muted sm:text-[18px]" style={{ animationDelay: "340ms" }}>
          {ph
            ? `Sandhan searches ${sourcesCount} job boards at once — Philippine employers plus international and remote roles — and puts the newest in one list. Create a free account for 3 searches a day, or subscribe for everything.`
            : t("hero.subtitle", { count: sourcesCount })}
        </p>

        <div className="animate-rise mx-auto mt-10 max-w-[680px] text-left" style={{ animationDelay: "440ms" }}>
          <SearchForm what={what} where={where} setWhat={setWhat} setWhere={setWhere} onSubmit={onSubmit} loading={loading} large />
        </div>

        <div className="animate-rise mt-6 flex flex-wrap items-center justify-center gap-2" style={{ animationDelay: "540ms" }}>
          <span className="text-[13px] font-medium text-faint">{t("hero.popular")}</span>
          {EXAMPLES.map((q) => (
            <button
              key={q}
              onClick={() => onExample(q)}
              className="focus-ring rounded-full border border-line px-3.5 py-1.5 text-[13.5px] font-medium text-ink/80 transition-colors hover:border-ink/20 hover:bg-surface-2 hover:text-ink"
            >
              {q}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
