"use client";
import { useCallback, useEffect, useState } from "react";
import type { Job } from "./parse";
import { useAuth } from "./auth";
import { supabase } from "./supabase";

const KEY = "jobscout-saved";

function readLocal(): Job[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Job[]) : [];
  } catch {
    return [];
  }
}
function writeLocal(next: Job[]) {
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
}

/** Saved jobs: synced to Supabase (per user) when signed in, otherwise kept in
 *  localStorage. On first sign-in, any local saves are migrated to the cloud. */
export function useSavedJobs() {
  const { user } = useAuth();
  const [saved, setSaved] = useState<Job[]>([]);
  const cloud = Boolean(user && supabase);

  useEffect(() => {
    let active = true;
    (async () => {
      if (cloud && supabase) {
        const { data: u } = await supabase.auth.getUser();
        const uid = u.user?.id;
        if (!uid) return;
        // migrate any local saves into the cloud once
        const local = readLocal();
        if (local.length) {
          await supabase
            .from("saved_jobs")
            .upsert(local.map((j) => ({ user_id: uid, job_id: j.id, job: j })), { onConflict: "user_id,job_id" });
          writeLocal([]);
        }
        const { data } = await supabase
          .from("saved_jobs")
          .select("job")
          .order("created_at", { ascending: false });
        if (active) setSaved((data ?? []).map((r: { job: Job }) => r.job));
      } else if (active) {
        setSaved(readLocal());
      }
    })();
    return () => { active = false; };
  }, [cloud]);

  const toggle = useCallback(
    (job: Job) => {
      setSaved((prev) => {
        const exists = prev.some((j) => j.id === job.id);
        const next = exists ? prev.filter((j) => j.id !== job.id) : [job, ...prev];
        if (cloud && supabase) {
          (async () => {
            const { data: u } = await supabase.auth.getUser();
            const uid = u.user?.id;
            if (!uid) return;
            if (exists) {
              await supabase.from("saved_jobs").delete().eq("user_id", uid).eq("job_id", job.id);
            } else {
              await supabase.from("saved_jobs").insert({ user_id: uid, job_id: job.id, job });
            }
          })();
        } else {
          writeLocal(next);
        }
        return next;
      });
    },
    [cloud]
  );

  const isSaved = useCallback((id: string) => saved.some((j) => j.id === id), [saved]);

  return { saved, toggle, isSaved };
}
