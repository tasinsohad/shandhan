"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../../lib/auth";
import {
  useProfile, EMPTY_PROFILE, EXP_LEVELS, PROFILE_CATEGORIES, PROFILE_REGIONS, PROFILE_WORKMODES,
  type Profile, type ExpLevel
} from "../../lib/profile";
import type { WorkMode } from "../../lib/parse";
import { LogoMark } from "../../components/Logo";
import { ArrowLeftIcon, XIcon, CheckIcon, SpinnerIcon } from "../../components/icons";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[13px] font-semibold text-ink">{label}</span>
      {hint && <span className="ml-2 text-[12px] text-faint">{hint}</span>}
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

const inputCls =
  "focus-ring w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-[14px] text-ink outline-none transition-colors placeholder:text-faint focus:border-brand";

function TagInput({ value, onChange, placeholder }: { value: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [draft, setDraft] = useState("");
  const add = (raw: string) => {
    const t = raw.trim().replace(/,$/, "").trim();
    if (t && !value.some((v) => v.toLowerCase() === t.toLowerCase())) onChange([...value, t]);
    setDraft("");
  };
  return (
    <div className={`${inputCls} flex flex-wrap items-center gap-1.5 !py-2`}>
      {value.map((t) => (
        <span key={t} className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-0.5 text-[12.5px] font-medium text-ink">
          {t}
          <button type="button" onClick={() => onChange(value.filter((x) => x !== t))} className="text-faint hover:text-ink" aria-label={`Remove ${t}`}>
            <XIcon size={12} />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(draft); }
          else if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => draft && add(draft)}
        placeholder={value.length ? "" : placeholder}
        className="min-w-[8ch] flex-1 bg-transparent py-0.5 text-[14px] text-ink outline-none placeholder:text-faint"
      />
    </div>
  );
}

function ChipMulti({ options, value, onChange }: { options: readonly string[]; value: string[]; onChange: (v: string[]) => void }) {
  const toggle = (o: string) => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o]);
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o);
        return (
          <button
            key={o}
            type="button"
            onClick={() => toggle(o)}
            aria-pressed={on}
            className={`focus-ring rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors ${
              on ? "border-brand bg-brand text-brand-contrast" : "border-line text-muted hover:border-ink/20 hover:text-ink"
            }`}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}

function Section({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-[15px] font-bold text-ink">{title}</h2>
      {desc && <p className="mt-0.5 text-[13px] text-muted">{desc}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const { user } = useAuth();
  const { profile, save, loaded } = useProfile();
  const [form, setForm] = useState<Profile>(EMPTY_PROFILE);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  // populate the form once the saved profile has loaded, then reveal it —
  // avoids a flash of empty fields while the cloud profile is still loading
  useEffect(() => {
    if (loaded && !ready) {
      if (profile) setForm({ ...EMPTY_PROFILE, ...profile });
      setReady(true);
    }
  }, [loaded, profile, ready]);

  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setForm((f) => ({ ...f, [k]: v }));

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    const { error } = await save(form);
    setBusy(false);
    if (error) { setErr(error); return; }
    setDone(true);
    setTimeout(() => router.push("/"), 700);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-4 sm:px-6">
          <Link href="/" className="focus-ring flex items-center gap-2.5 rounded-lg">
            <LogoMark size={28} />
            <span className="text-[17px] font-bold tracking-[-0.02em] text-ink">Sandhan</span>
          </Link>
          <Link href="/" className="focus-ring ml-auto inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[13px] font-semibold text-ink transition-colors hover:bg-surface-2">
            <ArrowLeftIcon size={15} /> Back to jobs
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-10">
        <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-ink">Your profile</h1>
        <p className="mt-2 max-w-[60ch] text-[14px] leading-relaxed text-muted">
          Tell us about yourself and what you’re looking for. Sandhan uses this to score how well each job matches you —
          every result shows a match % and what fits or is missing. {user ? "" : "Sign in to sync it across devices."}
        </p>

        {!ready ? (
          <div className="mt-6 flex items-center justify-center gap-2 rounded-2xl border border-line bg-surface py-24 text-[13px] text-muted">
            <SpinnerIcon size={16} className="animate-spin" /> Loading your profile…
          </div>
        ) : (
        <form className="mt-6 space-y-5" onSubmit={onSave}>
          <Section title="Personal details">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name"><input className={inputCls} value={form.fullName} onChange={(e) => set("fullName", e.target.value)} placeholder="Your name" /></Field>
              <Field label="Location"><input className={inputCls} value={form.location} onChange={(e) => set("location", e.target.value)} placeholder="City, country" /></Field>
            </div>
          </Section>

          <Section title="Professional" desc="Your current or target role and experience.">
            <Field label="Headline" hint="current or target title"><input className={inputCls} value={form.headline} onChange={(e) => set("headline", e.target.value)} placeholder="e.g. Frontend Developer" /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Experience level">
                <div className="flex flex-wrap gap-2">
                  {EXP_LEVELS.map((lv) => (
                    <button key={lv} type="button" onClick={() => set("experienceLevel", form.experienceLevel === lv ? "" : lv as ExpLevel)}
                      aria-pressed={form.experienceLevel === lv}
                      className={`focus-ring rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors ${
                        form.experienceLevel === lv ? "border-brand bg-brand text-brand-contrast" : "border-line text-muted hover:border-ink/20 hover:text-ink"
                      }`}>{lv}</button>
                  ))}
                </div>
              </Field>
              <Field label="Years of experience"><input className={inputCls} value={form.yearsExperience} onChange={(e) => set("yearsExperience", e.target.value)} placeholder="e.g. 3" inputMode="numeric" /></Field>
            </div>
            <Field label="Roles you want" hint="press Enter to add"><TagInput value={form.desiredTitles} onChange={(v) => set("desiredTitles", v)} placeholder="e.g. Software Engineer, Product Designer" /></Field>
          </Section>

          <Section title="Education">
            <Field label="Highest education"><input className={inputCls} value={form.education} onChange={(e) => set("education", e.target.value)} placeholder="e.g. BSc in CSE — University of Chittagong" /></Field>
          </Section>

          <Section title="Skills" desc="The biggest factor in matching — add the skills and tools you work with.">
            <Field label="Skills" hint="press Enter to add"><TagInput value={form.skills} onChange={(v) => set("skills", v)} placeholder="e.g. React, TypeScript, Figma, SQL, SEO" /></Field>
          </Section>

          <Section title="Preferences" desc="What you want in your next role.">
            <Field label="Work mode"><ChipMulti options={PROFILE_WORKMODES} value={form.workModes} onChange={(v) => set("workModes", v as WorkMode[])} /></Field>
            <Field label="Preferred regions"><ChipMulti options={PROFILE_REGIONS} value={form.regions} onChange={(v) => set("regions", v)} /></Field>
            <Field label="Categories"><ChipMulti options={PROFILE_CATEGORIES} value={form.categories} onChange={(v) => set("categories", v)} /></Field>
          </Section>

          <div className="sticky bottom-0 flex items-center gap-3 rounded-2xl border border-line bg-surface/90 p-3 backdrop-blur">
            <span className={`text-[12.5px] ${err ? "font-semibold text-danger" : "text-muted"}`}>
              {err
                ? `Couldn’t save to your account: ${err}`
                : form.skills.length || form.desiredTitles.length
                  ? "Ready — this powers your match scores."
                  : "Add a few skills to enable match scores."}
            </span>
            <button disabled={busy || done} className="focus-ring ml-auto inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-[14px] font-semibold text-brand-contrast transition-colors hover:bg-brand-hover disabled:opacity-60">
              {busy ? <SpinnerIcon size={15} className="animate-spin" /> : done ? <CheckIcon size={15} /> : null}
              {done ? "Saved" : "Save profile"}
            </button>
          </div>
        </form>
        )}
      </main>
    </div>
  );
}
