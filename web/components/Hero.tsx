"use client";
import { SearchForm } from "./SearchForm";
import { BoltIcon, ExternalIcon, SearchIcon } from "./icons";

const EXAMPLES = ["AI Engineer", "React Developer", "Remote Marketing", "Data Analyst", "Product Designer", "Customer Support"];

export function Hero({
  what, where, setWhat, setWhere, onSubmit, loading, onExample, sourcesCount
}: {
  what: string; where: string;
  setWhat: (v: string) => void; setWhere: (v: string) => void;
  onSubmit: () => void; loading: boolean; onExample: (q: string) => void; sourcesCount: number;
}) {
  const steps = [
    {
      icon: <SearchIcon size={20} strokeWidth={2} />,
      title: "Search once",
      body: `One query fans out to ${sourcesCount} boards in parallel — bdjobs, LinkedIn, We Work Remotely, Greenhouse and more.`
    },
    {
      icon: <BoltIcon size={20} strokeWidth={2} />,
      title: "Fresh first",
      body: "Roles stream in live as each source answers. Anything posted today is flagged."
    },
    {
      icon: <ExternalIcon size={20} strokeWidth={2} />,
      title: "Apply direct",
      body: "Every role links to the employer’s original posting. No middleman, no reposts."
    }
  ];

  return (
    <>
      <section className="bg-surface">
        <div className="mx-auto max-w-[820px] px-4 pb-16 pt-14 text-center sm:px-6 sm:pb-[72px] sm:pt-24">
          <span className="inline-flex items-center gap-2 rounded-full bg-surface-2 px-3.5 py-1.5 text-[13px] font-semibold text-muted">
            <span className="font-bengali text-brand-ink">সন্ধান</span>
            <span className="h-[3px] w-[3px] rounded-full bg-faint/60" aria-hidden />
            <span>Bengali for “the search”</span>
          </span>
          <h1 className="mt-6 text-balance text-[38px] font-extrabold leading-[1.05] tracking-[-0.035em] text-ink sm:text-[58px]">
            Every job board.
            <br />
            One search.
          </h1>
          <p className="mx-auto mt-5 max-w-[52ch] text-pretty text-[16px] leading-relaxed text-muted sm:text-[18px]">
            Sandhan scans {sourcesCount} free job boards at once — from Dhaka to fully remote — and streams fresh
            roles straight into your browser. No account needed to look.
          </p>

          <div className="mx-auto mt-10 max-w-[680px] text-left">
            <SearchForm what={what} where={where} setWhat={setWhat} setWhere={setWhere} onSubmit={onSubmit} loading={loading} large />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <span className="text-[13px] font-medium text-faint">Popular</span>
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

      <section className="border-y border-line bg-bg">
        <div className="mx-auto grid max-w-5xl gap-4 px-4 py-12 sm:grid-cols-3 sm:gap-6 sm:px-6 sm:py-14">
          {steps.map((s) => (
            <div key={s.title} className="rounded-[14px] border border-line bg-surface p-6">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] bg-surface-2 text-brand-ink">
                {s.icon}
              </span>
              <h2 className="mt-4 text-[16px] font-bold tracking-[-0.01em] text-ink">{s.title}</h2>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{s.body}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
