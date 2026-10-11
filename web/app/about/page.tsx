"use client";
import Link from "next/link";
import { PageHeader } from "../../components/PageHeader";
import { useT } from "../../lib/i18n";
import { BD_VERSION_SOURCES, PH_VERSION_SOURCES } from "../../lib/sources";
import { useMembership } from "../../lib/membership";

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-7 text-[16px] font-bold tracking-[-0.01em] text-ink">{children}</h2>;
}
function P({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-[14px] leading-7 text-ink/80">{children}</p>;
}

export default function AboutPage() {
  const { t } = useT();
  const { isPH } = useMembership();
  const count = (isPH ? PH_VERSION_SOURCES : BD_VERSION_SOURCES).length;
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <PageHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <h1 className="text-[28px] font-extrabold tracking-[-0.02em] text-ink">
          {t("about.title")} <span className="font-bengali bd-only ml-1 text-[18px] font-semibold text-muted">সন্ধান</span>
        </h1>
        <p className="mt-2 text-[15px] leading-7 text-muted">{t("about.lead")}</p>

        <H>{t("about.whatTitle")}</H>
        <P>{t("about.whatBody", { count })}</P>

        <H>{t("about.howTitle")}</H>
        <P>{t("about.howBody")}</P>

        <H>{t("about.matchTitle")}</H>
        <P>{t("about.matchBody")}</P>

        <H>{t("about.bdTitle")}</H>
        <P>{t("about.bdBody")}</P>

        <H>{t("about.privacyTitle")}</H>
        <P>{t("about.privacyBody")}</P>
        <p className="mt-2 text-[14px] leading-7 text-ink/80">
          <Link href="/privacy" className="font-semibold text-brand-ink hover:underline">{t("legal.privacy")}</Link>
          <span className="mx-1.5 text-faint">·</span>
          <Link href="/terms" className="font-semibold text-brand-ink hover:underline">{t("legal.terms")}</Link>
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-5">
          <Link href="/" className="focus-ring inline-flex items-center justify-center rounded-[10px] bg-brand px-5 py-2.5 text-[14px] font-bold text-brand-contrast transition-colors hover:bg-brand-hover">
            {t("about.startSearching")}
          </Link>
          <Link href="/developer" className="focus-ring rounded-lg px-3 py-2 text-[13.5px] font-semibold text-ink transition-colors hover:bg-surface-2">
            {t("about.builtBy")}
          </Link>
        </div>
      </main>
    </div>
  );
}
