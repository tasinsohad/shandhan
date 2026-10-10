"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMembership } from "../../lib/membership";
import { useAuth } from "../../lib/auth";
import {
  useProfile, EMPTY_PROFILE, EXP_LEVELS, PROFILE_CATEGORIES, PROFILE_REGIONS, PROFILE_WORKMODES,
  type Profile, type ExpLevel
} from "../../lib/profile";
import type { WorkMode } from "../../lib/parse";
import { useSavedJobs } from "../../lib/store";
import { supabase } from "../../lib/supabase";
import { PageHeader } from "../../components/PageHeader";
import { useT } from "../../lib/i18n";
import { track } from "../../lib/track";
import { XIcon, CheckIcon, SpinnerIcon, LogOutIcon } from "../../components/icons";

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
  const { t } = useT();
  const { user, signOut } = useAuth();
  const member = useMembership();
  const { profile, save, loaded } = useProfile();
  const { saved } = useSavedJobs();
  const [form, setForm] = useState<Profile>(EMPTY_PROFILE);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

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
    void track("profile_save", { emailAlerts: form.emailAlerts });
    setDone(true);
    setTimeout(() => router.push("/"), 700);
  };

  const exportData = () => {
    const payload = { exportedAt: new Date().toISOString(), profile: profile ?? form, savedJobs: saved };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "sandhan-my-data.json"; a.click();
    URL.revokeObjectURL(url);
  };

  const deleteData = async () => {
    setDeleting(true);
    try {
      if (user && supabase) {
        const { data: u } = await supabase.auth.getUser();
        const uid = u.user?.id;
        if (uid) {
          await supabase.from("saved_jobs").delete().eq("user_id", uid);
          await supabase.from("profiles").delete().eq("user_id", uid);
          await supabase.from("cvs").delete().eq("user_id", uid);
          await supabase.from("events").delete().eq("user_id", uid);
        }
      }
      try {
        localStorage.removeItem("jobscout-profile");
        localStorage.removeItem("jobscout-saved");
      } catch {}
      await signOut();
      router.push("/");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <PageHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-10">
        <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-ink">{t("profile.title")}</h1>
        <p className="mt-2 max-w-[60ch] text-[14px] leading-relaxed text-muted">
          {t("profile.intro")} {user ? "" : t("profile.introSync")}
        </p>

        {!ready ? (
          <div className="mt-6 flex items-center justify-center gap-2 rounded-2xl border border-line bg-surface py-24 text-[13px] text-muted">
            <SpinnerIcon size={16} className="animate-spin" /> {t("profile.loading")}
          </div>
        ) : (
        <form className="mt-6 space-y-5" onSubmit={onSave}>
          <Section title={t("profile.personal")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("profile.fullName")}><input className={inputCls} value={form.fullName} onChange={(e) => set("fullName", e.target.value)} placeholder={t("profile.fullNamePh")} /></Field>
              <Field label={t("profile.location")}><input className={inputCls} value={form.location} onChange={(e) => set("location", e.target.value)} placeholder={t("profile.locationPh")} /></Field>
            </div>
          </Section>

          <Section title={t("profile.professional")} desc={t("profile.professionalDesc")}>
            <Field label={t("profile.headline")} hint={t("profile.headlineHint")}><input className={inputCls} value={form.headline} onChange={(e) => set("headline", e.target.value)} placeholder={t("profile.headlinePh")} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("profile.expLevel")}>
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
              <Field label={t("profile.years")}><input className={inputCls} value={form.yearsExperience} onChange={(e) => set("yearsExperience", e.target.value)} placeholder={t("profile.yearsPh")} inputMode="numeric" /></Field>
            </div>
            <Field label={t("profile.roles")} hint={t("profile.enterToAdd")}><TagInput value={form.desiredTitles} onChange={(v) => set("desiredTitles", v)} placeholder={t("profile.rolesPh")} /></Field>
          </Section>

          <Section title={t("profile.education")}>
            <Field label={t("profile.highestEdu")}><input className={inputCls} value={form.education} onChange={(e) => set("education", e.target.value)} placeholder={t("profile.eduPh")} /></Field>
          </Section>

          <Section title={t("profile.skills")} desc={t("profile.skillsDesc")}>
            <Field label={t("profile.skills")} hint={t("profile.enterToAdd")}><TagInput value={form.skills} onChange={(v) => set("skills", v)} placeholder={t("profile.skillsPh")} /></Field>
          </Section>

          <Section title={t("profile.prefs")} desc={t("profile.prefsDesc")}>
            <Field label={t("profile.workMode")}><ChipMulti options={PROFILE_WORKMODES} value={form.workModes} onChange={(v) => set("workModes", v as WorkMode[])} /></Field>
            <Field label={t("profile.regions")}><ChipMulti options={PROFILE_REGIONS} value={form.regions} onChange={(v) => set("regions", v)} /></Field>
            <Field label={t("profile.categories")}><ChipMulti options={PROFILE_CATEGORIES} value={form.categories} onChange={(v) => set("categories", v)} /></Field>
          </Section>

          <Section title={t("alerts.title")} desc={t("alerts.desc")}>
            {member.locked ? (
              <p className="rounded-lg bg-surface-2 px-3 py-2.5 text-[13px] text-muted">
                Email alerts are part of the subscription. <a href="/upgrade" className="font-semibold text-brand-ink hover:underline">See plans</a>
              </p>
            ) : user ? (
              <button
                type="button"
                role="switch"
                aria-checked={form.emailAlerts}
                onClick={() => set("emailAlerts", !form.emailAlerts)}
                className="focus-ring flex w-full items-center gap-3 rounded-xl border border-line bg-bg px-4 py-3 text-left transition-colors hover:bg-surface-2"
              >
                <span
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${form.emailAlerts ? "bg-brand" : "bg-line"}`}
                  aria-hidden
                >
                  <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${form.emailAlerts ? "translate-x-[22px]" : "translate-x-[2px]"}`} />
                </span>
                <span className="min-w-0 flex-1 text-[13.5px] font-medium text-ink">{t("alerts.toggle")}</span>
                <span className={`text-[12px] font-bold ${form.emailAlerts ? "text-brand-ink" : "text-faint"}`}>
                  {form.emailAlerts ? t("alerts.on") : t("alerts.off")}
                </span>
              </button>
            ) : (
              <p className="rounded-lg bg-surface-2 px-3 py-2.5 text-[13px] text-muted">{t("alerts.signInNote")}</p>
            )}
          </Section>

          <div className="sticky bottom-[84px] z-10 flex items-center gap-3 md:bottom-0 rounded-2xl border border-line bg-surface/90 p-3 backdrop-blur">
            <span className={`text-[12.5px] ${err ? "font-semibold text-danger" : "text-muted"}`}>
              {err
                ? t("profile.saveErr", { err })
                : form.skills.length || form.desiredTitles.length
                  ? t("profile.ready")
                  : t("profile.addSkills")}
            </span>
            <button disabled={busy || done} className="focus-ring ml-auto inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-[14px] font-semibold text-brand-contrast transition-colors hover:bg-brand-hover disabled:opacity-60">
              {busy ? <SpinnerIcon size={15} className="animate-spin" /> : done ? <CheckIcon size={15} /> : null}
              {done ? t("profile.saved") : t("profile.save")}
            </button>
          </div>
        </form>
        )}

        {ready && (
          <section className="mt-5 rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="text-[15px] font-bold text-ink">{t("profile.dataTitle")}</h2>
            <p className="mt-0.5 text-[13px] text-muted">
              {t("profile.dataDesc")}{" "}
              <Link href="/privacy" className="font-semibold text-brand-ink hover:underline">{t("legal.privacy")}</Link>.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={exportData}
                className="focus-ring inline-flex items-center gap-2 rounded-lg border border-line px-4 py-2 text-[13.5px] font-semibold text-ink transition-colors hover:bg-surface-2"
              >
                {t("profile.export")}
              </button>
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="focus-ring inline-flex items-center gap-2 rounded-lg border border-danger/30 px-4 py-2 text-[13.5px] font-semibold text-danger transition-colors hover:bg-danger/5"
                >
                  {t("profile.delete")}
                </button>
              ) : (
                <span className="inline-flex flex-wrap items-center gap-2">
                  <span className="text-[13px] text-muted">{t("profile.deleteConfirm")}</span>
                  <button
                    type="button"
                    onClick={deleteData}
                    disabled={deleting}
                    className="focus-ring inline-flex items-center gap-2 rounded-lg bg-danger px-4 py-2 text-[13.5px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                  >
                    {deleting ? <SpinnerIcon size={15} className="animate-spin" /> : <LogOutIcon size={15} />}
                    {deleting ? t("profile.deleting") : t("profile.confirmDelete")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="focus-ring rounded-lg px-3 py-2 text-[13.5px] font-medium text-muted transition-colors hover:text-ink"
                  >
                    {t("profile.cancel")}
                  </button>
                </span>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
