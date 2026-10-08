"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";
import { useT } from "../lib/i18n";
import { Logo } from "./Logo";
import { LangToggle } from "./LangToggle";
import { BookmarkIcon, BriefcaseIcon, FileTextIcon, InfoIcon, LogOutIcon, MenuIcon, SearchIcon, UserIcon, XIcon } from "./icons";

/** A link/button styled for the pill nav. */
function PillLink({
  active, onClick, href, children
}: {
  active?: boolean; onClick?: () => void; href?: string; children: React.ReactNode;
}) {
  const cls = `focus-ring rounded-full px-3.5 py-1.5 text-[14px] transition-colors ${
    active ? "bg-surface-2 font-semibold text-ink" : "font-medium text-muted hover:text-ink"
  }`;
  if (href) return <Link href={href} className={cls}>{children}</Link>;
  return <button onClick={onClick} className={cls}>{children}</button>;
}

/** A full-width row in the mobile menu — either a button (action) or a link. */
function MenuRow({
  icon, active, onClick, href, children
}: {
  icon: React.ReactNode; active?: boolean; onClick?: () => void; href?: string; children: React.ReactNode;
}) {
  const cls = `focus-ring flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left text-[15px] transition-colors ${
    active ? "bg-surface-2 font-semibold text-ink" : "font-medium text-ink hover:bg-surface-2"
  }`;
  const inner = (
    <>
      <span className="shrink-0 text-muted">{icon}</span>
      <span className="flex-1">{children}</span>
    </>
  );
  if (href) return <Link href={href} onClick={onClick} className={cls}>{inner}</Link>;
  return <button onClick={onClick} className={cls}>{inner}</button>;
}

export function Header({
  savedCount, showSaved, onToggleSaved, onShowSearch, onSignIn
}: {
  savedCount: number; showSaved: boolean; onToggleSaved: () => void; onShowSearch: () => void; onSignIn: () => void;
}) {
  const { user, signOut } = useAuth();
  const { t } = useT();
  const [menuOpen, setMenuOpen] = useState(false);
  const [newCirculars, setNewCirculars] = useState(0);
  const close = () => setMenuOpen(false);

  // Count circulars first seen since the user last opened the Circulars feed.
  useEffect(() => {
    let active = true;
    (async () => {
      if (!supabase) return;
      let seen = 0;
      try { const s = localStorage.getItem("sandhan-circulars-seen"); seen = s ? Number(s) : 0; } catch {}
      const since = new Date(Number.isFinite(seen) ? seen : 0).toISOString();
      const { count } = await supabase.from("circulars").select("id", { count: "exact", head: true }).gt("first_seen_at", since);
      if (active) setNewCirculars(count ?? 0);
    })();
    return () => { active = false; };
  }, []);

  const CircularBadge = () =>
    newCirculars > 0 ? (
      <span className="ml-1.5 inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold leading-none text-brand-contrast">
        {newCirculars > 9 ? "9+" : newCirculars}
      </span>
    ) : null;

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-30 bg-bg/70 px-3 pb-2 pt-3 backdrop-blur-md sm:px-4">
      <div className="relative mx-auto flex h-14 max-w-[1600px] items-center rounded-full border border-line bg-surface pl-3 pr-2.5 shadow-search">
        {/* Brand */}
        <button onClick={() => { onShowSearch(); close(); }} className="focus-ring rounded-full" aria-label="Sandhan home">
          <Logo size={30} />
        </button>

        {/* Centered nav (desktop) */}
        <nav className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-1 md:flex" aria-label="Primary">
          <PillLink active={!showSaved} onClick={onShowSearch}>{t("nav.find")}</PillLink>
          <PillLink href="/circulars">{t("nav.circulars")}<CircularBadge /></PillLink>
          <PillLink href="/cv">{t("nav.cv")}</PillLink>
          {user && (
            <PillLink active={showSaved} onClick={onToggleSaved}>
              {t("nav.saved")}{savedCount > 0 ? ` (${savedCount})` : ""}
            </PillLink>
          )}
          <PillLink href="/about">{t("nav.about")}</PillLink>
        </nav>

        {/* Account actions (desktop) */}
        <div className="ml-auto hidden items-center gap-1.5 md:flex">
          <LangToggle className="mr-1" />
          {user ? (
            <>
              <Link
                href="/profile"
                className="focus-ring max-w-[180px] truncate rounded-full bg-surface-2 px-4 py-2 text-[13.5px] font-semibold text-ink transition-colors hover:bg-line"
                title={user.email}
              >
                {user.email}
              </Link>
              <button
                onClick={signOut}
                className="focus-ring rounded-full px-3 py-2 text-[13.5px] font-medium text-muted transition-colors hover:text-ink"
              >
                {t("nav.signout")}
              </button>
            </>
          ) : (
            <>
              <button
                onClick={onSignIn}
                className="focus-ring rounded-full px-3.5 py-2 text-[14px] font-medium text-muted transition-colors hover:text-ink"
              >
                {t("nav.signin")}
              </button>
              <button
                onClick={onSignIn}
                className="focus-ring rounded-full bg-ink px-5 py-2 text-[14px] font-semibold text-white transition-opacity hover:opacity-85"
              >
                {t("nav.createAccount")}
              </button>
            </>
          )}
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
              <MenuRow icon={<SearchIcon size={19} />} active={!showSaved} onClick={() => { onShowSearch(); close(); }}>
                {t("nav.find")}
              </MenuRow>
              <MenuRow icon={<BriefcaseIcon size={19} />} href="/circulars" onClick={close}>
                {t("nav.circulars")}<CircularBadge />
              </MenuRow>
              <MenuRow icon={<FileTextIcon size={19} />} href="/cv" onClick={close}>
                {t("nav.cv")}
              </MenuRow>
              {user && (
                <MenuRow icon={<BookmarkIcon size={19} />} active={showSaved} onClick={() => { onToggleSaved(); close(); }}>
                  {t("nav.saved")}{savedCount > 0 ? ` (${savedCount})` : ""}
                </MenuRow>
              )}
              {user && (
                <MenuRow icon={<UserIcon size={19} />} href="/profile" onClick={close}>
                  {t("nav.profile")}
                </MenuRow>
              )}
              <MenuRow icon={<InfoIcon size={19} />} href="/about" onClick={close}>
                {t("nav.about")}
              </MenuRow>
            </nav>

            <div className="my-2.5 flex items-center justify-between border-t border-line pt-2.5">
              <span className="px-1 text-[12px] font-medium text-muted">Language</span>
              <LangToggle />
            </div>

            {user ? (
              <div className="flex flex-col gap-2">
                <span className="truncate px-3 text-[12.5px] text-muted">Signed in as {user.email}</span>
                <button
                  onClick={() => { signOut(); close(); }}
                  className="focus-ring flex items-center justify-center gap-2 rounded-[10px] border border-line px-4 py-2.5 text-[14.5px] font-semibold text-ink transition-colors hover:bg-surface-2"
                >
                  <LogOutIcon size={17} /> {t("nav.signout")}
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => { onSignIn(); close(); }}
                  className="focus-ring rounded-[10px] border border-line px-4 py-2.5 text-[14.5px] font-semibold text-ink transition-colors hover:bg-surface-2"
                >
                  {t("nav.signin")}
                </button>
                <button
                  onClick={() => { onSignIn(); close(); }}
                  className="focus-ring rounded-[10px] bg-ink px-4 py-2.5 text-[14.5px] font-semibold text-white transition-opacity hover:opacity-85"
                >
                  {t("nav.createAccount")}
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </header>
  );
}
