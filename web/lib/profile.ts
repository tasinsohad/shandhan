"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./auth";
import { supabase } from "./supabase";
import type { WorkMode } from "./parse";

export type ExpLevel = "" | "Intern" | "Entry" | "Mid" | "Senior" | "Lead";

export type Profile = {
  fullName: string;
  location: string;
  // professional
  headline: string;       // current or target title, e.g. "Frontend Developer"
  experienceLevel: ExpLevel;
  yearsExperience: string;
  // education
  education: string;      // e.g. "BSc in CSE — University of Chittagong"
  // matching inputs
  skills: string[];
  desiredTitles: string[];
  categories: string[];
  workModes: WorkMode[];
  regions: string[];
  // notifications
  emailAlerts: boolean;   // email me when a new job/circular matches this profile
};

export const EMPTY_PROFILE: Profile = {
  fullName: "", location: "", headline: "", experienceLevel: "", yearsExperience: "",
  education: "", skills: [], desiredTitles: [], categories: [], workModes: [], regions: [],
  emailAlerts: false
};

export const EXP_LEVELS: ExpLevel[] = ["Intern", "Entry", "Mid", "Senior", "Lead"];
export const PROFILE_CATEGORIES = [
  "Software Engineering", "AI & Automation", "Data & Analytics", "DevOps & Cloud", "Design",
  "Product", "Marketing", "Sales", "Customer Support", "Operations & HR", "Finance & Legal", "General"
];
export const PROFILE_REGIONS = ["Bangladesh", "Philippines", "USA", "Canada", "EU", "Australia", "Remote", "Other"];
export const PROFILE_WORKMODES: WorkMode[] = ["Remote", "Hybrid", "Onsite"];

/** A profile is "complete" enough to compute matches once it has some skills. */
export function isProfileComplete(p: Profile | null): boolean {
  return !!p && (p.skills.length > 0 || p.desiredTitles.length > 0);
}

const LOCAL_KEY = "jobscout-profile";

function readLocal(): Profile | null {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    return raw ? { ...EMPTY_PROFILE, ...JSON.parse(raw) } : null;
  } catch {
    return null;
  }
}

export function useProfile() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loaded, setLoaded] = useState(false);
  const cloud = Boolean(user && supabase);

  useEffect(() => {
    let active = true;
    setLoaded(false);
    (async () => {
      if (cloud && supabase) {
        const { data: u } = await supabase.auth.getUser();
        const uid = u.user?.id;
        if (!uid) { if (active) { setProfile(null); setLoaded(true); } return; }
        const { data } = await supabase.from("profiles").select("data").eq("user_id", uid).maybeSingle();
        if (!active) return;
        // adopt any local draft on first cloud load
        const local = readLocal();
        const cloudData = (data?.data as Partial<Profile> | undefined) ?? null;
        setProfile(cloudData ? { ...EMPTY_PROFILE, ...cloudData } : local);
        setLoaded(true);
      } else if (active) {
        setProfile(readLocal());
        setLoaded(true);
      }
    })();
    return () => { active = false; };
  }, [cloud]);

  const save = useCallback(async (p: Profile): Promise<{ error?: string }> => {
    setProfile(p);
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(p)); } catch {}
    if (cloud && supabase) {
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      if (!uid) return { error: "Not signed in" };
      const { error } = await supabase
        .from("profiles")
        .upsert({ user_id: uid, data: p, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
      if (error) return { error: error.message };
    }
    return {};
  }, [cloud]);

  return { profile, save, loaded, complete: isProfileComplete(profile) };
}
