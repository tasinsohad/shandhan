"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "../lib/auth";
import { Logo } from "./Logo";
import { BookmarkIcon, LogOutIcon, MenuIcon, SearchIcon, UserIcon, XIcon } from "./icons";

function NavTab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`focus-ring flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[14px] transition-colors ${
        active ? "bg-surface-2 font-semibold text-ink" : "font-medium text-muted hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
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

  // Close the menu on Escape.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <header className="themed sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
        <button onClick={() => { onShowSearch(); close(); }} className="focus-ring rounded-lg" aria-label="Sandhan home">
          <Logo />
        </button>

        {/* Desktop primary nav */}
        <nav className="ml-5 hidden items-center gap-1 sm:flex" aria-label="Primary">
          <NavTab active={!showSaved} onClick={onShowSearch}>Find jobs</NavTab>
          {user && (
            <NavTab active={showSaved} onClick={onToggleSaved}>
              Saved
              {savedCount > 0 && <span className="text-[12px] font-semibold text-faint">{savedCount}</span>}
            </NavTab>
          )}
        </nav>

        {/* Desktop account actions */}
        <div className="ml-auto hidden items-center gap-2 sm:flex">
          {user ? (
            <>
              <Link
                href="/profile"
                className="focus-ring rounded-lg px-3 py-2 text-[13.5px] font-semibold text-ink transition-colors hover:bg-surface-2"
              >
                Profile
              </Link>
              <span className="hidden max-w-[160px] truncate text-[13px] text-muted lg:block">{user.email}</span>
              <button
                onClick={signOut}
                className="focus-ring rounded-[9px] border border-line px-3.5 py-2 text-[13.5px] font-semibold text-ink transition-colors hover:bg-surface-2"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <button
                onClick={onSignIn}
                className="focus-ring rounded-lg px-3 py-2 text-[14px] font-semibold text-ink transition-colors hover:bg-surface-2"
              >
                Sign in
              </button>
              <button
                onClick={onSignIn}
                className="focus-ring rounded-[9px] bg-ink px-4 py-2 text-[14px] font-semibold text-white transition-opacity hover:opacity-85"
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
          className="focus-ring ml-auto rounded-lg p-2 text-ink sm:hidden"
        >
          {menuOpen ? <XIcon size={24} /> : <MenuIcon size={24} />}
        </button>
      </div>

      {/* Mobile menu panel */}
      {menuOpen && (
        <>
          <div className="fixed inset-x-0 bottom-0 top-16 z-20 bg-black/30 animate-fade-in sm:hidden" onClick={close} />
          <div className="themed absolute inset-x-0 top-full z-30 animate-fade-up border-b border-line bg-surface px-3 pb-4 pt-2 shadow-sheet sm:hidden">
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

            <Link
              href="/developer"
              onClick={close}
              className="focus-ring mt-3 block px-3 text-center text-[12px] text-faint transition-colors hover:text-muted"
            >
              Developed by <span className="font-medium text-muted">Tasin Sohad</span>
            </Link>
          </div>
        </>
      )}
    </header>
  );
}
