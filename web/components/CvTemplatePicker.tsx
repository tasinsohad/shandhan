"use client";
import { CV_TEMPLATES, type CVTemplate, type TemplateSpec } from "../lib/cvTemplates";
import { sectionTitleStyle } from "./CvPreview";
import { CheckIcon } from "./icons";

// A miniature of each CV template, drawn from the same spec as the real PDF, so
// the thumbnail shows the actual design (header alignment, band, heading style,
// accent, density) before the user picks it.
function Thumb({ t }: { t: TemplateSpec }) {
  const center = t.align === "center";
  const Bar = ({ w }: { w: string }) => <div style={{ width: w }} className="h-[2.5px] rounded-full bg-[#d8d8dc]" />;
  const Section = ({ label, lines }: { label: string; lines: number }) => (
    <div className={t.dense ? "mt-1.5" : "mt-2"}>
      <div className="text-[4.8px] leading-none" style={sectionTitleStyle(t, 0.42)}>{label}</div>
      <div className={`mt-1 ${t.dense ? "space-y-[2px]" : "space-y-[3px]"}`}>
        {Array.from({ length: lines }).map((_, i) => <Bar key={i} w={`${94 - i * 13}%`} />)}
      </div>
    </div>
  );
  const header = (
    <div style={{ textAlign: center ? "center" : "left" }}>
      <div className={`text-[9px] font-extrabold leading-none ${t.serif ? "font-serif" : ""}`} style={{ color: t.band ? "#fff" : "#000" }}>Rahim Uddin</div>
      <div className="mt-[2.5px] text-[5.2px] font-semibold leading-none" style={{ color: t.band ? "#e5e7eb" : t.accent }}>Frontend Developer</div>
      <div className={`mt-[3.5px] flex gap-[3px] ${center ? "justify-center" : ""}`}>
        {["22%", "18%", "20%"].map((w) => <div key={w} style={{ width: w, background: t.band ? "rgba(255,255,255,.45)" : "#d8d8dc" }} className="h-[2px] rounded-full" />)}
      </div>
    </div>
  );
  return (
    <div className="aspect-[3/4.1] w-full overflow-hidden rounded-[5px] bg-white px-2.5 py-2 ring-1 ring-black/5">
      {t.band ? <div className="-mx-2.5 -mt-2 px-2.5 pb-2 pt-2.5" style={{ background: t.accent }}>{header}</div> : header}
      <Section label="Experience" lines={t.dense ? 4 : 3} />
      <Section label="Education" lines={2} />
      <Section label="Skills" lines={1} />
      {t.dense && <Section label="Projects" lines={2} />}
    </div>
  );
}

export function CvTemplatePicker({ value, onChange }: { value: CVTemplate; onChange: (t: CVTemplate) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {CV_TEMPLATES.map((tpl) => {
        const selected = value === tpl.key;
        return (
          <button
            key={tpl.key}
            type="button"
            onClick={() => onChange(tpl.key)}
            aria-pressed={selected}
            className={`focus-ring group relative rounded-xl border-2 p-2 text-left transition-colors ${selected ? "border-brand bg-brand-soft/40" : "border-line hover:border-ink/20"}`}
          >
            {selected && (
              <span className="absolute right-1.5 top-1.5 z-10 flex h-4 w-4 items-center justify-center rounded-full bg-brand text-brand-contrast ring-2 ring-white">
                <CheckIcon size={11} strokeWidth={3} />
              </span>
            )}
            <Thumb t={tpl} />
            <div className="mt-1.5 px-0.5">
              <div className="text-[12.5px] font-bold text-ink">{tpl.label}</div>
              <div className="text-[11px] leading-tight text-muted">{tpl.note}</div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
