"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "../lib/auth";
import { LogoGlyph } from "./Logo";
import { BookmarkIcon, LogOutIcon, MenuIcon, SearchIcon, UserIcon, XIcon } from "./icons";

/** A link/button styled for the dark pill nav. */
function PillLink({
  active, onClick, href, children
}: {
  active?: boolean; onClick?: () => void; href?: string; children: React.ReactNode;
}) {
  const cls = `focus-ring rounded-full px-3.5 py-1.5 text-[14px] font-medium transition-colors ${
    active ? "bg-white/15 text-white" : "text-white/65 hover:text-white"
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
  const [menuOpen, setMenuOpen] = useState(false);
  const close = () => setMenuOpen(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-30 bg-bg/70 px-3 pb-2 pt-3 backdrop-blur-md sm:px-4">
      <div className="relative mx-auto flex h-14 max-w-6xl items-center rounded-full bg-ink pl-2 pr-2.5 shadow-pop">
        {/* Brand */}
        <button onClick={() => { onShowSearch(); close(); }} className="focus-ring flex items-center gap-2.5 rounded-full py-1 pr-2" aria-label="Sandhan home">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white">
            <LogoGlyph size={24} />
          </span>
          <span className="text-[17px] font-extrabold tracking-[-0.02em] text-white">Sandhan</span>
        </button>

        {/* Centered nav (desktop) */}
        <nav className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-1 md:flex" aria-label="Primary">
          <PillLink active={!showSaved} onClick={onShowSearch}>Find jobs</PillLink>
          {user && (
            <PillLink active={showSaved} onClick={onToggleSaved}>
              Saved{savedCount > 0 ? ` (${savedCount})` : ""}
            </PillLink>
          )}
          <PillLink href="/developer">About</PillLink>
        </nav>

        {/* Account actions (desktop) */}
        <div className="ml-auto hidden items-center gap-1.5 md:flex">
          {user ? (
            <>
              <Link
                href="/profile"
                className="focus-ring max-w-[180px] truncate rounded-full bg-white px-4 py-2 text-[13.5px] font-semibold text-ink transition-colors hover:bg-white/90"
                title={user.email}
              >
                {user.email}
              </Link>
              <button
                onClick={signOut}
                className="focus-ring rounded-full px-3 py-2 text-[13.5px] font-medium text-white/65 transition-colors hover:text-white"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <button
                onClick={onSignIn}
                className="focus-ring rounded-full px-3.5 py-2 text-[14px] font-medium text-white/75 transition-colors hover:text-white"
              >
                Sign in
              </button>
              <button
                onClick={onSignIn}
                className="focus-ring rounded-full bg-white px-5 py-2 text-[14px] font-semibold text-ink transition-colors hover:bg-white/90"
              >
                Create account
              </button>
            </>
          )}
        </div>

        {/* Mobile hamburger */}
        <button
          onClick={() => setMenuOpen((o) => !o)}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          className="focus-ring ml-auto rounded-full p-2 text-white md:hidden"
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
                Find jobs
              </MenuRow>
              {user && (
                <MenuRow icon={<BookmarkIcon size={19} />} active={showSaved} onClick={() => { onToggleSaved(); close(); }}>
                  Saved{savedCount > 0 ? ` (${savedCount})` : ""}
                </MenuRow>
              )}
              {user && (
                <MenuRow icon={<UserIcon size={19} />} href="/profile" onClick={close}>
                  Profile
                </MenuRow>
              )}
              <MenuRow icon={<UserIcon size={19} />} href="/developer" onClick={close}>
                About the developer
              </MenuRow>
            </nav>

            <div className="my-2.5 border-t border-line" />

            {user ? (
              <div className="flex flex-col gap-2">
                <span className="truncate px-3 text-[12.5px] text-muted">Signed in as {user.email}</span>
                <button
                  onClick={() => { signOut(); close(); }}
                  className="focus-ring flex items-center justify-center gap-2 rounded-[10px] border border-line px-4 py-2.5 text-[14.5px] font-semibold text-ink transition-colors hover:bg-surface-2"
                >
                  <LogOutIcon size={17} /> Sign out
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => { onSignIn(); close(); }}
                  className="focus-ring rounded-[10px] border border-line px-4 py-2.5 text-[14.5px] font-semibold text-ink transition-colors hover:bg-surface-2"
                >
                  Sign in
                </button>
                <button
                  onClick={() => { onSignIn(); close(); }}
                  className="focus-ring rounded-[10px] bg-ink px-4 py-2.5 text-[14.5px] font-semibold text-white transition-opacity hover:opacity-85"
                >
                  Create account
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </header>
  );
}
