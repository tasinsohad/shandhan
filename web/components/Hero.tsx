"use client";
import { SearchForm } from "./SearchForm";
import { BriefcaseIcon } from "./icons";

const EXAMPLES = ["AI Engineer", "React Developer", "Remote Marketing", "Data Analyst", "Product Designer", "Customer Support"];

function Shapes() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* big rotated rounded square, top-right */}
      <div
        className="hero-shape anim-floaty right-[-40px] top-[-30px] h-40 w-40 rounded-3xl border border-white/20 bg-white/5 sm:right-10 sm:top-6"
        style={{ ["--rot" as string]: "18deg" }}
      />
      {/* solid deep-blue tilted square */}
      <div
        className="hero-shape anim-floaty-slow right-24 bottom-[-20px] h-24 w-24 rounded-2xl bg-white/10"
        style={{ ["--rot" as string]: "-12deg", animationDelay: "0.8s" }}
      />
      {/* spinning ring */}
      <div className="hero-shape anim-spin-slow left-[8%] top-10 h-28 w-28 rounded-full border-2 border-dashed border-white/15" />
      {/* small floaty dot-square (desktop only — avoids overlapping chips on mobile) */}
      <div
        className="hero-shape anim-floaty hidden sm:block left-[18%] bottom-6 h-10 w-10 rounded-xl bg-amber-300/70"
        style={{ ["--rot" as string]: "8deg", animationDelay: "1.4s" }}
      />
      {/* triangle */}
      <div
        className="hero-shape anim-floaty-slow left-1/2 top-4 h-0 w-0"
        style={{
          borderLeft: "22px solid transparent",
          borderRight: "22px solid transparent",
          borderBottom: "38px solid rgba(255,255,255,0.10)",
          animationDelay: "0.4s"
        }}
      />
      {/* soft glow blob */}
      <div className="hero-shape anim-floaty-slow right-[30%] top-[40%] h-48 w-48 rounded-full bg-white/10 blur-2xl" />
    </div>
  );
}

export function Hero({
  what, where, setWhat, setWhere, onSubmit, loading, onExample, sourcesCount
}: {
  what: string; where: string;
  setWhat: (v: string) => void; setWhere: (v: string) => void;
  onSubmit: () => void; loading: boolean; onExample: (q: string) => void; sourcesCount: number;
}) {
  return (
    <section className="hero-grad relative overflow-hidden rounded-3xl px-5 py-10 shadow-pop sm:px-10 sm:py-14">
      <Shapes />
      <div className="relative mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[12px] font-medium text-white/90 backdrop-blur">
          <span className="font-bengali">সন্ধান</span>
          <span className="text-white/50">·</span>
          <span>Bengali for “the search”</span>
        </span>
        <h1 className="mt-4 text-balance text-[30px] font-extrabold leading-[1.1] tracking-[-0.02em] text-white sm:text-[44px]">
          Find your dream job
        </h1>
        <p className="mx-auto mt-3 max-w-[52ch] text-pretty text-[14.5px] leading-6 text-white/85 sm:text-[16px]">
          Sandhan scans {sourcesCount} free job boards at once — from Bangladesh to fully remote —
          and streams fresh roles straight into your browser.
        </p>

        <div className="mx-auto mt-7 max-w-2xl text-left">
          <SearchForm what={what} where={where} setWhat={setWhat} setWhere={setWhere} onSubmit={onSubmit} loading={loading} />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <span className="flex items-center gap-1.5 text-[12.5px] text-white/70">
            <BriefcaseIcon size={14} /> Popular
          </span>
          {EXAMPLES.map((q) => (
            <button
              key={q}
              onClick={() => onExample(q)}
              className="focus-ring rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[12.5px] font-medium text-white/90 backdrop-blur transition-colors hover:bg-white/20"
            >
              {q}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
