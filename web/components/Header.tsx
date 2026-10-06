"use client";
import { useAuth } from "../lib/auth";
import { Logo } from "./Logo";
import { BookmarkIcon, SearchIcon } from "./icons";

export function Header({
  savedCount, showSaved, onToggleSaved, onShowSearch, onSignIn
}: {
  savedCount: number; showSaved: boolean; onToggleSaved: () => void; onShowSearch: () => void; onSignIn: () => void;
}) {
  const { user, signOut } = useAuth();
  return (
    <header className="themed sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4">
        <button onClick={onShowSearch} className="focus-ring rounded-lg" aria-label="Sandhan home">
          <Logo />
        </button>

        <nav className="ml-4 hidden items-center gap-1 sm:flex">
          <button
            onClick={onShowSearch}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
              !showSaved ? "bg-surface-2 text-ink" : "text-muted hover:text-ink"
            }`}
          >
            <SearchIcon size={15} /> Find jobs
          </button>
          {user && (
            <button
              onClick={onToggleSaved}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                showSaved ? "bg-surface-2 text-ink" : "text-muted hover:text-ink"
              }`}
            >
              <BookmarkIcon size={15} /> Saved
              {savedCount > 0 && (
                <span className="rounded-full bg-brand/15 px-1.5 text-[11px] font-semibold text-brand-ink">{savedCount}</span>
              )}
            </button>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden max-w-[160px] truncate text-[13px] text-muted sm:block">{user.email}</span>
              <button
                onClick={signOut}
                className="focus-ring rounded-lg border border-line px-3 py-1.5 text-[13px] font-medium text-ink transition-colors hover:bg-surface-2"
              >
                Sign out
              </button>
            </div>
          ) : (
            <button
              onClick={onSignIn}
              className="focus-ring rounded-lg bg-brand px-3.5 py-1.5 text-[13px] font-semibold text-brand-contrast transition-colors hover:bg-brand-hover"
            >
              Sign in
            </button>
          )}
        </div>
      </div>

      {/* mobile nav row — only when signed in (Saved is the only extra tab) */}
      {user && (
        <div className="flex items-center gap-1 border-t border-line px-3 py-1.5 sm:hidden">
          <button
            onClick={onShowSearch}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-medium ${
              !showSaved ? "bg-surface-2 text-ink" : "text-muted"
            }`}
          >
            <SearchIcon size={15} /> Find jobs
          </button>
          <button
            onClick={onToggleSaved}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-medium ${
              showSaved ? "bg-surface-2 text-ink" : "text-muted"
            }`}
          >
            <BookmarkIcon size={15} /> Saved {savedCount > 0 && <span className="text-brand-ink">({savedCount})</span>}
          </button>
        </div>
      )}
    </header>
  );
}
