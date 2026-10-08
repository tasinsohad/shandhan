"use client";
import { useLayoutEffect, useRef, useState } from "react";
import type { CV } from "../lib/cv";
import { getTemplate, resolveColors, COLOR_TARGET_LABELS, type ColorOverrides, type ColorTarget } from "../lib/cvTemplates";
import { CvPreview } from "./CvPreview";
import { XIcon } from "./icons";

// Preview + colour editing: click a part of the CV (name, headline, a section
// heading, body text, the header band) and pick a colour for it.
const PAGE_W = 720; // the preview is laid out as a page this wide, then scaled to fit
const SWATCHES = ["#000000", "#111827", "#374151", "#1e3a5f", "#2563eb", "#0d9488", "#15803d", "#7f1d1d", "#b45309", "#6d28d9"];

export function CvColorEditor({ cv, onColors }: { cv: CV; onColors: (c: ColorOverrides) => void }) {
  const [picked, setPicked] = useState<ColorTarget | null>(null);
  // Scale the page down to the available width (phones, narrow columns) rather
  // than reflowing it, so the preview always looks like the real document.
  const wrapRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ scale: number; height?: number }>({ scale: 1 });
  useLayoutEffect(() => {
    const wrap = wrapRef.current, page = pageRef.current;
    if (!wrap || !page) return;
    const measure = () => {
      const scale = Math.min(1, wrap.clientWidth / PAGE_W);
      setFit({ scale, height: scale < 1 ? page.offsetHeight * scale : undefined });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap); ro.observe(page);
    return () => ro.disconnect();
  }, []);
  const t = getTemplate(cv.template);
  const resolved = resolveColors(t, cv.colors);
  // "band" only exists on templates with a header band.
  const sel = picked === "band" && !t.band ? null : picked;
  const overrides = cv.colors ?? {};
  const hasAny = Object.keys(overrides).length > 0;

  const current = sel ? resolved[sel] : "";
  const setColor = (value: string) => { if (sel) onColors({ ...overrides, [sel]: value }); };
  const resetOne = () => {
    if (!sel) return;
    const next = { ...overrides };
    delete next[sel];
    onColors(next);
  };
  // White is only useful for text that sits on the dark header band.
  const swatches = t.band && (sel === "name" || sel === "headline") ? ["#ffffff", ...SWATCHES] : SWATCHES;

  return (
    <div>
      <div className="mb-2 rounded-xl border border-line bg-surface px-3 py-2.5">
        {!sel ? (
          <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
            <span>🎨 Click any part of the preview — name, headline, a heading{t.band ? ", the header band" : ""} or body text — to change its colour.</span>
            {hasAny && (
              <button onClick={() => onColors({})} className="focus-ring ml-auto rounded-md border border-line px-2 py-1 text-[11.5px] font-semibold text-ink hover:bg-surface-2">
                Reset all colours
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12.5px] font-bold text-ink">{COLOR_TARGET_LABELS[sel]}</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {swatches.map((s) => (
                <button
                  key={s}
                  onClick={() => setColor(s)}
                  aria-label={`Use ${s}`}
                  title={s}
                  className={`focus-ring h-6 w-6 rounded-full ring-1 ring-black/15 transition-transform hover:scale-110 ${current.toLowerCase() === s ? "outline outline-2 outline-offset-2 outline-brand" : ""}`}
                  style={{ background: s }}
                />
              ))}
              <label className="focus-ring relative ml-1 inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-full border border-line pl-1 pr-2 text-[11.5px] font-semibold text-ink hover:bg-surface-2" title="Custom colour">
                <span className="h-4 w-4 rounded-full ring-1 ring-black/15" style={{ background: current }} />
                Custom
                <input type="color" value={/^#[0-9a-f]{6}$/i.test(current) ? current : "#000000"} onChange={(e) => setColor(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label={`Custom colour for ${COLOR_TARGET_LABELS[sel]}`} />
              </label>
            </div>
            <div className="ml-auto flex items-center gap-1">
              {overrides[sel] && (
                <button onClick={resetOne} className="focus-ring rounded-md px-2 py-1 text-[11.5px] font-semibold text-muted hover:bg-surface-2 hover:text-ink">Reset</button>
              )}
              <button onClick={() => setPicked(null)} aria-label="Done" className="focus-ring rounded-md p-1 text-muted hover:bg-surface-2 hover:text-ink"><XIcon size={15} /></button>
            </div>
          </div>
        )}
      </div>
      <div ref={wrapRef} className="overflow-hidden" style={{ height: fit.height }}>
        <div ref={pageRef} style={fit.scale < 1 ? { width: PAGE_W, transform: `scale(${fit.scale})`, transformOrigin: "top left" } : undefined}>
          <CvPreview cv={cv} onPick={setPicked} selected={sel} />
        </div>
      </div>
    </div>
  );
}
