"use client";
import Link from "next/link";
import { useAuth } from "../lib/auth";
import { Logo } from "./Logo";
import { BookmarkIcon, SearchIcon } from "./icons";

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

export function Header({
  savedCount, showSaved, onToggleSaved, onShowSearch, onSignIn
}: {
  savedCount: number; showSaved: boolean; onToggleSaved: () => void; onShowSearch: () => void; onSignIn: () => void;
}) {
  const { user, signOut } = useAuth();
  return (
    <header className="themed sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
        <button onClick={onShowSearch} className="focus-ring rounded-lg" aria-label="Sandhan home">
          <Logo />
        </button>

        <nav className="ml-5 hidden items-center gap-1 sm:flex" aria-label="Primary">
          <NavTab active={!showSaved} onClick={onShowSearch}>Find jobs</NavTab>
          {user && (
            <NavTab active={showSaved} onClick={onToggleSaved}>
              Saved
              {savedCount > 0 && <span className="text-[12px] font-semibold text-faint">{savedCount}</span>}
            </NavTab>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <>
              <Link
                href="/profile"
                className="focus-ring hidden rounded-lg px-3 py-2 text-[13.5px] font-semibold text-ink transition-colors hover:bg-surface-2 sm:block"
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
                className="focus-ring hidden rounded-lg px-3 py-2 text-[14px] font-semibold text-ink transition-colors hover:bg-surface-2 sm:block"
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
      </div>

      {/* mobile nav row — only when signed in (Saved is the only extra tab) */}
      {user && (
        <div className="flex items-center gap-1 border-t border-line px-3 py-1.5 sm:hidden">
          <button
            onClick={onShowSearch}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[13px] ${
              !showSaved ? "bg-surface-2 font-semibold text-ink" : "font-medium text-muted"
            }`}
          >
            <SearchIcon size={15} /> Find jobs
          </button>
          <button
            onClick={onToggleSaved}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[13px] ${
              showSaved ? "bg-surface-2 font-semibold text-ink" : "font-medium text-muted"
            }`}
          >
            <BookmarkIcon size={15} /> Saved {savedCount > 0 && <span className="text-faint">{savedCount}</span>}
          </button>
        </div>
      )}
    </header>
  );
}
