"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "../lib/auth";
import { useT } from "../lib/i18n";
import { LogoMark } from "./Logo";
import { LangToggle } from "./LangToggle";

// Shared top nav for the secondary pages (circulars, about, privacy, terms,
// profile, developer) so you can move between any of them from anywhere.
const NAV = [
  { href: "/", key: "nav.find" },
  { href: "/circulars", key: "nav.circulars" },
  { href: "/cv", key: "nav.cv" },
  { href: "/about", key: "nav.about" }
];

export function PageHeader() {
  const path = usePathname();
  const { user } = useAuth();
  const { t } = useT();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const linkCls = (on: boolean) =>
    `focus-ring rounded-lg px-2.5 py-1.5 text-[13.5px] transition-colors sm:px-3 sm:text-[14px] ${
      on ? "bg-surface-2 font-semibold text-ink" : "font-medium text-muted hover:text-ink"
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-1 px-4 sm:gap-2 sm:px-6">
        <Link href="/" className="focus-ring mr-1 flex items-center gap-2.5 rounded-lg" aria-label="Sandhan home">
          <LogoMark size={28} />
          <span className="hidden text-[17px] font-bold tracking-[-0.02em] text-ink sm:inline">Sandhan</span>
        </Link>
        <nav className="flex items-center gap-0.5 sm:gap-1" aria-label="Primary">
          {NAV.map((l) => (
            <Link key={l.href} href={l.href} aria-current={active(l.href) ? "page" : undefined} className={linkCls(active(l.href))}>
              {t(l.key)}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <LangToggle />
          {user && (
            <Link href="/profile" aria-current={active("/profile") ? "page" : undefined} className={linkCls(active("/profile"))}>
              {t("nav.profile")}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
