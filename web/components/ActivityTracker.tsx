"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { track } from "../lib/track";

// Fires a page_view event on every route change (and first load).
export function ActivityTracker() {
  const path = usePathname();
  useEffect(() => { track("page_view"); }, [path]);
  return null;
}
