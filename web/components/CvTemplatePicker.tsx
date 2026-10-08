"use client";
import { CV_TEMPLATES, type CVTemplate } from "../lib/cv";
import { CheckIcon } from "./icons";

// A miniature, representative preview of each CV template so users can SEE the
// design before choosing. Shows the distinguishing traits (serif vs sans name,
// accent colour, section-rule style, density).
function Thumb({ template }: { template: CVTemplate }) {
  const accent = template === "modern" ? "#0d9488" : "#111827";
  const serif = template === "classic";
  const compact = template === "compact";
  const bodyLines = compact ? 4 : 3;
  const Bar = ({ w }: { w: string }) => <div style={{ width: w }} className="h-[2.5px] rounded-full bg-[#d8d8dc]" />;
  const Section = ({ label, lines }: { label: string; lines: number }) => (
    <div className="mt-1.5">
      <div
        className="pb-[1.5px] text-[5px] font-bold uppercase tracking-[0.08em]"
        style={{ color: accent, borderBottom: `0.6px solid ${template === "modern" ? accent : "#d4d4d8"}` }}
      >
        {label}
      </div>
      <div className={`mt-1 ${compact ? "space-y-[2px]" : "space-y-[3px]"}`}>
        {Array.from({ length: lines }).map((_, i) => <Bar key={i} w={`${92 - i * 12}%`} />)}
      </div>
    </div>
  );
  return (
    <div className="aspect-[3/4.1] w-full overflow-hidden rounded-[5px] bg-white px-2.5 py-2 ring-1 ring-black/5">
      <div className={`text-[9px] font-extrabold leading-none text-black ${serif ? "font-serif" : ""}`}>Rahim Uddin</div>
      <div className="mt-[2px] text-[5.5px] font-semibold leading-none" style={{ color: accent }}>Frontend Developer</div>
      <div className="mt-[3px] flex gap-[3px]"><Bar w="22%" /><Bar w="18%" /><Bar w="20%" /></div>
      <Section label="Experience" lines={bodyLines} />
      <Section label="Education" lines={compact ? 2 : 2} />
      {compact && <Section label="Skills" lines={1} />}
    </div>
  );
}

export function CvTemplatePicker({ value, onChange }: { value: CVTemplate; onChange: (t: CVTemplate) => void }) {
  return (
    <div className="grid grid-cols-3 gap-3">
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
              <span className="absolute right-2 top-2 z-10 flex h-4 w-4 items-center justify-center rounded-full bg-brand text-brand-contrast">
                <CheckIcon size={11} strokeWidth={3} />
              </span>
            )}
            <Thumb template={tpl.key} />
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
