"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../lib/auth";
import { useT } from "../lib/i18n";
import { track } from "../lib/track";
import { LogoMark } from "./Logo";
import { SpinnerIcon, XIcon } from "./icons";

export function SignInModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { t } = useT();
  const { signIn, signUp, cloud } = useAuth();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);

  if (!open) return null;

  const close = () => { setError(null); setPassword(""); onClose(); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@")) { setError(t("auth.invalidEmail")); return; }
    if (cloud && password.length < 6) { setError(t("auth.pwShort")); return; }
    if (mode === "up" && !agreed) { setError(t("auth.mustAgree")); return; }
    setBusy(true); setError(null);
    const res = mode === "up" ? await signUp(email, password) : await signIn(email, password);
    setBusy(false);
    if (res.error) { setError(res.error); return; }
    void track(mode === "up" ? "signup" : "signin");
    close();
    // new accounts go straight to profile setup so match scores work
    if (mode === "up") router.push("/profile");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm animate-fade-in"
      onClick={close}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-sm animate-fade-up rounded-2xl border border-line bg-surface p-6 shadow-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <LogoMark size={36} />
          <button
            onClick={close}
            aria-label={t("auth.close")}
            className="focus-ring -mr-1.5 -mt-1.5 rounded-lg p-1.5 text-faint transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <XIcon size={18} />
          </button>
        </div>

        <h2 className="mt-4 text-[17px] font-bold text-ink">
          {mode === "up" ? t("auth.createTitle") : t("auth.welcome")}
        </h2>
        <p className="mt-1 text-[13px] leading-5 text-muted">
          {cloud ? t("auth.cloudSub") : t("auth.localSub")}
        </p>

        <form className="mt-4 space-y-3" onSubmit={submit}>
          <div>
            <label htmlFor="auth-email" className="text-[12px] font-medium text-muted">{t("auth.email")}</label>
            <input
              id="auth-email"
              autoFocus
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="focus-ring mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-[14px] text-ink outline-none transition-colors placeholder:text-faint focus:border-brand"
            />
          </div>

          {cloud && (
            <div>
              <label htmlFor="auth-password" className="text-[12px] font-medium text-muted">{t("auth.password")}</label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("auth.pwPh")}
                className="focus-ring mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-[14px] text-ink outline-none transition-colors placeholder:text-faint focus:border-brand"
              />
            </div>
          )}

          {mode === "up" && (
            <label className="flex items-start gap-2 text-[12.5px] leading-5 text-muted">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="focus-ring mt-0.5 h-4 w-4 shrink-0 rounded border-line accent-brand"
              />
              <span>
                {t("auth.agreePre")}{" "}
                <Link href="/terms" target="_blank" className="font-semibold text-brand-ink hover:underline">{t("legal.terms")}</Link>{" "}
                {t("auth.agreeMid")}{" "}
                <Link href="/privacy" target="_blank" className="font-semibold text-brand-ink hover:underline">{t("legal.privacy")}</Link>.
              </span>
            </label>
          )}

          {error && (
            <p className="rounded-lg bg-danger/10 px-3 py-2 text-[12.5px] leading-4 text-danger">{error}</p>
          )}

          <button
            disabled={busy}
            className="focus-ring flex w-full items-center justify-center gap-2 rounded-lg bg-brand py-2.5 text-[14px] font-semibold text-brand-contrast transition-colors hover:bg-brand-hover disabled:opacity-60"
          >
            {busy && <SpinnerIcon size={15} className="animate-spin" />}
            {mode === "up" ? t("auth.createBtn") : t("auth.signIn")}
          </button>
        </form>

        {cloud && (
          <p className="mt-3 text-center text-[13px] text-muted">
            {mode === "up" ? t("auth.haveAccount") : t("auth.newHere")}{" "}
            <button
              onClick={() => { setMode(mode === "up" ? "in" : "up"); setError(null); }}
              className="focus-ring rounded font-semibold text-brand-ink hover:underline"
            >
              {mode === "up" ? t("auth.signIn") : t("auth.createOne")}
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
