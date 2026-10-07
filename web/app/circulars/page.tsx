"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import { CIRCULAR_TYPES, CIRCULAR_TYPE_LABELS, type CircularType } from "../../lib/circulars";
import { LogoMark } from "../../components/Logo";
import { ExternalIcon, MapPinIcon, SearchIcon, AlertIcon } from "../../components/icons";

type Row = {
  id: number; source: string; title: string; organization: string | null; type: CircularType;
  location: string | null; deadline: string | null; published_at: string | null;
  apply_link: string; image_url: string | null; excerpt: string | null; first_seen_at: string;
};

const PAGE = 30;

function daysBetween(iso: string) {
  return Math.round((new Date(iso).getTime() - Date.now()) / 864e5);
}
function isNew(r: Row) {
  const base = r.published_at || r.first_seen_at;
  return base ? (Date.now() - new Date(base).getTime()) < 3 * 864e5 : false;
}
function postedLabel(iso: string | null) {
  if (!iso) return "Recent";
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  if (d <= 0) return "Today";
  if (d === 1) return "Yesterday";
  if (d < 7) return `${d} days ago`;
  if (d < 30) return `${Math.floor(d / 7)} wk ago`;
  return `${Math.floor(d / 30)} mo ago`;
}

function Deadline({ deadline }: { deadline: string }) {
  const left = daysBetween(deadline);
  if (left < 0) return <span className="inline-flex items-center rounded-md bg-surface-2 px-2 py-[3px] text-[11.5px] font-semibold text-muted">Closed</span>;
  const soon = left <= 3;
  const label = left === 0 ? "Closes today" : left === 1 ? "Closes tomorrow" : `Closes in ${left} days`;
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-[3px] text-[11.5px] font-semibold ${soon ? "bg-danger/10 text-danger" : "bg-success-soft text-success"}`}>
      {label}
    </span>
  );
}

function Thumb({ row }: { row: Row }) {
  const [ok, setOk] = useState(Boolean(row.image_url));
  const initials = (row.organization || row.title).trim().slice(0, 2).toUpperCase();
  if (row.image_url && ok) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={row.image_url} alt="" width={56} height={56} loading="lazy" onError={() => setOk(false)} className="h-14 w-14 shrink-0 rounded-[12px] bg-white object-cover ring-1 ring-line" />;
  }
  return <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[12px] bg-ink text-[15px] font-bold text-white" aria-hidden>{initials}</span>;
}

function TypeBadge({ type }: { type: CircularType }) {
  return <span className="inline-flex items-center rounded-md bg-brand-soft px-2 py-[3px] text-[11.5px] font-semibold text-brand-ink">{CIRCULAR_TYPE_LABELS[type]}</span>;
}

export default function CircularsPage() {
  const [filter, setFilter] = useState<"all" | CircularType>("all");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [newSince, setNewSince] = useState(0);

  const load = useCallback(async (reset: boolean) => {
    if (!supabase) { setError("Circulars are not available right now."); setLoading(false); return; }
    setLoading(true); setError(null);
    const from = reset ? 0 : rows.length;
    let q = supabase
      .from("circulars")
      .select("*")
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("first_seen_at", { ascending: false })
      .range(from, from + PAGE - 1);
    if (filter !== "all") q = q.eq("type", filter);
    const { data, error } = await q;
    if (error) { setError(error.message); setLoading(false); return; }
    const batch = (data ?? []) as Row[];
    setRows((prev) => (reset ? batch : [...prev, ...batch]));
    setDone(batch.length < PAGE);
    setLoading(false);
  }, [filter, rows.length]);

  // reload from scratch when the filter changes
  useEffect(() => { setRows([]); setDone(false); load(true); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [filter]);

  // count what's new since the last visit, then mark this visit as "seen"
  useEffect(() => {
    let prev = 0;
    try { const s = localStorage.getItem("sandhan-circulars-seen"); prev = s ? Number(s) : 0; localStorage.setItem("sandhan-circulars-seen", String(Date.now())); } catch {}
    if (!supabase || !prev) return;
    const client = supabase;
    (async () => {
      const { count } = await client.from("circulars").select("id", { count: "exact", head: true }).gt("first_seen_at", new Date(prev).toISOString());
      setNewSince(count ?? 0);
    })();
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-4 sm:px-6">
          <Link href="/" className="focus-ring flex items-center gap-2.5 rounded-lg">
            <LogoMark size={28} />
            <span className="text-[17px] font-bold tracking-[-0.02em] text-ink">Sandhan</span>
          </Link>
          <Link href="/" className="focus-ring ml-auto inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[13px] font-semibold text-ink transition-colors hover:bg-surface-2">
            <SearchIcon size={15} /> Search jobs
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-7 sm:px-6 sm:py-9">
        <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-ink">Job circulars — Bangladesh</h1>
        <p className="mt-2 max-w-[60ch] text-[14px] leading-relaxed text-muted">
          Government, bank, NGO, company and newspaper circulars, tracked and kept fresh. Tap any circular to open the original notice and apply.
        </p>

        {newSince > 0 && (
          <div className="mt-4 rounded-xl border border-brand/25 bg-brand-soft px-4 py-2.5 text-[13px] font-semibold text-brand-ink">
            🆕 {newSince} new {newSince === 1 ? "circular" : "circulars"} since your last visit
          </div>
        )}

        {/* Type filter */}
        <div className="mt-5 flex flex-wrap gap-2">
          {(["all", ...CIRCULAR_TYPES] as const).map((t) => {
            const on = filter === t;
            return (
              <button
                key={t}
                onClick={() => setFilter(t)}
                aria-pressed={on}
                className={`focus-ring rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                  on ? "border-brand bg-brand text-brand-contrast" : "border-line text-muted hover:border-ink/20 hover:text-ink"
                }`}
              >
                {t === "all" ? "All" : CIRCULAR_TYPE_LABELS[t]}
              </button>
            );
          })}
        </div>

        {/* List */}
        <div className="mt-5 overflow-hidden rounded-[14px] border border-line bg-surface">
          {error && (
            <div className="flex flex-col items-center px-6 py-14 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-danger/12 text-danger"><AlertIcon size={22} /></div>
              <p className="mt-3 text-[14px] font-semibold text-ink">Couldn’t load circulars</p>
              <p className="mt-1 text-[13px] text-muted">{error}</p>
            </div>
          )}

          {!error && !loading && rows.length === 0 && (
            <div className="flex flex-col items-center px-6 py-16 text-center">
              <p className="text-[14px] font-semibold text-ink">No circulars yet</p>
              <p className="mt-1 max-w-[38ch] text-[13px] text-muted">New circulars are collected automatically — check back soon.</p>
            </div>
          )}

          {rows.map((r) => (
            <a
              key={r.id}
              href={r.apply_link}
              target="_blank"
              rel="noreferrer"
              className="group flex gap-3.5 border-b border-line px-4 py-4 transition-colors last:border-b-0 hover:bg-surface-2/60"
            >
              <Thumb row={r} />
              <div className="min-w-0 flex-1">
                <h3 className="text-[14.5px] font-bold leading-snug tracking-[-0.01em] text-ink">{r.title}</h3>
                {r.organization && <p className="mt-0.5 truncate text-[12.5px] text-muted">{r.organization}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {isNew(r) && <span className="inline-flex items-center rounded-full bg-brand-soft px-2 py-[3px] text-[10.5px] font-bold uppercase tracking-[0.04em] text-brand-ink">New</span>}
                  <TypeBadge type={r.type} />
                  {r.deadline && <Deadline deadline={r.deadline} />}
                  {r.location && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-[3px] text-[11.5px] font-medium text-muted">
                      <MapPinIcon size={12} /> {r.location}
                    </span>
                  )}
                  <span className="ml-auto inline-flex items-center gap-1 pl-1 text-[11px] text-faint">
                    {postedLabel(r.published_at)} <ExternalIcon size={12} className="opacity-0 transition-opacity group-hover:opacity-100" />
                  </span>
                </div>
              </div>
            </a>
          ))}

          {loading && (
            <div className="flex items-center justify-center gap-2 px-4 py-6 text-[12.5px] text-muted">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" /> Loading circulars…
            </div>
          )}

          {!loading && !done && rows.length > 0 && (
            <button onClick={() => load(false)} className="focus-ring w-full px-4 py-3.5 text-[13.5px] font-semibold text-brand-ink transition-colors hover:bg-surface-2">
              Load more
            </button>
          )}
        </div>

        <p className="mt-4 text-[11.5px] leading-5 text-faint">
          Circulars are aggregated from public sources and link back to the original notice. Sandhan is an independent aggregator — always verify details on the official page before applying.
        </p>
      </main>
    </div>
  );
}
