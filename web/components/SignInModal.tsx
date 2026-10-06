"use client";
import { useState } from "react";
import { useAuth } from "../lib/auth";
import { LogoMark } from "./Logo";
import { XIcon } from "./icons";

export function SignInModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="themed w-full max-w-sm animate-fade-up rounded-2xl border border-line bg-surface p-6 shadow-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <LogoMark size={36} />
          <button
            onClick={onClose}
            aria-label="Close"
            className="focus-ring -mr-1.5 -mt-1.5 rounded-lg p-1.5 text-faint transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <XIcon size={18} />
          </button>
        </div>
        <h2 className="mt-4 text-[17px] font-bold text-ink">Save jobs to your list</h2>
        <p className="mt-1 text-[13px] leading-5 text-muted">
          A free local account. Your saved roles stay in this browser — no password, no server.
        </p>
        <form
          className="mt-4"
          onSubmit={(e) => { e.preventDefault(); if (email.includes("@")) { signIn(email); onClose(); } }}
        >
          <label htmlFor="signin-email" className="text-[12px] font-medium text-muted">Email</label>
          <input
            id="signin-email"
            autoFocus
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="focus-ring mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-[14px] text-ink outline-none transition-colors placeholder:text-faint focus:border-brand"
          />
          <button className="focus-ring mt-3 w-full rounded-lg bg-brand py-2.5 text-[14px] font-semibold text-brand-contrast transition-colors hover:bg-brand-hover">
            Continue
          </button>
        </form>
      </div>
    </div>
  );
}
