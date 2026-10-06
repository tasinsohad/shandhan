"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "../../components/Logo";
import { SOURCE_NAMES } from "../../lib/sources";
import { ArrowLeftIcon, ExternalIcon } from "../../components/icons";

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
  bio: "Enterprise AI consultant building AI systems and automation that help companies grow.",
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
        className="h-20 w-20 rounded-2xl object-cover shadow-pop ring-4 ring-surface sm:h-24 sm:w-24"
      />
    );
  }
  return (
    <span
      className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-brand-hover text-[26px] font-bold text-white shadow-pop ring-4 ring-surface sm:h-24 sm:w-24"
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
      className={`focus-ring inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-[14px] font-semibold transition-colors ${
        primary
          ? "bg-brand text-brand-contrast hover:bg-brand-hover"
          : "border border-line text-ink hover:bg-surface-2"
      }`}
    >
      {label}
      {external && <ExternalIcon size={14} />}
    </a>
  );
}

export default function DeveloperPage() {
  const { links } = DEV;
  return (
    <div className="flex min-h-screen flex-col">
      {/* top bar */}
      <header className="themed sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-4xl items-center gap-3 px-4">
          <Link href="/" className="focus-ring flex items-center gap-2.5 rounded-lg">
            <LogoMark size={28} />
            <span className="text-[17px] font-bold tracking-[-0.02em] text-ink">Sandhan</span>
          </Link>
          <Link
            href="/"
            className="focus-ring ml-auto inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[13px] font-medium text-ink transition-colors hover:bg-surface-2"
          >
            <ArrowLeftIcon size={15} /> Back to jobs
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:py-12">
        {/* profile hero */}
        <section className="themed overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
          <div className="h-24 bg-gradient-to-br from-brand/20 via-brand/10 to-transparent sm:h-28" />
          <div className="px-5 pb-6 sm:px-8">
            <div className="-mt-10 flex items-end gap-4 sm:-mt-12">
              <Avatar />
            </div>
            <div className="mt-4">
              <h1 className="text-[24px] font-bold tracking-[-0.01em] text-ink sm:text-[28px]">{DEV.name}</h1>
              <p className="mt-1 text-[14.5px] font-semibold text-brand-ink">{DEV.title}</p>
              {DEV.tagline && <p className="mt-0.5 text-[13.5px] text-muted">{DEV.tagline}</p>}

              <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted">
                {DEV.location && <span>📍 {DEV.location}</span>}
                {DEV.company && (<><span className="text-faint">·</span><span>{DEV.company}</span></>)}
                {DEV.education && (<><span className="text-faint">·</span><span>{DEV.education}</span></>)}
              </div>

              <p className="mt-4 max-w-[62ch] text-pretty text-[14.5px] leading-7 text-ink/90">{DEV.bio}</p>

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

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          {/* skills */}
          <section className="themed rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
            <h2 className="text-[12px] font-semibold uppercase tracking-wide text-faint">Works with</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {DEV.skills.map((s) => (
                <span key={s} className="rounded-full bg-brand/[0.08] px-3 py-1 text-[13px] font-medium text-brand-ink ring-1 ring-brand/15">
                  {s}
                </span>
              ))}
            </div>
          </section>

          {/* contact */}
          <section className="themed rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
            <h2 className="text-[12px] font-semibold uppercase tracking-wide text-faint">Get in touch</h2>
            <dl className="mt-3 space-y-2 text-[14px]">
              {links.email && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted">Email</dt>
                  <dd><a href={`mailto:${links.email}`} className="font-medium text-brand-ink hover:underline">{links.email}</a></dd>
                </div>
              )}
              {links.linkedin && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted">LinkedIn</dt>
                  <dd><a href={links.linkedin} target="_blank" rel="noreferrer" className="font-medium text-brand-ink hover:underline">@tasinsohad</a></dd>
                </div>
              )}
              {links.website && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted">Website</dt>
                  <dd><a href={links.website} target="_blank" rel="noreferrer" className="font-medium text-brand-ink hover:underline">corevibeai.com</a></dd>
                </div>
              )}
            </dl>
          </section>
        </div>

        {/* about Sandhan */}
        <section className="themed mt-6 rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
          <div className="flex items-start gap-4">
            <LogoMark size={44} />
            <div className="min-w-0">
              <h2 className="text-[16px] font-bold text-ink">
                Sandhan <span className="font-bengali font-medium text-brand-ink">সন্ধান</span>
              </h2>
              <p className="mt-1.5 max-w-[66ch] text-pretty text-[14px] leading-6 text-muted">
                A free, no-account job search that queries {SOURCE_NAMES.length} public boards in parallel — right in your
                browser — then dedupes and streams the results. Filter by work mode, region, category and source; save
                roles for later; switch between light and dark.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-faint">
                <span className="font-medium text-muted">{SOURCE_NAMES.length} sources:</span>
                {SOURCE_NAMES.map((s, i) => (
                  <span key={s}>{s}{i < SOURCE_NAMES.length - 1 ? " ·" : ""}</span>
                ))}
              </div>
              <Link href="/" className="focus-ring mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-[13px] font-semibold text-brand-contrast hover:bg-brand-hover">
                Open Sandhan
              </Link>
            </div>
          </div>
        </section>

        <div className="mt-8 border-t border-line pt-5 text-center text-[12px] leading-5 text-faint">
          <p>© {new Date().getFullYear()} Sandhan · Developed by <span className="font-medium text-muted">{DEV.name}</span>. All rights reserved.</p>
          <p className="mx-auto mt-1 max-w-[60ch]">
            Sandhan aggregates job listings from public job boards; all listings and trademarks remain the property of their
            respective owners. This site is an independent project and is not affiliated with any company or board listed.
          </p>
        </div>
      </main>
    </div>
  );
}
