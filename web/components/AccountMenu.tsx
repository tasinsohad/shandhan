"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../lib/auth";
import { useT } from "../lib/i18n";
import { SignInModal } from "./SignInModal";
import { UserIcon, BookmarkIcon, LogOutIcon, SparkleIcon } from "./icons";

// Shared account control for both headers. Logged out: Sign in / Create account
// (opens its own modal, so it works on every page). Logged in: a compact profile
// icon that opens a dropdown (email, Profile, Saved, Sign out) — no long email.
export function AccountMenu({ onSaved, savedCount = 0 }: { onSaved?: () => void; savedCount?: number }) {
  const { user, signOut } = useAuth();
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); window.removeEventListener("keydown", onKey); };
  }, [open]);

  if (!user) {
    return (
      <>
        <div className="flex items-center gap-1.5">
          <button onClick={() => setSignInOpen(true)} className="focus-ring rounded-full px-3 py-2 text-[13.5px] font-medium text-muted transition-colors hover:text-ink">
            {t("nav.signin")}
          </button>
          <button onClick={() => setSignInOpen(true)} className="focus-ring rounded-full bg-ink px-4 py-2 text-[13.5px] font-semibold text-white transition-opacity hover:opacity-85">
            {t("nav.createAccount")}
          </button>
        </div>
        <SignInModal open={signInOpen} onClose={() => setSignInOpen(false)} />
      </>
    );
  }

  const menuItem = "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] font-medium text-ink transition-colors hover:bg-surface-2";
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account"
        title={user.email}
        className="focus-ring flex h-9 w-9 items-center justify-center rounded-full bg-surface-2 text-ink ring-1 ring-line transition-colors hover:bg-line"
      >
        <UserIcon size={18} />
      </button>
      {open && (
        <div role="menu" className="animate-fade-up absolute right-0 top-full z-40 mt-2 w-56 overflow-hidden rounded-xl border border-line bg-surface shadow-pop">
          <div className="border-b border-line px-3.5 py-3">
            <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-faint">{t("account.signedInAs")}</div>
            <div className="mt-0.5 truncate text-[13px] font-semibold text-ink">{user.email}</div>
          </div>
          <div className="p-1.5">
            <Link href="/profile" onClick={() => setOpen(false)} role="menuitem" className={menuItem}>
              <UserIcon size={16} className="text-muted" /> {t("nav.profile")}
            </Link>
            <Link href="/upgrade" onClick={() => setOpen(false)} role="menuitem" className={`ph-only ${menuItem}`}>
              <UserIcon size={16} className="text-muted" /> Subscription
            </Link>
            <Link href="/refer" onClick={() => setOpen(false)} role="menuitem" className={`ph-only ${menuItem}`}>
              <SparkleIcon size={16} className="text-muted" /> Refer &amp; earn
            </Link>
            {onSaved ? (
              <button onClick={() => { setOpen(false); onSaved(); }} role="menuitem" className={menuItem}>
                <BookmarkIcon size={16} className="text-muted" /> {t("nav.saved")}{savedCount > 0 ? ` (${savedCount})` : ""}
              </button>
            ) : (
              <Link href="/?saved=1" onClick={() => setOpen(false)} role="menuitem" className={menuItem}>
                <BookmarkIcon size={16} className="text-muted" /> {t("nav.saved")}
              </Link>
            )}
            <button onClick={() => { setOpen(false); signOut(); }} role="menuitem" className={menuItem}>
              <LogOutIcon size={16} className="text-muted" /> {t("nav.signout")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
