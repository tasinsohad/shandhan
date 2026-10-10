"use client";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../lib/auth";
import { useMembership } from "../../lib/membership";
import { UpgradeGate } from "../../components/UpgradeGate";
import { useProfile } from "../../lib/profile";
import { supabase } from "../../lib/supabase";
import {
  useCV, prefillFromProfile, newExperience, newEducation, newProject,
  type CV, type CVExperience, type CVEducation, type CVProject
} from "../../lib/cv";
import { track } from "../../lib/track";
import { PageHeader } from "../../components/PageHeader";
import { SignInModal } from "../../components/SignInModal";
import { CvColorEditor } from "../../components/CvColorEditor";
import { CvTemplatePicker } from "../../components/CvTemplatePicker";
import {
  PlusIcon, TrashIcon, DownloadIcon, SparkleIcon, SpinnerIcon, CheckIcon, XIcon, FileTextIcon, ChevronDownIcon
} from "../../components/icons";

const input = "focus-ring w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13.5px] text-ink outline-none transition-colors placeholder:text-faint focus:border-brand";

async function sessionToken(): Promise<string> {
  if (!supabase) return "";
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? "";
}

function move<T>(arr: T[], i: number, dir: -1 | 1): T[] {
  const j = i + dir;
  if (j < 0 || j >= arr.length) return arr;
  const copy = [...arr];
  [copy[i], copy[j]] = [copy[j], copy[i]];
  return copy;
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[11.5px] font-semibold text-muted">{label}{hint && <span className="ml-1.5 font-normal text-faint">{hint}</span>}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

function Card({ n, title, desc, children, action }: { n?: number; title: string; desc?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          {n != null && <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-bold text-white">{n}</span>}
          <div>
            <h2 className="text-[15px] font-bold text-ink">{title}</h2>
            {desc && <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{desc}</p>}
          </div>
        </div>
        {action}
      </div>
      <div className="mt-4 space-y-3">{children}</div>
    </section>
  );
}

function RowTools({ onUp, onDown, onRemove, canUp, canDown }: { onUp: () => void; onDown: () => void; onRemove: () => void; canUp: boolean; canDown: boolean }) {
  const btn = "focus-ring rounded-md p-1 text-muted transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-30";
  return (
    <div className="flex items-center gap-0.5">
      <button type="button" onClick={onUp} disabled={!canUp} className={btn} aria-label="Move up"><ChevronDownIcon size={15} className="rotate-180" /></button>
      <button type="button" onClick={onDown} disabled={!canDown} className={btn} aria-label="Move down"><ChevronDownIcon size={15} /></button>
      <button type="button" onClick={onRemove} className="focus-ring rounded-md p-1 text-danger/70 transition-colors hover:bg-danger/10 hover:text-danger" aria-label="Remove"><TrashIcon size={15} /></button>
    </div>
  );
}

function TagField({ value, onChange, placeholder }: { value: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [draft, setDraft] = useState("");
  const add = (raw: string) => {
    const t = raw.trim().replace(/,$/, "").trim();
    if (t && !value.some((v) => v.toLowerCase() === t.toLowerCase())) onChange([...value, t]);
    setDraft("");
  };
  return (
    <div className={`${input} flex flex-wrap items-center gap-1.5 !py-2`}>
      {value.map((tg) => (
        <span key={tg} className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-0.5 text-[12px] font-medium text-ink">
          {tg}
          <button type="button" onClick={() => onChange(value.filter((x) => x !== tg))} className="text-faint hover:text-ink" aria-label={`Remove ${tg}`}><XIcon size={11} /></button>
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
        className="min-w-[8ch] flex-1 bg-transparent py-0.5 text-[13.5px] text-ink outline-none placeholder:text-faint"
      />
    </div>
  );
}

function completeness(cv: CV): { pct: number; next: string | null } {
  const checks: Array<[boolean, string]> = [
    [!!cv.fullName.trim(), "Add your name"],
    [!!cv.email.trim(), "Add your email"],
    [!!cv.headline.trim(), "Add a headline"],
    [!!cv.summary.trim(), "Write a summary"],
    [cv.experience.some((e) => e.title && e.bullets.some(Boolean)), "Add experience with highlights"],
    [cv.education.some((e) => e.degree), "Add your education"],
    [cv.skills.length >= 3, "Add at least 3 skills"]
  ];
  const done = checks.filter(([ok]) => ok).length;
  const next = checks.find(([ok]) => !ok)?.[1] ?? null;
  return { pct: Math.round((done / checks.length) * 100), next };
}

export default function CVPage() {
  const { user, ready } = useAuth();
  const member = useMembership();
  const { profile } = useProfile();
  const { cv, save, loaded } = useCV();
  const [form, setForm] = useState<CV | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [downloading, setDownloading] = useState(false);
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [aiErr, setAiErr] = useState<string | null>(null);
  const [signInOpen, setSignInOpen] = useState(false);
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const firstSave = useRef(true);

  useEffect(() => {
    if (!user || !loaded || form) return;
    setForm(cv ?? prefillFromProfile(profile, user.email ?? ""));
  }, [user, loaded, cv, profile, form]);

  // Debounced auto-save.
  useEffect(() => {
    if (!form || !user) return;
    if (firstSave.current) { firstSave.current = false; return; }
    setStatus("saving");
    const id = window.setTimeout(async () => {
      await save(form);
      setStatus("saved");
    }, 800);
    return () => window.clearTimeout(id);
  }, [form, user, save]);

  const LoadingShell = (
    <div className="flex min-h-screen flex-col"><PageHeader />
      <div className="flex flex-1 items-center justify-center gap-2 text-[13px] text-muted"><SpinnerIcon size={16} className="animate-spin" /> Loading…</div>
    </div>
  );
  if (!ready || (user && !member.ready)) return LoadingShell;

  if (user && member.locked) {
    return (
      <div className="flex min-h-screen flex-col bg-bg">
        <PageHeader />
        <UpgradeGate title="The CV builder is part of the subscription" body="Build an ATS-friendly CV from 8 templates, get AI writing help, and download it as a PDF. Available on any paid plan." />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col bg-bg">
        <PageHeader />
        <main className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-[14px] bg-surface-2 text-ink"><FileTextIcon size={26} /></div>
          <h1 className="mt-5 text-[20px] font-extrabold tracking-[-0.02em] text-ink">Build your ATS-friendly CV</h1>
          <p className="mt-2 max-w-[44ch] text-pretty text-[13.5px] leading-6 text-muted">
            Create a free account to build, save, and download your CV — with AI writing help and your profile pre-filled.
          </p>
          <button onClick={() => setSignInOpen(true)} className="focus-ring mt-6 inline-flex items-center justify-center rounded-[10px] bg-brand px-6 py-3 text-[14.5px] font-bold text-brand-contrast transition-colors hover:bg-brand-hover">
            Create account / Sign in
          </button>
          <p className="mt-2.5 text-[12px] text-faint">Free — takes a few seconds.</p>
        </main>
        <SignInModal open={signInOpen} onClose={() => setSignInOpen(false)} />
      </div>
    );
  }
  if (!form) return LoadingShell;

  const set = <K extends keyof CV>(k: K, v: CV[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const updExp = (id: string, patch: Partial<CVExperience>) => set("experience", form.experience.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  const updEdu = (id: string, patch: Partial<CVEducation>) => set("education", form.education.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  const updProj = (id: string, patch: Partial<CVProject>) => set("projects", form.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  const doDownload = async () => {
    setDownloading(true);
    try {
      const { downloadCV } = await import("../../lib/cvPdf");
      await downloadCV(form);
      void track("cv_download", { template: form.template });
    } catch { setAiErr("Couldn’t generate the PDF. Please try again."); }
    setDownloading(false);
  };

  const aiSummary = async () => {
    setAiBusy("summary"); setAiErr(null);
    try {
      const res = await fetch("/api/ai/cv-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await sessionToken()}` },
        body: JSON.stringify({ task: "summary", headline: form.headline, years: profile?.yearsExperience, skills: form.skills, experienceTitles: form.experience.map((e) => e.title).filter(Boolean) })
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "AI failed");
      set("summary", j.text || "");
    } catch (e) { setAiErr(e instanceof Error ? e.message : "AI failed"); }
    setAiBusy(null);
  };

  const aiBullets = async (exp: CVExperience) => {
    setAiBusy(exp.id); setAiErr(null);
    try {
      const res = await fetch("/api/ai/cv-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await sessionToken()}` },
        body: JSON.stringify({ task: "bullets", role: exp.title, company: exp.company, text: exp.bullets.join("\n") })
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "AI failed");
      if (Array.isArray(j.bullets) && j.bullets.length) updExp(exp.id, { bullets: j.bullets });
    } catch (e) { setAiErr(e instanceof Error ? e.message : "AI failed"); }
    setAiBusy(null);
  };

  const comp = completeness(form);

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <PageHeader />

      {/* Action bar */}
      <div className="sticky top-[76px] z-20 border-y border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[1400px] flex-wrap items-center gap-2 px-4 py-2.5 sm:px-6">
          <h1 className="text-[15px] font-extrabold tracking-[-0.01em] text-ink">CV Builder</h1>
          <span className="inline-flex items-center gap-1 text-[12px] text-muted">
            {status === "saving" ? <><SpinnerIcon size={12} className="animate-spin" /> Saving…</> : status === "saved" ? <><CheckIcon size={13} className="text-success" /> Saved</> : null}
          </span>

          {/* mobile edit/preview toggle */}
          <div className="ml-auto flex items-center gap-2">
            <div className="flex rounded-lg border border-line p-0.5 lg:hidden">
              {(["edit", "preview"] as const).map((v) => (
                <button key={v} onClick={() => setMobileView(v)} className={`rounded-md px-2.5 py-1 text-[12px] font-semibold capitalize ${mobileView === v ? "bg-ink text-white" : "text-muted"}`}>{v}</button>
              ))}
            </div>
            <button onClick={doDownload} disabled={downloading} className="focus-ring inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-[12.5px] font-bold text-brand-contrast hover:bg-brand-hover disabled:opacity-60">
              {downloading ? <SpinnerIcon size={14} className="animate-spin" /> : <DownloadIcon size={14} />} Download PDF
            </button>
          </div>
        </div>
      </div>

      <main className="mx-auto grid w-full max-w-[1400px] flex-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-2">
        {/* Editor */}
        <div className={`min-w-0 space-y-4 ${mobileView === "preview" ? "hidden lg:block" : ""}`}>
          {aiErr && <div className="rounded-lg bg-danger/10 px-3 py-2 text-[12.5px] text-danger">{aiErr}</div>}

          {/* completeness */}
          <div className="rounded-2xl border border-line bg-surface p-4">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-bold text-ink">CV completeness</span>
              <span className="text-[12.5px] font-bold text-brand-ink">{comp.pct}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${comp.pct}%` }} />
            </div>
            {comp.next && <p className="mt-2 text-[12px] text-muted">Next: <span className="font-semibold text-ink">{comp.next}</span></p>}
          </div>

          <Card title="Choose a template" desc="Pick a design — switch anytime, your content stays.">
            {/* A new template brings its own palette, so custom colours start fresh. */}
            <CvTemplatePicker value={form.template} onChange={(t) => setForm((f) => (f ? { ...f, template: t, colors: {} } : f))} />
          </Card>

          <Card n={1} title="Contact">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Full name"><input className={input} value={form.fullName} onChange={(e) => set("fullName", e.target.value)} placeholder="Your name" /></Field>
              <Field label="Headline"><input className={input} value={form.headline} onChange={(e) => set("headline", e.target.value)} placeholder="e.g. Frontend Developer" /></Field>
              <Field label="Email"><input className={input} value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="you@example.com" /></Field>
              <Field label="Phone"><input className={input} value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+880…" /></Field>
              <Field label="Location"><input className={input} value={form.location} onChange={(e) => set("location", e.target.value)} placeholder="City, Country" /></Field>
              <Field label="Website" hint="optional"><input className={input} value={form.website} onChange={(e) => set("website", e.target.value)} placeholder="portfolio.com" /></Field>
              <Field label="LinkedIn" hint="optional"><input className={input} value={form.linkedin} onChange={(e) => set("linkedin", e.target.value)} placeholder="linkedin.com/in/…" /></Field>
            </div>
          </Card>

          <Card n={2} title="Summary" desc="2–3 sentences on who you are and what you do."
            action={
              <button onClick={aiSummary} disabled={aiBusy === "summary"} className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-brand/30 bg-brand-soft px-2.5 py-1.5 text-[12px] font-semibold text-brand-ink hover:bg-brand-soft/70 disabled:opacity-60">
                {aiBusy === "summary" ? <SpinnerIcon size={13} className="animate-spin" /> : <SparkleIcon size={13} />} Write with AI
              </button>
            }>
            <textarea className={`${input} min-h-[90px]`} value={form.summary} onChange={(e) => set("summary", e.target.value)} placeholder="Experienced … with a focus on …" />
          </Card>

          <Card n={3} title="Experience" desc="Most recent first. Reorder with the arrows." action={
            <button onClick={() => set("experience", [...form.experience, newExperience()])} className="focus-ring inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-[12px] font-semibold text-ink hover:bg-surface-2"><PlusIcon size={13} /> Add</button>
          }>
            {form.experience.length === 0 && <p className="rounded-lg bg-surface-2 px-3 py-2.5 text-[12.5px] text-muted">No experience yet — add your most recent role first.</p>}
            {form.experience.map((e, i) => (
              <div key={e.id} className="rounded-xl border border-line p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-[11.5px] font-bold uppercase tracking-wide text-faint">Role {i + 1}</span>
                  <RowTools canUp={i > 0} canDown={i < form.experience.length - 1} onUp={() => set("experience", move(form.experience, i, -1))} onDown={() => set("experience", move(form.experience, i, 1))} onRemove={() => set("experience", form.experience.filter((x) => x.id !== e.id))} />
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input className={input} value={e.title} onChange={(ev) => updExp(e.id, { title: ev.target.value })} placeholder="Job title" />
                  <input className={input} value={e.company} onChange={(ev) => updExp(e.id, { company: ev.target.value })} placeholder="Company" />
                  <input className={input} value={e.location} onChange={(ev) => updExp(e.id, { location: ev.target.value })} placeholder="Location" />
                  <div className="flex items-center gap-2">
                    <input className={input} value={e.start} onChange={(ev) => updExp(e.id, { start: ev.target.value })} placeholder="Start (Jan 2023)" />
                    <input className={input} value={e.end} onChange={(ev) => updExp(e.id, { end: ev.target.value })} placeholder="End" disabled={e.current} />
                  </div>
                </div>
                <label className="mt-2 flex items-center gap-2 text-[12.5px] text-muted">
                  <input type="checkbox" checked={e.current} onChange={(ev) => updExp(e.id, { current: ev.target.checked })} className="h-4 w-4 rounded border-line accent-brand" /> I currently work here
                </label>
                <div className="mt-2.5 flex items-center justify-between">
                  <span className="text-[11.5px] font-semibold text-muted">Highlights <span className="font-normal text-faint">— one achievement per line</span></span>
                  <button onClick={() => aiBullets(e)} disabled={aiBusy === e.id} className="focus-ring inline-flex items-center gap-1 rounded-md border border-brand/30 bg-brand-soft px-2 py-1 text-[11.5px] font-semibold text-brand-ink hover:bg-brand-soft/70 disabled:opacity-60">
                    {aiBusy === e.id ? <SpinnerIcon size={12} className="animate-spin" /> : <SparkleIcon size={12} />} Improve with AI
                  </button>
                </div>
                <textarea className={`${input} mt-1.5 min-h-[72px]`} value={e.bullets.join("\n")} onChange={(ev) => updExp(e.id, { bullets: ev.target.value.split("\n") })} placeholder={"Led a team of 4 to ship …\nImproved page load by 40%\nBuilt …"} />
              </div>
            ))}
          </Card>

          <Card n={4} title="Education" action={
            <button onClick={() => set("education", [...form.education, newEducation()])} className="focus-ring inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-[12px] font-semibold text-ink hover:bg-surface-2"><PlusIcon size={13} /> Add</button>
          }>
            {form.education.length === 0 && <p className="rounded-lg bg-surface-2 px-3 py-2.5 text-[12.5px] text-muted">Add your highest or most relevant qualification.</p>}
            {form.education.map((e, i) => (
              <div key={e.id} className="rounded-xl border border-line p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-[11.5px] font-bold uppercase tracking-wide text-faint">Education {i + 1}</span>
                  <RowTools canUp={i > 0} canDown={i < form.education.length - 1} onUp={() => set("education", move(form.education, i, -1))} onDown={() => set("education", move(form.education, i, 1))} onRemove={() => set("education", form.education.filter((x) => x.id !== e.id))} />
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input className={input} value={e.degree} onChange={(ev) => updEdu(e.id, { degree: ev.target.value })} placeholder="Degree / qualification" />
                  <input className={input} value={e.school} onChange={(ev) => updEdu(e.id, { school: ev.target.value })} placeholder="Institution" />
                  <input className={input} value={e.location} onChange={(ev) => updEdu(e.id, { location: ev.target.value })} placeholder="Location" />
                  <div className="flex items-center gap-2">
                    <input className={input} value={e.start} onChange={(ev) => updEdu(e.id, { start: ev.target.value })} placeholder="Start" />
                    <input className={input} value={e.end} onChange={(ev) => updEdu(e.id, { end: ev.target.value })} placeholder="End" />
                  </div>
                </div>
                <input className={`${input} mt-2.5`} value={e.details} onChange={(ev) => updEdu(e.id, { details: ev.target.value })} placeholder="Result / notes (optional)" />
              </div>
            ))}
          </Card>

          <Card n={5} title="Skills" desc="Add the skills and tools you work with — these also help ATS keyword matching.">
            <TagField value={form.skills} onChange={(v) => set("skills", v)} placeholder="e.g. React, SQL, Figma — press Enter" />
          </Card>

          <Card n={6} title="Projects" desc="Optional — great for students and career switchers." action={
            <button onClick={() => set("projects", [...form.projects, newProject()])} className="focus-ring inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-[12px] font-semibold text-ink hover:bg-surface-2"><PlusIcon size={13} /> Add</button>
          }>
            {form.projects.map((p, i) => (
              <div key={p.id} className="rounded-xl border border-line p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-[11.5px] font-bold uppercase tracking-wide text-faint">Project {i + 1}</span>
                  <RowTools canUp={i > 0} canDown={i < form.projects.length - 1} onUp={() => set("projects", move(form.projects, i, -1))} onDown={() => set("projects", move(form.projects, i, 1))} onRemove={() => set("projects", form.projects.filter((x) => x.id !== p.id))} />
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input className={input} value={p.name} onChange={(ev) => updProj(p.id, { name: ev.target.value })} placeholder="Project name" />
                  <input className={input} value={p.link} onChange={(ev) => updProj(p.id, { link: ev.target.value })} placeholder="Link (optional)" />
                </div>
                <textarea className={`${input} mt-2.5 min-h-[56px]`} value={p.description} onChange={(ev) => updProj(p.id, { description: ev.target.value })} placeholder="What it does, your role, impact" />
              </div>
            ))}
          </Card>

          <Card n={7} title="Certifications" desc="Optional.">
            <TagField value={form.certifications} onChange={(v) => set("certifications", v)} placeholder="e.g. AWS Certified — press Enter" />
          </Card>
        </div>

        {/* Live preview */}
        <div className={`min-w-0 ${mobileView === "edit" ? "hidden lg:block" : ""} lg:sticky lg:top-[8.5rem] lg:h-[calc(100vh-10rem)] lg:overflow-y-auto`}>
          <div className="mb-2 flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wide text-faint">
            <CheckIcon size={13} className="text-success" /> ATS-friendly — downloads as selectable-text PDF
          </div>
          <CvColorEditor cv={form} onColors={(c) => set("colors", c)} />
        </div>
      </main>
    </div>
  );
}
