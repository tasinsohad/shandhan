"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "../lib/auth";
import { useT } from "../lib/i18n";
import { Logo, LogoMark } from "./Logo";
import { LangToggle } from "./LangToggle";
import { Dock } from "./Dock";
import { AccountMenu } from "./AccountMenu";
import { SearchIcon, BriefcaseIcon, FileTextIcon, InfoIcon } from "./icons";

// Shared top nav for the secondary pages (circulars, cv, about, privacy, terms,
// profile, developer) — same Apple-Dock style as the home header.
export function PageHeader() {
  const path = usePathname();
  const { user } = useAuth();
  const { t } = useT();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <header className="sticky top-0 z-30 bg-bg/70 px-3 pb-2 pt-3 backdrop-blur-md sm:px-4">
      {/* Same floating pill as the home header, so the bar looks identical on every page. */}
      <div className="relative mx-auto flex h-14 max-w-[1600px] items-center gap-2 rounded-full border border-line bg-surface pl-3 pr-2.5 shadow-search">
        <Link href="/" className="focus-ring flex items-center rounded-full" aria-label="Sandhan home">
          <span className="flex md:hidden"><LogoMark size={30} /></span>
          <span className="hidden md:flex"><Logo size={30} /></span>
        </Link>

        {/* Centered nav (desktop) */}
        <nav className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 md:block" aria-label="Primary">
          <Dock
            items={[
              { key: "find", label: t("nav.find"), icon: <SearchIcon size={17} />, href: "/", active: active("/") },
              { key: "circ", label: t("nav.circulars"), icon: <BriefcaseIcon size={17} />, href: "/circulars", active: active("/circulars") },
              { key: "cv", label: t("nav.cv"), icon: <FileTextIcon size={17} />, href: "/cv", active: active("/cv") },
              { key: "about", label: t("nav.about"), icon: <InfoIcon size={17} />, href: "/about", active: active("/about") }
            ]}
          />
        </nav>

        {/* Compact nav for small screens */}
        <nav className="flex items-center gap-0.5 md:hidden" aria-label="Primary">
          {[
            { href: "/", key: "nav.find" },
            { href: "/circulars", key: "nav.circulars" },
            { href: "/cv", key: "nav.cv" },
            { href: "/about", key: "nav.about" }
          ].map((l) => (
            <Link key={l.href} href={l.href} aria-current={active(l.href) ? "page" : undefined}
              className={`focus-ring rounded-lg px-2 py-1.5 text-[13px] transition-colors ${active(l.href) ? "bg-surface-2 font-semibold text-ink" : "font-medium text-muted hover:text-ink"}`}>
              {t(l.key)}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <LangToggle />
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}
