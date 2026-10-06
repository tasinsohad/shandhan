import type { Metadata } from "next";
import Link from "next/link";
import { LogoMark } from "../../components/Logo";
import { ArrowLeftIcon } from "../../components/icons";

export const metadata: Metadata = {
  title: "Terms of Use — Sandhan",
  description: "The terms that govern your use of Sandhan."
};

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-7 text-[16px] font-bold tracking-[-0.01em] text-ink">{children}</h2>;
}
function P({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-[14px] leading-7 text-ink/80">{children}</p>;
}

export default function TermsPage() {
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
        <h1 className="text-[28px] font-extrabold tracking-[-0.02em] text-ink">Terms of Use</h1>
        <p className="mt-2 text-[13px] text-muted">Last updated: 7 October 2026</p>

        <P>
          By using Sandhan you agree to these terms. If you do not agree, please do not use the service.
        </P>

        <H>What Sandhan is</H>
        <P>
          Sandhan is a free, independent tool that searches public job boards and shows the results in one place.
          It is <strong>not</strong> a job board itself and is <strong>not</strong> affiliated with, endorsed by,
          or sponsored by any company or job board it lists. Every listing links to the original posting — always
          verify details on the employer’s own page before applying.
        </P>

        <H>Accounts</H>
        <P>
          An account is optional and free. You are responsible for the accuracy of the information you provide and
          for activity under your account. Provide only information you are comfortable sharing, and do not enter
          sensitive identifiers such as national ID or financial details.
        </P>

        <H>Acceptable use</H>
        <P>
          Use Sandhan for your own personal job search. Do not attempt to disrupt, overload, scrape, or gain
          unauthorised access to the service, and do not use it for any unlawful purpose.
        </P>

        <H>Job content &amp; intellectual property</H>
        <P>
          Job listings and related content belong to their respective owners and are shown for convenience with a
          link to the source. We do not guarantee that any listing is accurate, current, available, or genuine.
          If you own content shown here and want it removed, contact us and we will act promptly.
        </P>

        <H>No warranty</H>
        <P>
          Sandhan is provided “as is”, without warranties of any kind. We do not guarantee that the service will
          be uninterrupted, error-free, or that listings will lead to employment.
        </P>

        <H>Limitation of liability</H>
        <P>
          To the fullest extent permitted by law, Sandhan and its developer are not liable for any loss or damage
          arising from your use of the service or reliance on any listing, including decisions made or actions
          taken based on information found here.
        </P>

        <H>Changes</H>
        <P>
          We may change or discontinue the service, or update these terms, at any time. Continued use after a
          change means you accept the updated terms.
        </P>

        <H>Governing law &amp; contact</H>
        <P>
          These terms are governed by the laws of Bangladesh. For any question, reach the developer via the{" "}
          <Link href="/developer" className="font-semibold text-brand-ink hover:underline">developer page</Link>.
          See also our{" "}
          <Link href="/privacy" className="font-semibold text-brand-ink hover:underline">Privacy Policy</Link>.
        </P>

        <p className="mt-8 border-t border-line pt-4 text-[12px] leading-5 text-faint">
          These terms are provided for transparency and are not legal advice.
        </p>
      </main>
    </div>
  );
}
