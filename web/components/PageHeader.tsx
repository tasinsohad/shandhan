"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "../lib/auth";
import { useT } from "../lib/i18n";
import { LogoMark } from "./Logo";
import { LangToggle } from "./LangToggle";
import { Dock } from "./Dock";
import { SearchIcon, BriefcaseIcon, FileTextIcon, InfoIcon, UserIcon } from "./icons";

// Shared top nav for the secondary pages (circulars, cv, about, privacy, terms,
// profile, developer) — same Apple-Dock style as the home header.
export function PageHeader() {
  const path = usePathname();
  const { user } = useAuth();
  const { t } = useT();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-2 px-4 sm:px-6">
        <Link href="/" className="focus-ring mr-1 flex items-center gap-2.5 rounded-lg" aria-label="Sandhan home">
          <LogoMark size={28} />
          <span className="hidden text-[17px] font-bold tracking-[-0.02em] text-ink sm:inline">Sandhan</span>
        </Link>

        <nav className="hidden sm:block" aria-label="Primary">
          <Dock
            items={[
              { key: "find", label: t("nav.find"), icon: <SearchIcon size={17} />, href: "/", active: active("/") },
              { key: "circ", label: t("nav.circulars"), icon: <BriefcaseIcon size={17} />, href: "/circulars", active: active("/circulars") },
              { key: "cv", label: t("nav.cv"), icon: <FileTextIcon size={17} />, href: "/cv", active: active("/cv") },
              { key: "about", label: t("nav.about"), icon: <InfoIcon size={17} />, href: "/about", active: active("/about") },
              ...(user ? [{ key: "profile", label: t("nav.profile"), icon: <UserIcon size={17} />, href: "/profile", active: active("/profile") }] : [])
            ]}
          />
        </nav>

        {/* Compact nav for small screens */}
        <nav className="flex items-center gap-0.5 sm:hidden" aria-label="Primary">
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

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <LangToggle />
          {user && (
            <Link href="/profile" aria-current={active("/profile") ? "page" : undefined}
              className="focus-ring rounded-lg px-2.5 py-1.5 text-[13.5px] font-medium text-muted transition-colors hover:text-ink sm:hidden">
              {t("nav.profile")}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
