"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PageHeader } from "../../components/PageHeader";
import { LogoMark } from "../../components/Logo";
import { SOURCE_NAMES } from "../../lib/sources";
import { useT } from "../../lib/i18n";
import { ExternalIcon, MapPinIcon } from "../../components/icons";

// 32px-wide blurred copy of /developer-cover.jpg, shown until the photo arrives.
const COVER_BLUR = "data:image/jpeg;base64,/9j/2wBDABIMDRANCxIQDhAUExIVGywdGxgYGzYnKSAsQDlEQz85Pj1HUGZXR0thTT0+WXlaYWltcnNyRVV9hnxvhWZwcm7/2wBDARMUFBsXGzQdHTRuST5Jbm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm7/wAARCAAIACADASIAAhEBAxEB/8QAFwABAQEBAAAAAAAAAAAAAAAAAAIFBv/EACAQAAIBBAEFAAAAAAAAAAAAAAABAgMEBRExBhMhInH/xAAVAQEBAAAAAAAAAAAAAAAAAAAAAf/EABYRAQEBAAAAAAAAAAAAAAAAAAARIf/aAAwDAQACEQMRAD8A7dceCHGTfLXwADP6guatvj32V7Setl4erWrWUJXEdTAFWZX/2Q==";

/* ----------------------------------------------------------------------------
 * Edit this block to customize the developer page. Empty links are hidden.
 * -------------------------------------------------------------------------- */
const DEV = {
  name: "Tasin Sohad",
  initials: "TS",
  // Drop a square photo at web/public/developer.jpg and it replaces the initials.
  photo: "/developer.jpg",
  title: "Enterprise AI Consultant · Creator of Sandhan",
  tagline: "Building AI systems & automation for company growth.",
  location: "Chattogram, Bangladesh",
  company: "Nextus.ai",
  education: "University of Chittagong",
  bio: "",
  links: {
    linkedin: "https://www.linkedin.com/in/tasinsohad",
    email: "tasinsohad7565@gmail.com",
    website: "https://corevibeai.com",
    github: "", // add your GitHub URL
    twitter: "" // add your X/Twitter URL
  },
  skills: ["AI Systems & Agents", "Automation", "Python", "Front-end Development", "SEO & Digital Marketing", "Graphic & Video", "Next.js / React", "APIs & Scraping"]
};

function Avatar() {
  const [ok, setOk] = useState(true);
  const ref = useRef<HTMLImageElement>(null);
  // Catch a 404 that errored during SSR before React attached onError.
  useEffect(() => {
    const el = ref.current;
    if (el && el.complete && el.naturalWidth === 0) setOk(false);
  }, []);
  if (DEV.photo && ok) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        ref={ref}
        src={DEV.photo}
        alt={DEV.name}
        onError={() => setOk(false)}
        onLoad={(e) => { if ((e.target as HTMLImageElement).naturalWidth === 0) setOk(false); }}
        style={{ objectPosition: "50% 45%" }}
        className="h-32 w-32 rounded-[22px] border-4 border-surface object-cover shadow-pop"
      />
    );
  }
  return (
    <span
      className="flex h-32 w-32 items-center justify-center rounded-[22px] border-4 border-surface bg-ink text-[40px] font-bold text-white shadow-pop"
      aria-hidden
    >
      {DEV.initials}
    </span>
  );
}

function LinkButton({ href, label, primary }: { href: string; label: string; primary?: boolean }) {
  const external = /^https?:/.test(href);
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      className={`focus-ring inline-flex items-center gap-2 rounded-[10px] px-[18px] py-2.5 text-[14px] transition-colors ${
        primary
          ? "bg-brand font-bold text-brand-contrast hover:bg-brand-hover"
          : "border border-line font-semibold text-ink hover:bg-surface-2"
      }`}
    >
      {label}
      {external && <ExternalIcon size={13} strokeWidth={2.2} />}
    </a>
  );
}

export default function DeveloperPage() {
  const { links } = DEV;
  const { t } = useT();
  return (
    <div className="flex min-h-screen flex-col">
      {/* top bar */}
      <PageHeader />

      <main className="mx-auto w-full max-w-[920px] flex-1 px-4 py-8 sm:px-7 sm:py-9">
        {/* profile hero */}
        <section className="themed overflow-hidden rounded-[18px] border border-line bg-surface">
          {/* The tiny blurred copy is inline, so the cover is there from the first
              paint; the real photo loads over it at high priority. */}
          <div className="relative h-[150px] bg-ink bg-cover" style={{ backgroundImage: `url(${COVER_BLUR})`, backgroundPosition: "50% 0%" }} aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/developer-cover.jpg" alt="" fetchPriority="high" decoding="async"
              className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: "50% 0%" }} />
          </div>
          <div className="px-5 pb-7 sm:px-8">
            <div className="-mt-[58px] flex items-end gap-4">
              <Avatar />
            </div>
            <div className="mt-4">
              <h1 className="text-[26px] font-extrabold tracking-[-0.03em] text-ink sm:text-[28px]">{DEV.name}</h1>
              <p className="mt-1 text-[14.5px] font-bold text-brand-ink">{DEV.title}</p>
              {DEV.tagline && <p className="mt-0.5 text-[13.5px] text-muted">{DEV.tagline}</p>}

              <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] text-muted">
                {DEV.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPinIcon size={14} strokeWidth={2} className="text-faint" /> {DEV.location}
                  </span>
                )}
                {DEV.company && (<><span className="h-[3px] w-[3px] rounded-full bg-faint/60" aria-hidden /><span>{DEV.company}</span></>)}
                {DEV.education && (<><span className="h-[3px] w-[3px] rounded-full bg-faint/60" aria-hidden /><span>{DEV.education}</span></>)}
              </div>

              {DEV.bio && <p className="mt-4 max-w-[62ch] text-pretty text-[14.5px] leading-7 text-ink/90">{DEV.bio}</p>}

              <div className="mt-5 flex flex-wrap gap-2">
                {links.linkedin && <LinkButton href={links.linkedin} label="LinkedIn" primary />}
                {links.email && <LinkButton href={`mailto:${links.email}`} label="Email" />}
                {links.website && <LinkButton href={links.website} label="corevibeai.com" />}
                {links.github && <LinkButton href={links.github} label="GitHub" />}
                {links.twitter && <LinkButton href={links.twitter} label="X / Twitter" />}
              </div>
            </div>
          </div>
        </section>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {/* skills */}
          <section className="themed rounded-2xl border border-line bg-surface p-6">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.06em] text-faint">{t("dev.worksWith")}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {DEV.skills.map((s) => (
                <span key={s} className="rounded-full bg-surface-2 px-3 py-1.5 text-[12.5px] font-medium text-ink">
                  {s}
                </span>
              ))}
            </div>
          </section>

          {/* contact */}
          <section className="themed rounded-2xl border border-line bg-surface p-6">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.06em] text-faint">{t("dev.getInTouch")}</h2>
            <dl className="mt-3.5 divide-y divide-line text-[13.5px] [&>div]:py-2.5 [&>div:first-child]:pt-0">
              {links.email && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted">{t("dev.email")}</dt>
                  <dd><a href={`mailto:${links.email}`} className="font-semibold text-brand-ink hover:underline">{links.email}</a></dd>
                </div>
              )}
              {links.linkedin && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted">LinkedIn</dt>
                  <dd><a href={links.linkedin} target="_blank" rel="noreferrer" className="font-semibold text-brand-ink hover:underline">@tasinsohad</a></dd>
                </div>
              )}
              {links.website && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted">{t("dev.website")}</dt>
                  <dd><a href={links.website} target="_blank" rel="noreferrer" className="font-semibold text-brand-ink hover:underline">corevibeai.com</a></dd>
                </div>
              )}
            </dl>
          </section>
        </div>

        {/* about Sandhan */}
        <section className="themed mt-5 rounded-2xl border border-line bg-surface p-6">
          <div className="flex items-start gap-4">
            <LogoMark size={46} />
            <div className="min-w-0">
              <h2 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">
                Sandhan <span className="font-bengali bd-only text-[15px] font-medium tracking-normal text-brand-ink">সন্ধান</span>
              </h2>
              <p className="mt-1.5 max-w-[66ch] text-pretty text-[14px] leading-6 text-muted">
                {t("dev.sandhanDesc", { n: SOURCE_NAMES.length })}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-faint">
                <span className="font-medium text-muted">{t("dev.sourcesLabel", { n: SOURCE_NAMES.length })}</span>
                {SOURCE_NAMES.map((s, i) => (
                  <span key={s}>{s}{i < SOURCE_NAMES.length - 1 ? " ·" : ""}</span>
                ))}
              </div>
              <Link href="/" className="focus-ring mt-4 inline-flex items-center gap-1.5 rounded-[9px] bg-brand px-[18px] py-2.5 text-[13.5px] font-bold text-brand-contrast hover:bg-brand-hover">
                {t("dev.open")}
              </Link>
            </div>
          </div>
        </section>

        <div className="mt-7 border-t border-line pt-5 text-center text-[12px] leading-5 text-faint">
          <p>{t("dev.copyright", { year: new Date().getFullYear(), name: DEV.name })}</p>
          <p className="mx-auto mt-1 max-w-[60ch]">
            {t("dev.disclaimer")}
          </p>
        </div>
      </main>
    </div>
  );
}
