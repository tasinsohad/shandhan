"use client";
import { useEffect, useState } from "react";
import { useT } from "../lib/i18n";
import { LogoMark } from "./Logo";

// Registers the service worker (installability) and shows a dismissible
// "Install app" banner when the browser offers it (Android / Chrome).
type InstallPromptEvent = Event & { prompt: () => void; userChoice: Promise<{ outcome: string }> };

export function PWA() {
  const { t } = useT();
  const [deferred, setDeferred] = useState<InstallPromptEvent | null>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    // Register the SW only in production — in dev it would cache hashed chunks
    // and break HMR after recompiles.
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      try { if (localStorage.getItem("sandhan-pwa-dismissed") === "1") return; } catch {}
      setDeferred(e as InstallPromptEvent);
      setShow(true);
    };
    const onInstalled = () => { setShow(false); setDeferred(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferred) return;
    deferred.prompt();
    try { await deferred.userChoice; } catch {}
    setShow(false);
    setDeferred(null);
  };
  const dismiss = () => {
    setShow(false);
    try { localStorage.setItem("sandhan-pwa-dismissed", "1"); } catch {}
  };

  if (!show) return null;
  return (
    <div className="fixed inset-x-0 bottom-[76px] z-[60] flex justify-center p-3 animate-fade-up md:bottom-0">
      <div className="flex w-full max-w-md items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-pop">
        <LogoMark size={34} />
        <span className="min-w-0 flex-1 text-[13.5px] font-semibold text-ink">{t("pwa.prompt")}</span>
        <button
          onClick={dismiss}
          className="focus-ring rounded-lg px-2.5 py-2 text-[13px] font-medium text-muted transition-colors hover:text-ink"
        >
          {t("pwa.dismiss")}
        </button>
        <button
          onClick={install}
          className="focus-ring rounded-lg bg-brand px-4 py-2 text-[13px] font-bold text-brand-contrast transition-colors hover:bg-brand-hover"
        >
          {t("pwa.install")}
        </button>
      </div>
    </div>
  );
}
