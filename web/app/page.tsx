"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../lib/auth";
import { useT } from "../lib/i18n";
import { searchJobsProgressive, SOURCE_NAMES, BD_VERSION_SOURCES, PH_VERSION_SOURCES, type SourceStatus } from "../lib/sources";
import type { Job } from "../lib/parse";
import { queryRelevance } from "../lib/parse";
import { useSavedJobs } from "../lib/store";
import { useProfile } from "../lib/profile";
import { matchJob, jobLevel, JOB_LEVELS, type MatchResult } from "../lib/match";
import { supabase } from "../lib/supabase";
import { track } from "../lib/track";
import { authHeader, useMembership } from "../lib/membership";
import { FREE_RESULTS, FREE_SEARCHES_PER_DAY } from "../lib/region";

import { Header } from "../components/Header";
import { Hero } from "../components/Hero";
import { SearchForm } from "../components/SearchForm";
import { Filters } from "../components/Filters";
import { JobCard } from "../components/JobCard";
import { JobDetail } from "../components/JobDetail";
import { SourceBar } from "../components/SourceBar";
import { SignInModal } from "../components/SignInModal";
import { FreePlanBar, LockedResults } from "../components/UpgradeGate";
import { JobListSkeleton, DetailSkeleton } from "../components/Skeletons";
import { LogoMark } from "../components/Logo";
import { AlertIcon, BookmarkIcon, SearchIcon, SlidersIcon, XIcon } from "../components/icons";

const REGIONS = ["All", "Bangladesh", "Philippines", "USA", "Canada", "EU", "Australia", "Remote", "Other"];
const CATEGORIES = ["All", "Software Engineering", "AI & Automation", "Data & Analytics", "DevOps & Cloud", "Design", "Product", "Marketing", "Sales", "Customer Support", "Operations & HR", "Finance & Legal", "General"];
const SOURCES = ["All", ...SOURCE_NAMES];
const LEVELS = ["All", ...JOB_LEVELS];
const WORKMODES = ["All", "Remote", "Hybrid", "Onsite"];
const PAGE_SIZE = 40; // how many result cards to render per scroll batch

type Sort = "relevance" | "newest" | "match";

/** Hand a completed search's results to the server so it can email every
 *  opted-in user whose profile matches. Signed-in callers only (the token gates
 *  the fan-out); best-effort and never blocks the UI. */
async function ingestForAlerts(jobs: Job[]): Promise<void> {
  try {
    if (!supabase || jobs.length === 0) return;
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    const payload = jobs.slice(0, 400).map((j) => ({
      id: j.id, title: j.title, company: j.company, location: j.location, region: j.region,
      category: j.category, workMode: j.workMode, tech_tags: j.tech_tags, salary: j.salary,
      posted: j.posted, ts: j.ts, source: j.source, apply_link: j.apply_link, snippet: j.snippet
    }));
    await fetch("/api/alerts/ingest", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ jobs: payload }),
      keepalive: true
    });
  } catch { /* best-effort: alerts never affect the search UX */ }
}

function countBy(jobs: Job[], key: "region" | "category" | "source" | "workMode"): Record<string, number> {
  const m: Record<string, number> = {};
  for (const j of jobs) m[j[key]] = (m[j[key]] ?? 0) + 1;
  return m;
}
function withAll(counts: Record<string, number>, total: number): Record<string, number> {
  return { All: total, ...counts };
}

/** Round-robin by source so the default feed mixes all boards instead of
 *  showing one source's whole batch first. */
function interleaveBySource(jobs: Job[]): Job[] {
  const groups = new Map<string, Job[]>();
  for (const j of jobs) {
    const g = groups.get(j.source);
    if (g) g.push(j);
    else groups.set(j.source, [j]);
  }
  const lists = Array.from(groups.values());
  const out: Job[] = [];
  for (let i = 0; out.length < jobs.length; i++) {
    let pushed = false;
    for (const l of lists) if (i < l.length) { out.push(l[i]); pushed = true; }
    if (!pushed) break;
  }
  return out;
}

function Inner() {
  const [what, setWhat] = useState("");
  const [where, setWhere] = useState("");
  const [region, setRegion] = useState("All");
  const [category, setCategory] = useState("All");
  const [source, setSource] = useState("All");
  const [mode, setMode] = useState("All");
  const [level, setLevel] = useState("All");
  const [sort, setSort] = useState<Sort>("relevance");
  const [activeQuery, setActiveQuery] = useState("");

  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(false);
  const [collecting, setCollecting] = useState(false);
  const [statuses, setStatuses] = useState<SourceStatus[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showSaved, setShowSaved] = useState(false);
  const [userSearched, setUserSearched] = useState(false);
  const [started, setStarted] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [mobileFilters, setMobileFilters] = useState(false);

  const { saved, toggle, isSaved } = useSavedJobs();
  const { user } = useAuth();
  const { t } = useT();
  const { profile, complete: profileComplete } = useProfile();
  const member = useMembership();
  // Each version searches the boards of its own country plus the international + remote ones.
  const sourceNames = member.isPH ? PH_VERSION_SOURCES : BD_VERSION_SOURCES;
  const abortRef = useRef<AbortController | null>(null);
  const [shown, setShown] = useState(PAGE_SIZE);
  const listRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const run = useCallback(async (q: string) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true); setCollecting(false);
    setStatuses([]); setElapsed(0); setStarted(true); setSelectedId(null); setActiveQuery(q.trim());
    const t0 = Date.now();
    const timer = window.setInterval(() => setElapsed((Date.now() - t0) / 1000), 200);
    let latest: Job[] = [];
    try {
      await searchJobsProgressive(q, (u) => {
        if (ctrl.signal.aborted) return;
        latest = u.jobs;
        setJobs([...u.jobs]);
        setStatuses(u.statuses);
        if (u.background) { setLoading(false); setCollecting(true); }
        if (u.jobs.length > 0) setSelectedId((prev) => prev ?? u.jobs[0].id);
      }, ctrl.signal, member.isPH ? PH_VERSION_SOURCES : BD_VERSION_SOURCES);
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") {
        setStatuses([{ name: "Search", state: "failed", count: 0, error: e instanceof Error ? e.message : "Search failed" }]);
      }
    } finally {
      window.clearInterval(timer);
      setElapsed((Date.now() - t0) / 1000);
      setLoading(false); setCollecting(false);
      // Feed the fresh results to profile-matched email alerts (signed-in only;
      // matches against every opted-in user, server-side). Best-effort.
      if (!ctrl.signal.aborted) void ingestForAlerts(latest);
    }
  }, [member.isPH]);

  const stop = () => abortRef.current?.abort();

  const doSearch = useCallback(async (q: string) => {
    // Paid version: an account is required, and the server decides whether
    // this search is allowed (subscribers always; free accounts 3 a day).
    if (member.isPH) {
      if (!user) { setSignInOpen(true); return; }
      try {
        const res = await fetch("/api/search/start", { method: "POST", headers: await authHeader() });
        const j = await res.json();
        if (typeof j.searchesLeft === "number") member.setSearchesLeft(j.searchesLeft);
        if (!j.allowed) {
          if (j.reason === "signin") setSignInOpen(true);
          return;
        }
      } catch { return; }
    }
    setUserSearched(true); setShowSaved(false); setMobileFilters(false);
    void track("search", { q: q.trim().slice(0, 100) });
    run(q);
  }, [run, member, user]);

  const onExample = useCallback((q: string) => { setWhat(q); doSearch(q); }, [doSearch]);

  const showSearchHome = useCallback(() => { setShowSaved(false); setSheetOpen(false); }, []);

  // No preload — jobs load only when the user searches.
  useEffect(() => () => abortRef.current?.abort(), []);

  // Saved view is for signed-in users only — leave it if they sign out.
  useEffect(() => { if (!user && showSaved) setShowSaved(false); }, [user, showSaved]);

  // Open the saved view when linked here as /?saved=1 (from the account menu
  // on other pages). Clears the param so a refresh doesn't force it again.
  useEffect(() => {
    try {
      const u = new URL(window.location.href);
      if (u.searchParams.get("saved") === "1") {
        setShowSaved(true);
        u.searchParams.delete("saved");
        window.history.replaceState(null, "", u.pathname + u.search);
      }
    } catch {}
  }, []);

  // base = current dataset filtered only by the free-text "where"
  const base = useMemo(() => {
    const src = showSaved ? saved : jobs;
    const w = where.trim().toLowerCase();
    if (!w) return src;
    return src.filter((j) => `${j.location} ${j.region}`.toLowerCase().includes(w));
  }, [jobs, saved, showSaved, where]);

  const mRegion = (j: Job) => region === "All" || j.region === region;
  const mCategory = (j: Job) => category === "All" || j.category === category;
  const mSource = (j: Job) => source === "All" || j.source === source;
  const mMode = (j: Job) => mode === "All" || j.workMode === mode;
  // Experience level isn't a field the boards share, so it is read from each listing.
  const levels = useMemo(() => new Map(base.map((j) => [j.id, jobLevel(j)])), [base]);
  const mLevel = (j: Job) => level === "All" || levels.get(j.id) === level;

  // faceted counts: each facet counted against the OTHER active facets
  const modeCounts = useMemo(() => {
    const s = base.filter((j) => mRegion(j) && mCategory(j) && mSource(j) && mLevel(j));
    return withAll(countBy(s, "workMode"), s.length);
  }, [base, region, category, source, level, levels]);
  const regionCounts = useMemo(() => {
    const s = base.filter((j) => mCategory(j) && mSource(j) && mMode(j) && mLevel(j));
    return withAll(countBy(s, "region"), s.length);
  }, [base, category, source, mode, level, levels]);
  const categoryCounts = useMemo(() => {
    const s = base.filter((j) => mRegion(j) && mSource(j) && mMode(j) && mLevel(j));
    return withAll(countBy(s, "category"), s.length);
  }, [base, region, source, mode, level, levels]);
  const sourceCounts = useMemo(() => {
    const s = base.filter((j) => mRegion(j) && mCategory(j) && mMode(j) && mLevel(j));
    return withAll(countBy(s, "source"), s.length);
  }, [base, region, category, mode, level, levels]);
  const levelCounts = useMemo(() => {
    const s = base.filter((j) => mRegion(j) && mCategory(j) && mSource(j) && mMode(j));
    const c: Record<string, number> = { All: s.length };
    for (const j of s) { const l = levels.get(j.id); if (l) c[l] = (c[l] ?? 0) + 1; }
    return c;
  }, [base, region, category, source, mode, levels]);

  // Per-job match scores against the user's profile. Personalization is an
  // account perk: signed-in with a complete profile. Anyone can search/apply.
  const matchEnabled = Boolean(user && profileComplete && profile) && !member.locked;
  const matches = useMemo(() => {
    const m = new Map<string, MatchResult>();
    if (matchEnabled && profile) for (const j of base) m.set(j.id, matchJob(j, profile));
    return m;
  }, [base, matchEnabled, profile]);

  const visible = useMemo(() => {
    const out = base.filter((j) => mRegion(j) && mCategory(j) && mSource(j) && mMode(j) && mLevel(j));
    if (sort === "newest") return [...out].sort((a, b) => b.ts - a.ts);
    if (sort === "match" && matchEnabled) {
      return [...out].sort((a, b) => (matches.get(b.id)?.score ?? 0) - (matches.get(a.id)?.score ?? 0) || b.ts - a.ts);
    }
    // relevance with an active query: title matches first, then newest.
    if (activeQuery && !showSaved) {
      return [...out].sort((a, b) => queryRelevance(a, activeQuery) - queryRelevance(b, activeQuery) || b.ts - a.ts);
    }
    // browse feed: interleave boards for source diversity.
    return showSaved ? out : interleaveBySource(out);
  }, [base, region, category, source, mode, level, levels, sort, showSaved, activeQuery, matchEnabled, matches]);

  // Free accounts in the paid version see the first few results; the rest are
  // counted but locked. (Subscribers and the free version see everything.)
  const capped = member.locked && !showSaved;
  const listed = useMemo(() => (capped ? visible.slice(0, FREE_RESULTS) : visible), [visible, capped]);
  const lockedCount = visible.length - listed.length;

  const selected = useMemo(
    () => listed.find((j) => j.id === selectedId) ?? listed[0] ?? null,
    [listed, selectedId]
  );

  // Infinite scroll: render one batch, grow as the sentinel scrolls into view.
  // Reset to the first batch whenever the result context changes.
  useEffect(() => { setShown(PAGE_SIZE); }, [activeQuery, region, category, source, mode, level, sort, showSaved, where]);
  useEffect(() => {
    const root = listRef.current;
    const sentinel = sentinelRef.current;
    if (!root || !sentinel) return;
    const bump = () => setShown((s) => (s < listed.length ? Math.min(s + PAGE_SIZE, listed.length) : s));
    const io = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) bump(); },
      { root, rootMargin: "600px" }
    );
    io.observe(sentinel);
    // Scroll-handler fallback in case the observer misses on an inner scroll area.
    const onScroll = () => {
      if (root.scrollTop + root.clientHeight >= root.scrollHeight - 700) bump();
    };
    root.addEventListener("scroll", onScroll, { passive: true });
    return () => { io.disconnect(); root.removeEventListener("scroll", onScroll); };
  }, [listed.length, shown]);

  const hasFailures = statuses.some((s) => s.state === "failed");
  const allFailed = statuses.length > 0 && statuses.every((s) => s.state === "failed");
  const heroMode = !userSearched && !showSaved;
  const clearFilters = () => { setRegion("All"); setCategory("All"); setSource("All"); setMode("All"); setLevel("All"); setWhere(""); };

  const selectJob = (id: string) => {
    setSelectedId(id); setSheetOpen(true);
    const j = listed.find((x) => x.id === id);
    if (j) void track("job_open", { title: j.title.slice(0, 80), company: j.company.slice(0, 60), source: j.source });
  };

  // Record which filters people actually use (one event per change).
  useEffect(() => {
    if (!userSearched) return;
    const on: Record<string, string> = {};
    if (mode !== "All") on.mode = mode;
    if (region !== "All") on.region = region;
    if (category !== "All") on.category = category;
    if (source !== "All") on.source = source;
    if (level !== "All") on.level = level;
    if (Object.keys(on).length) void track("filter", on);
  }, [mode, region, category, source, level, userSearched]);

  // keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
      if (e.key === "/" && !typing) { e.preventDefault(); document.getElementById("scout-what")?.focus(); return; }
      if (typing) return;
      if (listed.length === 0) return;
      const i = Math.max(0, listed.findIndex((j) => j.id === selected?.id));
      if (e.key === "j" || e.key === "ArrowDown") {
        e.preventDefault(); setSelectedId(listed[Math.min(i + 1, listed.length - 1)].id);
      } else if (e.key === "k" || e.key === "ArrowUp") {
        e.preventDefault(); setSelectedId(listed[Math.max(i - 1, 0)].id);
      } else if (e.key === "Enter" && selected) {
        if (user) window.open(selected.apply_link, "_blank", "noopener");
        else setSignInOpen(true);
      } else if (e.key.toLowerCase() === "s" && selected) {
        toggle(selected);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [listed, selected, toggle, user]);

  const activeChips: Array<{ label: string; clear: () => void }> = [];
  if (mode !== "All") activeChips.push({ label: mode, clear: () => setMode("All") });
  if (level !== "All") activeChips.push({ label: t(`level.${level}`), clear: () => setLevel("All") });
  if (region !== "All") activeChips.push({ label: region, clear: () => setRegion("All") });
  if (category !== "All") activeChips.push({ label: category, clear: () => setCategory("All") });
  if (source !== "All") activeChips.push({ label: source, clear: () => setSource("All") });
  if (where.trim()) activeChips.push({ label: `“${where.trim()}”`, clear: () => setWhere("") });

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        savedCount={saved.length}
        showSaved={showSaved}
        onToggleSaved={() => { setShowSaved((s) => !s); setSheetOpen(false); }}
        onShowSearch={showSearchHome}
        onSignIn={() => setSignInOpen(true)}
      />

      {/* Search zone */}
      {!showSaved ? (
        heroMode ? (
          <div className="flex-1">
            <Hero
              what={what} where={where} setWhat={setWhat} setWhere={setWhere}
              onSubmit={() => doSearch(what)} loading={loading && !collecting}
              onExample={onExample} sourcesCount={sourceNames.length} ph={member.isPH}
            />
          </div>
        ) : (
          <div className="border-b border-line bg-surface">
            <div className="mx-auto max-w-[1600px] px-4 py-3 sm:px-6">
              <SearchForm
                what={what} where={where} setWhat={setWhat} setWhere={setWhere}
                onSubmit={() => doSearch(what)} loading={loading && !collecting}
              />
            </div>
          </div>
        )
      ) : (
        <div className="themed border-b border-line bg-surface">
          <div className="mx-auto flex max-w-[1600px] items-center gap-2 px-4 py-4">
            <BookmarkIcon size={18} className="text-ink" />
            <h1 className="text-[18px] font-extrabold tracking-[-0.02em] text-ink">{t("home.savedRoles")}</h1>
            <span className="text-[13px] text-muted">{saved.length} {t("home.rolesWord")}</span>
          </div>
        </div>
      )}

      {/* Free plan allowance (paid version, signed in, not subscribed) */}
      {member.locked && user && member.searchesLeft !== null && !showSaved && (
        <div className="mx-auto w-full max-w-[1600px] px-4 pt-4 sm:px-6">
          <FreePlanBar left={member.searchesLeft} limit={FREE_SEARCHES_PER_DAY} />
        </div>
      )}

      {/* Source progress */}
      {started && !showSaved && (
        <div className="mx-auto w-full max-w-[1600px] px-4 pt-4 sm:px-6">
          <SourceBar statuses={statuses} elapsed={elapsed} collecting={collecting} onStop={stop} total={jobs.length} />
        </div>
      )}

      {(started || showSaved) && (
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-4 sm:px-6">
        <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[250px_minmax(0,1fr)]">
          {/* Desktop sidebar */}
          <aside className="hidden lg:sticky lg:top-[72px] lg:block lg:self-start">
            <div className="pane-scroll themed max-h-[calc(100vh-88px)] overflow-y-auto rounded-[14px] border border-line bg-surface p-3">
              <Filters
                regions={REGIONS} categories={CATEGORIES} sources={SOURCES} modes={WORKMODES} levels={LEVELS}
                region={region} category={category} source={source} mode={mode} level={level}
                regionCounts={regionCounts} categoryCounts={categoryCounts} sourceCounts={sourceCounts} modeCounts={modeCounts} levelCounts={levelCounts}
                onRegion={setRegion} onCategory={setCategory} onSource={setSource} onMode={setMode} onLevel={setLevel}
                onClear={clearFilters} hasFailures={hasFailures}
              />
            </div>
          </aside>

          <section>
            {/* Toolbar */}
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <button
                onClick={() => setMobileFilters((v) => !v)}
                className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-[13px] font-semibold text-ink lg:hidden"
              >
                <SlidersIcon size={15} /> {t("toolbar.filters")}
                {activeChips.length > 0 && <span className="rounded-full bg-ink px-1.5 text-[11px] font-semibold text-white">{activeChips.length}</span>}
              </button>

              <span className="text-[13px] text-muted">
                <span className="font-extrabold text-ink">{visible.length.toLocaleString()}</span> {showSaved ? t("toolbar.saved") : t("toolbar.results")}
              </span>

              {/* active filter chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {activeChips.map((c) => (
                  <button
                    key={c.label}
                    onClick={c.clear}
                    className="focus-ring inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-[12px] font-semibold text-ink transition-colors hover:bg-line"
                  >
                    {c.label} <XIcon size={12} />
                  </button>
                ))}
              </div>

              <label className="ml-auto flex items-center gap-1.5 text-[12.5px] text-muted">
                <span className="hidden sm:inline">{t("toolbar.sort")}</span>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as Sort)}
                  className="focus-ring cursor-pointer rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[13px] font-medium text-ink outline-none"
                >
                  {matchEnabled && <option value="match">{t("sort.match")}</option>}
                  <option value="relevance">{t("sort.relevance")}</option>
                  <option value="newest">{t("sort.newest")}</option>
                </select>
              </label>
            </div>

            {user && !profileComplete && !showSaved && !member.locked && (
              <Link
                href="/profile"
                className="focus-ring mb-3 flex items-center gap-2 rounded-xl border border-brand/25 bg-brand-soft px-4 py-3 text-[13px] font-semibold text-brand-ink transition-colors hover:bg-brand/10"
              >
                ✨ {t("home.profileBanner")}
                <span className="ml-auto shrink-0">{t("home.setup")}</span>
              </Link>
            )}

            {/* Mobile filters */}
            {mobileFilters && (
              <div className="themed mb-3 animate-fade-up rounded-[14px] border border-line bg-surface p-3 lg:hidden">
                <Filters
                  regions={REGIONS} categories={CATEGORIES} sources={SOURCES} modes={WORKMODES} levels={LEVELS}
                  region={region} category={category} source={source} mode={mode} level={level}
                  regionCounts={regionCounts} categoryCounts={categoryCounts} sourceCounts={sourceCounts} modeCounts={modeCounts} levelCounts={levelCounts}
                  onRegion={setRegion} onCategory={setCategory} onSource={setSource} onMode={setMode} onLevel={setLevel}
                  onClear={clearFilters} hasFailures={hasFailures}
                />
              </div>
            )}

            {/* List + detail */}
            <div className="themed grid overflow-hidden rounded-[14px] border border-line bg-surface lg:grid-cols-[380px_minmax(0,1fr)] xl:grid-cols-[460px_minmax(0,1fr)]">
              {/* List */}
              <div ref={listRef} className="pane-scroll max-h-[64vh] overflow-y-auto border-b border-line lg:max-h-[calc(100vh-13rem)] lg:border-b-0 lg:border-r">
                {loading && jobs.length === 0 && !allFailed && <JobListSkeleton rows={7} />}

                {allFailed && (
                  <div className="flex flex-col items-center px-6 py-14 text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-danger/12 text-danger">
                      <AlertIcon size={22} />
                    </div>
                    <p className="mt-3 text-[14px] font-semibold text-ink">{t("home.couldntReach")}</p>
                    <p className="mt-1 max-w-[36ch] text-[13px] text-muted">{t("home.couldntReachHint")}</p>
                    <button onClick={() => run(what)} className="focus-ring mt-4 rounded-lg bg-brand px-4 py-2 text-[13px] font-semibold text-brand-contrast hover:bg-brand-hover">
                      {t("home.retry")}
                    </button>
                  </div>
                )}

                {!loading && !allFailed && started && visible.length === 0 && (
                  <div className="flex flex-col items-center px-6 py-14 text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-2 text-muted">
                      {showSaved ? <BookmarkIcon size={22} /> : <SearchIcon size={22} />}
                    </div>
                    <p className="mt-3 text-[14px] font-semibold text-ink">
                      {showSaved ? t("home.noSaved") : t("home.noMatch")}
                    </p>
                    <p className="mt-1 max-w-[38ch] text-[13px] text-muted">
                      {showSaved ? t("home.noSavedHint") : t("home.noMatchHint")}
                    </p>
                    {!showSaved && activeChips.length > 0 && (
                      <button onClick={clearFilters} className="focus-ring mt-4 rounded-lg border border-line px-4 py-2 text-[13px] font-medium text-ink hover:bg-surface-2">
                        {t("home.clearFilters")}
                      </button>
                    )}
                  </div>
                )}

                {listed.slice(0, shown).map((j) => (
                  <JobCard
                    key={j.id} job={j} active={selected?.id === j.id} saved={isSaved(j.id)}
                    onSelect={() => selectJob(j.id)} onToggleSave={() => toggle(j)} showSave={!!user && !member.locked}
                    match={matches.get(j.id)}
                  />
                ))}

                {lockedCount > 0 && <LockedResults count={lockedCount} />}

                {shown < listed.length && (
                  <div ref={sentinelRef} className="flex items-center justify-center gap-2 px-4 py-3 text-[12px] text-faint">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-faint" />
                    {t("home.loadingMore")}
                  </div>
                )}

                {collecting && visible.length > 0 && lockedCount === 0 && (
                  <div className="flex items-center justify-center gap-2 px-4 py-3 text-[12px] text-muted">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />
                    {t("home.scanning")}
                  </div>
                )}
              </div>

              {/* Desktop detail */}
              <div className="hidden max-h-[calc(100vh-13rem)] lg:block">
                {loading && jobs.length === 0 && !allFailed ? (
                  <DetailSkeleton />
                ) : (
                  <JobDetail
                    job={selected}
                    saved={user && selected ? isSaved(selected.id) : false}
                    onToggleSave={() => { if (!user) return setSignInOpen(true); if (member.locked) { window.location.href = "/upgrade"; return; } if (selected) toggle(selected); }}
                    match={user && selected ? matches.get(selected.id) : undefined}
                  />
                )}
              </div>
            </div>

            <p className="mt-3 hidden items-center gap-3 text-[12px] text-faint lg:flex">
              <span>Keyboard:</span>
              <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 font-sans text-[11px]">J</kbd>
              <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 font-sans text-[11px]">K</kbd>
              <span>move ·</span>
              <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 font-sans text-[11px]">↵</kbd>
              <span>apply ·</span>
              <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 font-sans text-[11px]">S</kbd>
              <span>save ·</span>
              <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 font-sans text-[11px]">/</kbd>
              <span>search</span>
            </p>
          </section>
        </div>
      </main>
      )}

      <Footer sources={sourceNames} ph={member.isPH} />

      {/* Mobile detail sheet */}
      {sheetOpen && selected && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40 animate-fade-in" onClick={() => setSheetOpen(false)} />
          <div className="themed absolute inset-x-0 bottom-0 top-10 animate-sheet-up overflow-hidden rounded-t-2xl border border-line bg-surface shadow-sheet">
            <JobDetail
              job={selected}
              saved={user ? isSaved(selected.id) : false}
              onToggleSave={() => { if (!user) { setSheetOpen(false); setSignInOpen(true); return; } if (member.locked) { window.location.href = "/upgrade"; return; } toggle(selected); }}
              onBack={() => setSheetOpen(false)}
              match={user ? matches.get(selected.id) : undefined}
            />
          </div>
        </div>
      )}

      <SignInModal open={signInOpen} onClose={() => setSignInOpen(false)} />
    </div>
  );
}

function DeveloperMark() {
  const [imgOk, setImgOk] = useState(true);
  return (
    <Link href="/developer" className="group flex items-center gap-2 transition-colors hover:text-ink" title="About Tasin Sohad">
      {imgOk ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/developer.jpg"
          alt="Tasin Sohad"
          width={22}
          height={22}
          onError={() => setImgOk(false)}
          className="h-[22px] w-[22px] rounded-full object-cover ring-1 ring-line"
        />
      ) : (
        <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-ink text-[10px] font-bold text-white">TS</span>
      )}
      <span>Developed by <span className="font-medium text-ink group-hover:underline">Tasin Sohad</span></span>
    </Link>
  );
}

function Footer({ sources, ph }: { sources: readonly string[]; ph: boolean }) {
  return (
    <footer className="themed mt-8 border-t border-line bg-surface">
      <div className="mx-auto max-w-[1600px] px-4 py-7 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <LogoMark size={26} />
            <div className="leading-tight">
              <div className="text-[14px] font-extrabold tracking-[-0.03em] text-ink">Sandhan <span className="font-bengali bd-only ml-0.5 text-[12.5px] font-medium tracking-normal text-muted">সন্ধান</span></div>
              <div className="text-[11.5px] text-muted">{ph ? "The search, done for you — Philippines & worldwide." : "The search, done for you — Bangladesh & worldwide."}</div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted sm:ml-auto">
            <Link href="/circulars" className="transition-colors hover:text-ink">Circulars</Link>
            <Link href="/upgrade" className="ph-only transition-colors hover:text-ink">Plans</Link>
            <Link href="/privacy" className="transition-colors hover:text-ink">Privacy</Link>
            <Link href="/terms" className="transition-colors hover:text-ink">Terms</Link>
            <DeveloperMark />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line pt-3 text-[11px] text-faint">
          <span className="font-medium text-muted">{sources.length} sources:</span>
          {sources.map((s, i) => (
            <span key={s}>{s}{i < sources.length - 1 ? " ·" : ""}</span>
          ))}
        </div>
        <div className="mt-3 border-t border-line pt-3 text-[11px] leading-5 text-faint">
          <p>© {new Date().getFullYear()} Sandhan · Developed by <span className="font-medium text-muted">Tasin Sohad</span>. All rights reserved.</p>
          <p className="mt-0.5">
            Job listings are aggregated from public job boards and remain the property of their respective owners.
            Sandhan is an independent aggregator and is not affiliated with, endorsed by, or sponsored by any company or job board listed.
            Always verify details on the employer’s page before applying.
          </p>
        </div>
      </div>
    </footer>
  );
}

export default function Page() {
  return <Inner />;
}
