"use client";
import { useEffect, useState } from "react";
import { useAuth } from "../../lib/auth";
import { useProfile } from "../../lib/profile";
import { supabase } from "../../lib/supabase";
import {
  useCV, prefillFromProfile, newExperience, newEducation, newProject, CV_TEMPLATES,
  type CV, type CVTemplate, type CVExperience, type CVEducation, type CVProject
} from "../../lib/cv";
import { PageHeader } from "../../components/PageHeader";
import { SignInModal } from "../../components/SignInModal";
import { CvPreview } from "../../components/CvPreview";
import { PlusIcon, TrashIcon, DownloadIcon, SparkleIcon, SpinnerIcon, CheckIcon, XIcon, FileTextIcon } from "../../components/icons";

const input = "focus-ring w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13.5px] text-ink outline-none transition-colors placeholder:text-faint focus:border-brand";

async function sessionToken(): Promise<string> {
  if (!supabase) return "";
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? "";
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[11.5px] font-semibold text-muted">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

function Card({ title, desc, children, action }: { title: string; desc?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-bold text-ink">{title}</h2>
          {desc && <p className="mt-0.5 text-[12.5px] text-muted">{desc}</p>}
        </div>
        {action}
      </div>
      <div className="mt-4 space-y-3">{children}</div>
    </section>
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

export default function CVPage() {
  const { user, ready } = useAuth();
  const { profile } = useProfile();
  const { cv, save, loaded } = useCV();
  const [form, setForm] = useState<CV | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [aiErr, setAiErr] = useState<string | null>(null);
  const [signInOpen, setSignInOpen] = useState(false);

  // Load existing CV, or seed from the profile. (Only relevant once signed in.)
  useEffect(() => {
    if (!user || !loaded || form) return;
    if (cv) setForm(cv);
    else setForm(prefillFromProfile(profile, user?.email ?? ""));
  }, [user, loaded, cv, profile, form]);

  const LoadingShell = (
    <div className="flex min-h-screen flex-col"><PageHeader />
      <div className="flex flex-1 items-center justify-center gap-2 text-[13px] text-muted"><SpinnerIcon size={16} className="animate-spin" /> Loading…</div>
    </div>
  );

  if (!ready) return LoadingShell;

  // CV builder requires an account.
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

  const doSave = async () => {
    const r = await save(form);
    setSavedMsg(r.error ? r.error : user ? "Saved to your account" : "Saved on this device");
    setTimeout(() => setSavedMsg(null), 2500);
  };

  const doDownload = async () => {
    setDownloading(true);
    try {
      const { downloadCV } = await import("../../lib/cvPdf");
      await downloadCV(form);
    } catch { setAiErr("Couldn’t generate the PDF. Please try again."); }
    setDownloading(false);
  };

  const prefill = () => setForm(prefillFromProfile(profile, user?.email ?? form.email));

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

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <PageHeader />

      {/* Action bar */}
      <div className="sticky top-16 z-20 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[1400px] flex-wrap items-center gap-2 px-4 py-2.5 sm:px-6">
          <h1 className="text-[15px] font-extrabold tracking-[-0.01em] text-ink">CV Builder</h1>
          <div className="ml-1 flex flex-wrap gap-1">
            {CV_TEMPLATES.map((tpl) => (
              <button key={tpl.key} onClick={() => set("template", tpl.key as CVTemplate)} title={tpl.note}
                className={`focus-ring rounded-full border px-3 py-1 text-[12.5px] font-medium transition-colors ${form.template === tpl.key ? "border-brand bg-brand text-brand-contrast" : "border-line text-muted hover:text-ink"}`}>
                {tpl.label}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-2">
            {savedMsg && <span className="text-[12px] font-medium text-success">{savedMsg}</span>}
            <button onClick={prefill} className="focus-ring hidden rounded-lg border border-line px-3 py-1.5 text-[12.5px] font-semibold text-ink hover:bg-surface-2 sm:inline">From profile</button>
            <button onClick={doSave} className="focus-ring rounded-lg border border-line px-3 py-1.5 text-[12.5px] font-semibold text-ink hover:bg-surface-2">Save</button>
            <button onClick={doDownload} disabled={downloading} className="focus-ring inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-[12.5px] font-bold text-brand-contrast hover:bg-brand-hover disabled:opacity-60">
              {downloading ? <SpinnerIcon size={14} className="animate-spin" /> : <DownloadIcon size={14} />} PDF
            </button>
          </div>
        </div>
      </div>

      <main className="mx-auto grid w-full max-w-[1400px] flex-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-2">
        {/* Editor */}
        <div className="space-y-4">
          {aiErr && (
            <div className="rounded-lg bg-danger/10 px-3 py-2 text-[12.5px] text-danger">{aiErr}</div>
          )}

          <Card title="Contact">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Full name"><input className={input} value={form.fullName} onChange={(e) => set("fullName", e.target.value)} placeholder="Your name" /></Field>
              <Field label="Headline"><input className={input} value={form.headline} onChange={(e) => set("headline", e.target.value)} placeholder="e.g. Frontend Developer" /></Field>
              <Field label="Email"><input className={input} value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="you@example.com" /></Field>
              <Field label="Phone"><input className={input} value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+880…" /></Field>
              <Field label="Location"><input className={input} value={form.location} onChange={(e) => set("location", e.target.value)} placeholder="City, Country" /></Field>
              <Field label="Website"><input className={input} value={form.website} onChange={(e) => set("website", e.target.value)} placeholder="portfolio.com" /></Field>
              <Field label="LinkedIn"><input className={input} value={form.linkedin} onChange={(e) => set("linkedin", e.target.value)} placeholder="linkedin.com/in/…" /></Field>
            </div>
          </Card>

          <Card title="Summary" desc="2–3 sentences on who you are and what you do."
            action={
              <button onClick={aiSummary} disabled={aiBusy === "summary"} className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-brand/30 bg-brand-soft px-2.5 py-1.5 text-[12px] font-semibold text-brand-ink hover:bg-brand-soft/70 disabled:opacity-60">
                {aiBusy === "summary" ? <SpinnerIcon size={13} className="animate-spin" /> : <SparkleIcon size={13} />} Write with AI
              </button>
            }>
            <textarea className={`${input} min-h-[90px]`} value={form.summary} onChange={(e) => set("summary", e.target.value)} placeholder="Experienced … with a focus on …" />
          </Card>

          <Card title="Experience" action={
            <button onClick={() => set("experience", [...form.experience, newExperience()])} className="focus-ring inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-[12px] font-semibold text-ink hover:bg-surface-2"><PlusIcon size={13} /> Add</button>
          }>
            {form.experience.length === 0 && <p className="text-[12.5px] text-faint">No experience added yet.</p>}
            {form.experience.map((e) => (
              <div key={e.id} className="rounded-xl border border-line p-3.5">
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input className={input} value={e.title} onChange={(ev) => updExp(e.id, { title: ev.target.value })} placeholder="Job title" />
                  <input className={input} value={e.company} onChange={(ev) => updExp(e.id, { company: ev.target.value })} placeholder="Company" />
                  <input className={input} value={e.location} onChange={(ev) => updExp(e.id, { location: ev.target.value })} placeholder="Location" />
                  <div className="flex items-center gap-2">
                    <input className={input} value={e.start} onChange={(ev) => updExp(e.id, { start: ev.target.value })} placeholder="Start (e.g. Jan 2023)" />
                    <input className={input} value={e.end} onChange={(ev) => updExp(e.id, { end: ev.target.value })} placeholder="End" disabled={e.current} />
                  </div>
                </div>
                <label className="mt-2 flex items-center gap-2 text-[12.5px] text-muted">
                  <input type="checkbox" checked={e.current} onChange={(ev) => updExp(e.id, { current: ev.target.checked })} className="h-4 w-4 rounded border-line accent-brand" /> I currently work here
                </label>
                <div className="mt-2.5 flex items-center justify-between">
                  <span className="text-[11.5px] font-semibold text-muted">Highlights (one per line)</span>
                  <button onClick={() => aiBullets(e)} disabled={aiBusy === e.id} className="focus-ring inline-flex items-center gap-1 rounded-md border border-brand/30 bg-brand-soft px-2 py-1 text-[11.5px] font-semibold text-brand-ink hover:bg-brand-soft/70 disabled:opacity-60">
                    {aiBusy === e.id ? <SpinnerIcon size={12} className="animate-spin" /> : <SparkleIcon size={12} />} Improve with AI
                  </button>
                </div>
                <textarea className={`${input} mt-1.5 min-h-[72px]`} value={e.bullets.join("\n")} onChange={(ev) => updExp(e.id, { bullets: ev.target.value.split("\n") })} placeholder={"Led …\nBuilt …\nImproved … by X%"} />
                <button onClick={() => set("experience", form.experience.filter((x) => x.id !== e.id))} className="focus-ring mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-danger hover:underline"><TrashIcon size={13} /> Remove</button>
              </div>
            ))}
          </Card>

          <Card title="Education" action={
            <button onClick={() => set("education", [...form.education, newEducation()])} className="focus-ring inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-[12px] font-semibold text-ink hover:bg-surface-2"><PlusIcon size={13} /> Add</button>
          }>
            {form.education.length === 0 && <p className="text-[12.5px] text-faint">No education added yet.</p>}
            {form.education.map((e) => (
              <div key={e.id} className="rounded-xl border border-line p-3.5">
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
                <button onClick={() => set("education", form.education.filter((x) => x.id !== e.id))} className="focus-ring mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-danger hover:underline"><TrashIcon size={13} /> Remove</button>
              </div>
            ))}
          </Card>

          <Card title="Skills" desc="Add the skills and tools you work with.">
            <TagField value={form.skills} onChange={(v) => set("skills", v)} placeholder="e.g. React, SQL, Figma — press Enter" />
          </Card>

          <Card title="Projects" action={
            <button onClick={() => set("projects", [...form.projects, newProject()])} className="focus-ring inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-[12px] font-semibold text-ink hover:bg-surface-2"><PlusIcon size={13} /> Add</button>
          }>
            {form.projects.length === 0 && <p className="text-[12.5px] text-faint">No projects added.</p>}
            {form.projects.map((p) => (
              <div key={p.id} className="rounded-xl border border-line p-3.5">
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input className={input} value={p.name} onChange={(ev) => updProj(p.id, { name: ev.target.value })} placeholder="Project name" />
                  <input className={input} value={p.link} onChange={(ev) => updProj(p.id, { link: ev.target.value })} placeholder="Link (optional)" />
                </div>
                <textarea className={`${input} mt-2.5 min-h-[56px]`} value={p.description} onChange={(ev) => updProj(p.id, { description: ev.target.value })} placeholder="What it does, your role, impact" />
                <button onClick={() => set("projects", form.projects.filter((x) => x.id !== p.id))} className="focus-ring mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-danger hover:underline"><TrashIcon size={13} /> Remove</button>
              </div>
            ))}
          </Card>

          <Card title="Certifications">
            <TagField value={form.certifications} onChange={(v) => set("certifications", v)} placeholder="e.g. AWS Certified — press Enter" />
          </Card>
        </div>

        {/* Live preview */}
        <div className="lg:sticky lg:top-[7.5rem] lg:h-[calc(100vh-9rem)] lg:overflow-y-auto">
          <div className="mb-2 flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wide text-faint">
            <CheckIcon size={13} className="text-success" /> ATS-friendly preview — downloads as selectable-text PDF
          </div>
          <CvPreview cv={form} />
        </div>
      </main>
    </div>
  );
}
