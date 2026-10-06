import type { Metadata } from "next";
import Link from "next/link";
import { LogoMark } from "../../components/Logo";
import { SOURCE_NAMES } from "../../lib/sources";
import { ArrowLeftIcon } from "../../components/icons";

export const metadata: Metadata = {
  title: "About — Sandhan",
  description: "What Sandhan is and how it works: one search across many free public job boards."
};

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-7 text-[16px] font-bold tracking-[-0.01em] text-ink">{children}</h2>;
}
function P({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-[14px] leading-7 text-ink/80">{children}</p>;
}

export default function AboutPage() {
  const count = SOURCE_NAMES.length;
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-4 sm:px-6">
          <Link href="/" className="focus-ring flex items-center gap-2.5 rounded-lg">
            <LogoMark size={28} />
            <span className="text-[17px] font-bold tracking-[-0.02em] text-ink">Sandhan</span>
          </Link>
          <Link href="/" className="focus-ring ml-auto inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[13px] font-semibold text-ink transition-colors hover:bg-surface-2">
            <ArrowLeftIcon size={15} /> Back
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <h1 className="text-[28px] font-extrabold tracking-[-0.02em] text-ink">
          About Sandhan <span className="font-bengali ml-1 text-[18px] font-semibold text-muted">সন্ধান</span>
        </h1>
        <p className="mt-2 text-[15px] leading-7 text-muted">
          <strong className="text-ink">Sandhan</strong> — Bengali for “the search” — is a free tool that searches
          every job board at once, so you don’t have to open a dozen tabs.
        </p>

        <H>What it does</H>
        <P>
          Instead of checking each job site one by one, Sandhan runs your search across {count} free public job
          boards at the same time — from Bangladesh (bdjobs, Skill Jobs, job.com.bd and more) to fully remote
          boards worldwide — and streams the results into a single, de-duplicated list. Every role links straight
          to the original posting so you can apply at the source.
        </P>

        <H>How it works</H>
        <P>
          When you search, Sandhan queries all its sources live in your browser, removes duplicates of the same
          role cross-posted to several boards, and labels each listing as <strong>Remote</strong>,{" "}
          <strong>Hybrid</strong>, or <strong>Onsite</strong> so you can filter by how you want to work. There’s
          no crawler running in the background and nothing is pre-loaded — results are fetched only when you ask.
        </P>

        <H>Match scoring</H>
        <P>
          Set up a short profile — your skills, target role, experience, location, and preferences — and Sandhan
          scores how well each job fits you, showing a match percentage and a clear “what fits / what’s missing”
          breakdown on every result. Browsing and searching are free and need no account; you only sign up to
          save jobs and keep your profile synced.
        </P>

        <H>Built for Bangladesh, and beyond</H>
        <P>
          Sandhan started with strong Bangladesh coverage and grew outward to global remote and company boards, so
          whether you’re job-hunting in Dhaka or looking for a remote role anywhere, one search covers it.
        </P>

        <H>Privacy &amp; independence</H>
        <P>
          You can look without an account, and we collect only what you choose to enter — you can export or delete
          your data anytime. Job listings are aggregated from public job boards and remain the property of their
          owners; Sandhan is an <strong>independent aggregator</strong>, not affiliated with or endorsed by any
          company or job board it lists. Always verify details on the employer’s page before applying. See our{" "}
          <Link href="/privacy" className="font-semibold text-brand-ink hover:underline">Privacy Policy</Link> and{" "}
          <Link href="/terms" className="font-semibold text-brand-ink hover:underline">Terms of Use</Link>.
        </P>

        <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-5">
          <Link
            href="/"
            className="focus-ring inline-flex items-center justify-center rounded-[10px] bg-brand px-5 py-2.5 text-[14px] font-bold text-brand-contrast transition-colors hover:bg-brand-hover"
          >
            Start searching
          </Link>
          <Link href="/developer" className="focus-ring rounded-lg px-3 py-2 text-[13.5px] font-semibold text-ink transition-colors hover:bg-surface-2">
            Built by Tasin Sohad →
          </Link>
        </div>
      </main>
    </div>
  );
}
