"use client";
import { useCallback, useEffect, useState } from "react";
import type { Job } from "./parse";

const KEY = "jobscout-saved";

export function useSavedJobs() {
  const [saved, setSaved] = useState<Job[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setSaved(JSON.parse(raw));
    } catch {}
  }, []);

  const persist = (next: Job[]) => {
    setSaved(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
  };

  const toggle = useCallback(
    (job: Job) => {
      setSaved((prev) => {
        const exists = prev.some((j) => j.id === job.id);
        const next = exists ? prev.filter((j) => j.id !== job.id) : [job, ...prev];
        try {
          localStorage.setItem(KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    []
  );

  const isSaved = useCallback((id: string) => saved.some((j) => j.id === id), [saved]);

  return { saved, toggle, isSaved };
}
