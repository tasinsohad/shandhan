"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import { CIRCULAR_TYPES, type CircularType } from "../../lib/circulars";
import { PageHeader } from "../../components/PageHeader";
import { useT } from "../../lib/i18n";
import { track } from "../../lib/track";
import { useMembership } from "../../lib/membership";
import { UpgradeGate } from "../../components/UpgradeGate";
import { ExternalIcon, MapPinIcon, AlertIcon } from "../../components/icons";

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
type Tr = (key: string, vars?: Record<string, string | number>) => string;

function postedLabel(iso: string | null, t: Tr) {
  if (!iso) return t("circ.recent");
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  if (d <= 0) return t("circ.today");
  if (d === 1) return t("circ.yesterday");
  if (d < 7) return t("circ.daysAgo", { n: d });
  if (d < 30) return t("circ.wkAgo", { n: Math.floor(d / 7) });
  return t("circ.moAgo", { n: Math.floor(d / 30) });
}

function Deadline({ deadline }: { deadline: string }) {
  const { t } = useT();
  const left = daysBetween(deadline);
  if (left < 0) return <span className="inline-flex items-center rounded-md bg-surface-2 px-2 py-[3px] text-[11.5px] font-semibold text-muted">{t("circ.closed")}</span>;
  const soon = left <= 3;
  const label = left === 0 ? t("circ.closesToday") : left === 1 ? t("circ.closesTomorrow") : t("circ.closesIn", { n: left });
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
    // BD Jobs Careers supplies poster-style images (crop to fill); the other
    // sources supply company logos, which must fit inside the tile uncropped.
    const fit = row.source === "BD Jobs Careers" ? "object-cover" : "object-contain p-1";
    return <img src={row.image_url} alt="" width={56} height={56} loading="lazy" onError={() => setOk(false)} className={`h-14 w-14 shrink-0 rounded-[12px] bg-white ring-1 ring-line ${fit}`} />;
  }
  return <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[12px] bg-ink text-[15px] font-bold text-white" aria-hidden>{initials}</span>;
}

function TypeBadge({ type }: { type: CircularType }) {
  const { t } = useT();
  return <span className="inline-flex items-center rounded-md bg-brand-soft px-2 py-[3px] text-[11.5px] font-semibold text-brand-ink">{t(`ctype.${type}`)}</span>;
}

export default function CircularsPage() {
  const { t } = useT();
  const { isPH, locked, ready: memberReady, region: siteRegion } = useMembership();
  const [filter, setFilter] = useState<"all" | CircularType>("all");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [newSince, setNewSince] = useState(0);

  const load = useCallback(async (reset: boolean) => {
    if (!supabase) { setError(t("circ.unavailable")); setLoading(false); return; }
    setLoading(true); setError(null);
    const from = reset ? 0 : rows.length;
    let q = supabase
      .from("circulars")
      .select("*")
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("first_seen_at", { ascending: false })
      .range(from, from + PAGE - 1)
      .eq("region", siteRegion);
    if (filter !== "all") q = q.eq("type", filter);
    const { data, error } = await q;
    if (error) { setError(error.message); setLoading(false); return; }
    const batch = (data ?? []) as Row[];
    setRows((prev) => (reset ? batch : [...prev, ...batch]));
    setDone(batch.length < PAGE);
    setLoading(false);
  }, [filter, rows.length, siteRegion]);

  // reload from scratch when the filter changes
  useEffect(() => { if (!memberReady) return; setRows([]); setDone(false); load(true); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [filter, memberReady, siteRegion]);

  // count what's new since the last visit, then mark this visit as "seen"
  useEffect(() => {
    let prev = 0;
    try { const s = localStorage.getItem("sandhan-circulars-seen"); prev = s ? Number(s) : 0; localStorage.setItem("sandhan-circulars-seen", String(Date.now())); } catch {}
    if (!supabase || !prev) return;
    const client = supabase;
    (async () => {
      const { count } = await client.from("circulars").select("id", { count: "exact", head: true }).eq("region", siteRegion).gt("first_seen_at", new Date(prev).toISOString());
      setNewSince(count ?? 0);
    })();
  }, []);

  if (isPH && locked) {
    return (
      <div className="flex min-h-screen flex-col bg-bg">
        <PageHeader />
        <UpgradeGate title="Job circulars are part of the subscription" body="See openings from Philippine employers with their application deadlines, updated daily. Available on any paid plan." />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <PageHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-7 sm:px-6 sm:py-9">
        <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-ink">{isPH ? "Job circulars — Philippines" : t("circ.title")}</h1>
        <p className="mt-2 max-w-[60ch] text-[14px] leading-relaxed text-muted">
          {isPH ? "Openings from Philippine employers with their application deadlines, updated daily. Tap any one to open the original posting and apply." : t("circ.intro")}
        </p>

        {newSince > 0 && (
          <div className="mt-4 rounded-xl border border-brand/25 bg-brand-soft px-4 py-2.5 text-[13px] font-semibold text-brand-ink">
            🆕 {t("circ.newSince", { n: newSince })}
          </div>
        )}

        {/* Type filter */}
        <div className="mt-5 flex flex-wrap gap-2">
          {(["all", ...CIRCULAR_TYPES] as const).map((ct) => {
            const on = filter === ct;
            return (
              <button
                key={ct}
                onClick={() => setFilter(ct)}
                aria-pressed={on}
                className={`focus-ring rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                  on ? "border-brand bg-brand text-brand-contrast" : "border-line text-muted hover:border-ink/20 hover:text-ink"
                }`}
              >
                {ct === "all" ? t("opt.All") : t(`ctype.${ct}`)}
              </button>
            );
          })}
        </div>

        {/* List */}
        <div className="mt-5 overflow-hidden rounded-[14px] border border-line bg-surface">
          {error && (
            <div className="flex flex-col items-center px-6 py-14 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-danger/12 text-danger"><AlertIcon size={22} /></div>
              <p className="mt-3 text-[14px] font-semibold text-ink">{t("circ.couldntLoad")}</p>
              <p className="mt-1 text-[13px] text-muted">{error}</p>
            </div>
          )}

          {!error && !loading && rows.length === 0 && (
            <div className="flex flex-col items-center px-6 py-16 text-center">
              <p className="text-[14px] font-semibold text-ink">{t("circ.none")}</p>
              <p className="mt-1 max-w-[38ch] text-[13px] text-muted">{t("circ.noneHint")}</p>
            </div>
          )}

          {rows.map((r) => (
            <a
              key={r.id}
              href={r.apply_link}
              target="_blank"
              rel="noreferrer"
              onClick={() => void track("circular_open", { type: r.type })}
              className="group flex gap-3.5 border-b border-line px-4 py-4 transition-colors last:border-b-0 hover:bg-surface-2/60"
            >
              <Thumb row={r} />
              <div className="min-w-0 flex-1">
                <h3 className="text-[14.5px] font-bold leading-snug tracking-[-0.01em] text-ink">{r.title}</h3>
                {r.organization && <p className="mt-0.5 truncate text-[12.5px] text-muted">{r.organization}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {isNew(r) && <span className="inline-flex items-center rounded-full bg-brand-soft px-2 py-[3px] text-[10.5px] font-bold uppercase tracking-[0.04em] text-brand-ink">{t("circ.new")}</span>}
                  <TypeBadge type={r.type} />
                  {r.deadline && <Deadline deadline={r.deadline} />}
                  {r.location && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-[3px] text-[11.5px] font-medium text-muted">
                      <MapPinIcon size={12} /> {r.location}
                    </span>
                  )}
                  <span className="ml-auto inline-flex items-center gap-1 pl-1 text-[11px] text-faint">
                    {postedLabel(r.published_at, t)} <ExternalIcon size={12} className="opacity-0 transition-opacity group-hover:opacity-100" />
                  </span>
                </div>
              </div>
            </a>
          ))}

          {loading && (
            <div className="flex items-center justify-center gap-2 px-4 py-6 text-[12.5px] text-muted">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" /> {t("circ.loading")}
            </div>
          )}

          {!loading && !done && rows.length > 0 && (
            <button onClick={() => load(false)} className="focus-ring w-full px-4 py-3.5 text-[13.5px] font-semibold text-brand-ink transition-colors hover:bg-surface-2">
              {t("circ.loadMore")}
            </button>
          )}
        </div>

        <p className="mt-4 text-[11.5px] leading-5 text-faint">
          {t("circ.disclaimer")}
        </p>
      </main>
    </div>
  );
}
