"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "../lib/auth";
import { useT } from "../lib/i18n";
import { Logo } from "./Logo";
import { LangToggle } from "./LangToggle";
import { Dock } from "./Dock";
import { AccountMenu } from "./AccountMenu";
import { SignInModal } from "./SignInModal";
import { MobileNav } from "./MobileNav";
import { SearchIcon, BriefcaseIcon, FileTextIcon, InfoIcon, MenuIcon, XIcon, UserIcon, BookmarkIcon, LogOutIcon } from "./icons";

// Shared top nav for the secondary pages (circulars, cv, about, privacy, terms,
// profile, developer). Same floating pill + dock as the home header on desktop;
// on phones it collapses to logo + hamburger so nothing overflows the screen.
export function PageHeader() {
  const path = usePathname();
  const { user, signOut } = useAuth();
  const { t } = useT();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const close = () => setMenuOpen(false);

  useEffect(() => { setMenuOpen(false); }, [path]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const NAV = [
    { href: "/", label: t("nav.find"), icon: SearchIcon },
    { href: "/circulars", label: t("nav.circulars"), icon: BriefcaseIcon },
    { href: "/cv", label: t("nav.cv"), icon: FileTextIcon },
    { href: "/about", label: t("nav.about"), icon: InfoIcon }
  ];
  const row = (on: boolean) =>
    `focus-ring flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left text-[15px] transition-colors ${
      on ? "bg-surface-2 font-semibold text-ink" : "font-medium text-ink hover:bg-surface-2"
    }`;

  return (
    <>
    <header className="sticky top-0 z-30 bg-bg/70 px-3 pb-2 pt-3 backdrop-blur-md sm:px-4">
      {/* Same floating pill as the home header, so the bar looks identical on every page. */}
      <div className="relative mx-auto flex h-14 max-w-[1600px] items-center gap-2 rounded-full border border-line bg-surface pl-3 pr-2.5 shadow-search">
        <Link href="/" className="focus-ring flex items-center rounded-full" aria-label="Sandhan home">
          <Logo size={30} />
        </Link>

        {/* Centered nav (desktop) */}
        <nav className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 md:block" aria-label="Primary">
          <Dock items={NAV.map((n) => ({ key: n.href, label: n.label, icon: <n.icon size={17} />, href: n.href, active: active(n.href) }))} />
        </nav>

        {/* Account (desktop) */}
        <div className="ml-auto hidden items-center gap-2 md:flex">
          <LangToggle className="mr-1" />
          <AccountMenu />
        </div>

        {/* Mobile hamburger */}
        <button
          onClick={() => setMenuOpen((o) => !o)}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          className="focus-ring ml-auto rounded-full p-2 text-ink md:hidden"
        >
          {menuOpen ? <XIcon size={24} /> : <MenuIcon size={24} />}
        </button>
      </div>

      {/* Mobile menu panel */}
      {menuOpen && (
        <>
          <div className="fixed inset-0 z-20 bg-black/30 animate-fade-in md:hidden" onClick={close} />
          <div className="animate-fade-up absolute inset-x-3 top-full z-30 mt-1 rounded-2xl border border-line bg-surface p-3 shadow-pop sm:inset-x-4 md:hidden">
            <nav className="flex flex-col gap-0.5" aria-label="Mobile">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} onClick={close} aria-current={active(n.href) ? "page" : undefined} className={row(active(n.href))}>
                  <span className="shrink-0 text-muted"><n.icon size={19} /></span>
                  <span className="flex-1">{n.label}</span>
                </Link>
              ))}
              {user && (
                <>
                  <Link href="/?saved=1" onClick={close} className={row(false)}>
                    <span className="shrink-0 text-muted"><BookmarkIcon size={19} /></span>
                    <span className="flex-1">{t("nav.saved")}</span>
                  </Link>
                  <Link href="/profile" onClick={close} aria-current={active("/profile") ? "page" : undefined} className={row(active("/profile"))}>
                    <span className="shrink-0 text-muted"><UserIcon size={19} /></span>
                    <span className="flex-1">{t("nav.profile")}</span>
                  </Link>
                </>
              )}
            </nav>

            <div className="my-2.5 flex items-center justify-between border-t border-line pt-2.5">
              <span className="px-1 text-[12px] font-medium text-muted">Language</span>
              <LangToggle />
            </div>

            {user ? (
              <div className="flex flex-col gap-2">
                <span className="truncate px-3 text-[12.5px] text-muted">{t("account.signedInAs")} {user.email}</span>
                <button
                  onClick={() => { signOut(); close(); }}
                  className="focus-ring flex items-center justify-center gap-2 rounded-[10px] border border-line px-4 py-2.5 text-[14.5px] font-semibold text-ink transition-colors hover:bg-surface-2"
                >
                  <LogOutIcon size={17} /> {t("nav.signout")}
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <button onClick={() => { close(); setSignInOpen(true); }} className="focus-ring rounded-[10px] border border-line px-4 py-2.5 text-[14.5px] font-semibold text-ink transition-colors hover:bg-surface-2">
                  {t("nav.signin")}
                </button>
                <button onClick={() => { close(); setSignInOpen(true); }} className="focus-ring rounded-[10px] bg-ink px-4 py-2.5 text-[14.5px] font-semibold text-white transition-opacity hover:opacity-85">
                  {t("nav.createAccount")}
                </button>
              </div>
            )}
          </div>
        </>
      )}

      <SignInModal open={signInOpen} onClose={() => setSignInOpen(false)} />
    </header>
    <MobileNav />
    </>
  );
}
