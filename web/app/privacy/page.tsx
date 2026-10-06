import type { Metadata } from "next";
import Link from "next/link";
import { LogoMark } from "../../components/Logo";
import { ArrowLeftIcon } from "../../components/icons";

export const metadata: Metadata = {
  title: "Privacy Policy — Sandhan",
  description: "How Sandhan collects, uses, stores, and protects your personal data."
};

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-7 text-[16px] font-bold tracking-[-0.01em] text-ink">{children}</h2>;
}
function P({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-[14px] leading-7 text-ink/80">{children}</p>;
}

export default function PrivacyPage() {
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
        <h1 className="text-[28px] font-extrabold tracking-[-0.02em] text-ink">Privacy Policy</h1>
        <p className="mt-2 text-[13px] text-muted">Last updated: 7 October 2026</p>

        <P>
          Sandhan (“we”, “us”) is an independent job-search aggregator. This policy explains what personal
          data we collect, why, where it is stored, and the choices you have. We aim to collect as little as
          possible and to be plain about it.
        </P>

        <H>What we collect</H>
        <P>
          Only what you give us. If you create an account, we store your <strong>email address</strong>. If you
          fill in a profile, we store the details you enter — your name, location, headline, experience level,
          education, skills, and job preferences — plus any jobs you choose to save. We do not ask for, and you
          should not enter, national ID numbers, financial information, or other sensitive identifiers.
        </P>

        <H>Why we use it</H>
        <P>
          To run the service you asked for: to sign you in, to let you save jobs, and to compute how well each
          listing matches your profile (the match score and the “what fits / gaps” breakdown). We process this
          data on the basis of your <strong>consent</strong>, which you give when you create an account and set
          up a profile, and to provide the service you request. We do not use it for advertising and we do not
          sell it.
        </P>

        <H>Where it is stored</H>
        <P>
          Account and profile data are stored with <strong>Supabase</strong>, whose servers are located in the
          United States, protected by row-level security so that each account can access only its own data.
          Aggregate, non-identifying usage statistics are collected via Vercel Analytics. By using Sandhan you
          consent to your data being processed on these services outside Bangladesh.
        </P>

        <H>Job listings and third parties</H>
        <P>
          The job listings shown on Sandhan are aggregated from public job boards and remain the property of
          their respective owners. We link out to the original posting; we are not the source of that content
          and are not affiliated with those boards or employers.
        </P>

        <H>Your rights</H>
        <P>
          You can view and edit your profile at any time, <strong>export</strong> a copy of your data, or
          <strong> delete</strong> it — all from your{" "}
          <Link href="/profile" className="font-semibold text-brand-ink hover:underline">profile page</Link>.
          Deleting removes your stored profile and saved jobs. Consistent with Bangladesh’s Personal Data
          Protection Act 2026, you may also contact us to access, correct, or erase your data.
        </P>

        <H>Retention</H>
        <P>
          We keep your data for as long as your account is active. When you delete your data it is removed from
          our database; some of it may also live in your own browser’s local storage, which you can clear at any
          time.
        </P>

        <H>Cookies &amp; local storage</H>
        <P>
          We use your browser’s local storage to remember your session and, for visitors without an account, to
          keep saved jobs on your device. We do not use advertising or tracking cookies.
        </P>

        <H>Security</H>
        <P>
          We rely on Supabase’s authentication and row-level security and transmit data over HTTPS. No system is
          perfectly secure, but we take reasonable measures to protect your data.
        </P>

        <H>Changes &amp; contact</H>
        <P>
          We may update this policy; material changes will be reflected by the “last updated” date above. For any
          privacy question or request, contact the developer via the{" "}
          <Link href="/developer" className="font-semibold text-brand-ink hover:underline">developer page</Link>.
        </P>

        <p className="mt-8 border-t border-line pt-4 text-[12px] leading-5 text-faint">
          This policy is provided for transparency and is not legal advice.
        </p>
      </main>
    </div>
  );
}
