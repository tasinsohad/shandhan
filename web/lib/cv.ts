"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./auth";
import { supabase } from "./supabase";
import type { Profile } from "./profile";

export type CVExperience = { id: string; title: string; company: string; location: string; start: string; end: string; current: boolean; bullets: string[] };
export type CVEducation = { id: string; degree: string; school: string; location: string; start: string; end: string; details: string };
export type CVProject = { id: string; name: string; link: string; description: string };
export type CVTemplate = "classic" | "compact" | "modern";

export type CV = {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
  summary: string;
  experience: CVExperience[];
  education: CVEducation[];
  skills: string[];
  projects: CVProject[];
  certifications: string[];
  template: CVTemplate;
};

export const CV_TEMPLATES: { key: CVTemplate; label: string; note: string }[] = [
  { key: "classic", label: "Classic", note: "Timeless, serifed headings" },
  { key: "compact", label: "Compact", note: "Fits more on one page" },
  { key: "modern", label: "Modern", note: "Clean, teal accents" }
];

export function uid(): string {
  try { return crypto.randomUUID(); } catch { return Math.random().toString(36).slice(2); }
}

export const EMPTY_CV: CV = {
  fullName: "", headline: "", email: "", phone: "", location: "", website: "", linkedin: "",
  summary: "", experience: [], education: [], skills: [], projects: [], certifications: [],
  template: "classic"
};

export function newExperience(): CVExperience {
  return { id: uid(), title: "", company: "", location: "", start: "", end: "", current: false, bullets: [""] };
}
export function newEducation(): CVEducation {
  return { id: uid(), degree: "", school: "", location: "", start: "", end: "", details: "" };
}
export function newProject(): CVProject {
  return { id: uid(), name: "", link: "", description: "" };
}

/** Seed a CV from the user's existing profile so they don't start from scratch. */
export function prefillFromProfile(p: Profile | null, email?: string): CV {
  if (!p) return { ...EMPTY_CV, email: email ?? "" };
  const edu: CVEducation[] = p.education
    ? [{ ...newEducation(), degree: p.education }]
    : [];
  return {
    ...EMPTY_CV,
    fullName: p.fullName || "",
    headline: p.headline || (p.desiredTitles?.[0] ?? ""),
    location: p.location || "",
    email: email ?? "",
    skills: [...(p.skills ?? [])],
    education: edu
  };
}

const LOCAL_KEY = "sandhan-cv";

function readLocal(): CV | null {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    return raw ? { ...EMPTY_CV, ...JSON.parse(raw) } : null;
  } catch { return null; }
}

export function useCV() {
  const { user } = useAuth();
  const [cv, setCv] = useState<CV | null>(null);
  const [loaded, setLoaded] = useState(false);
  const cloud = Boolean(user && supabase);

  useEffect(() => {
    let active = true;
    setLoaded(false);
    (async () => {
      if (cloud && supabase) {
        const { data: u } = await supabase.auth.getUser();
        const uid = u.user?.id;
        if (!uid) { if (active) { setCv(readLocal()); setLoaded(true); } return; }
        const { data } = await supabase.from("cvs").select("data").eq("user_id", uid).maybeSingle();
        if (!active) return;
        const cloudData = (data?.data as Partial<CV> | undefined) ?? null;
        setCv(cloudData ? { ...EMPTY_CV, ...cloudData } : readLocal());
        setLoaded(true);
      } else if (active) {
        setCv(readLocal());
        setLoaded(true);
      }
    })();
    return () => { active = false; };
  }, [cloud]);

  const save = useCallback(async (next: CV): Promise<{ error?: string }> => {
    setCv(next);
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(next)); } catch {}
    if (cloud && supabase) {
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      if (!uid) return { error: "Not signed in" };
      const { error } = await supabase
        .from("cvs")
        .upsert({ user_id: uid, data: next, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
      if (error) return { error: error.message };
    }
    return {};
  }, [cloud]);

  return { cv, setCv, save, loaded, cloud };
}
