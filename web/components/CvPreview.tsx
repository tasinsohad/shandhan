"use client";
import type { CSSProperties } from "react";
import type { CV } from "../lib/cv";
import { getTemplate, type TemplateSpec } from "../lib/cvTemplates";

// On-screen preview of the CV — single column, mirrors the ATS PDF layout.
function range(start: string, end: string, current: boolean) {
  const e = current ? "Present" : end;
  return start && e ? `${start} – ${e}` : start || e || "";
}

const SERIF = "Georgia, 'Times New Roman', Times, serif";
const SANS = "Helvetica, Arial, sans-serif";

/** Inline style for a section heading, per template. Shared with the picker. */
export function sectionTitleStyle(t: TemplateSpec, scale = 1): CSSProperties {
  const s: CSSProperties = {
    color: t.accent, textAlign: t.sectionAlign, fontFamily: t.serif ? SERIF : SANS,
    fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.09em"
  };
  const px = (n: number) => `${n * scale}px`;
  if (t.section === "rule") Object.assign(s, { borderBottom: `${px(1)} solid ${t.rule}`, paddingBottom: px(3) });
  if (t.section === "double") Object.assign(s, { borderTop: `${px(1)} solid ${t.rule}`, borderBottom: `${px(1)} solid ${t.rule}`, padding: `${px(4)} 0 ${px(3)}` });
  if (t.section === "bar") Object.assign(s, { background: t.tint, padding: `${px(5)} ${px(9)} ${px(4)}` });
  if (t.section === "side") Object.assign(s, { borderLeft: `${px(4)} solid ${t.accent}`, paddingLeft: px(9) });
  if (t.section === "plain") Object.assign(s, { letterSpacing: "0.12em" });
  return s;
}

export function CvPreview({ cv }: { cv: CV }) {
  const t = getTemplate(cv.template);
  const center = t.align === "center";
  const contact = [cv.email, cv.phone, cv.location, cv.website, cv.linkedin].map((s) => (s || "").trim()).filter(Boolean);

  const exp = cv.experience.filter((e) => e.title || e.company);
  const edu = cv.education.filter((e) => e.degree || e.school);
  const proj = cv.projects.filter((p) => p.name);
  const skills = cv.skills.filter(Boolean);
  const certs = cv.certifications.filter(Boolean);

  const Title = ({ children }: { children: React.ReactNode }) => (
    <h3 className="mb-2 text-[11.5px]" style={sectionTitleStyle(t)}>{children}</h3>
  );
  const gap = t.dense ? "mt-4" : t.section === "plain" ? "mt-7" : "mt-5";

  const header = (
    <div style={{ textAlign: center ? "center" : "left" }}>
      <div className="text-[27px] font-extrabold leading-tight tracking-tight" style={{ color: t.band ? "#fff" : "#000", fontFamily: t.serif ? SERIF : SANS }}>
        {cv.fullName || "Your Name"}
      </div>
      {cv.headline && <div className="mt-0.5 text-[14px] font-semibold" style={{ color: t.band ? "#e5e7eb" : t.accent }}>{cv.headline}</div>}
      {contact.length > 0 && <div className="mt-1 text-[11.5px]" style={{ color: t.band ? "#d1d5db" : "#555" }}>{contact.join("  •  ")}</div>}
    </div>
  );

  return (
    <div
      className={`mx-auto w-full max-w-[720px] overflow-hidden bg-white px-10 py-9 text-[#1a1a1a] shadow-sm ring-1 ring-line ${t.dense ? "text-[11.5px] leading-snug" : "text-[12.5px] leading-relaxed"}`}
      style={{ fontFamily: t.bodySerif ? SERIF : SANS }}
    >
      {t.band ? <div className="-mx-10 -mt-9 mb-1 px-10 pb-6 pt-8" style={{ background: t.accent }}>{header}</div> : header}

      {cv.summary && (
        <section className={gap}><Title>Summary</Title><p className="text-[#222]">{cv.summary}</p></section>
      )}

      {exp.length > 0 && (
        <section className={gap}>
          <Title>Experience</Title>
          <div className="space-y-3">
            {exp.map((e) => (
              <div key={e.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-bold text-black">{e.title}{e.company ? `, ${e.company}` : ""}</span>
                  <span className="shrink-0 text-[11px] text-[#666]">{range(e.start, e.end, e.current)}</span>
                </div>
                {e.location && <div className="text-[#333]">{e.location}</div>}
                <ul className="mt-1 space-y-0.5">
                  {e.bullets.filter((b) => b.trim()).map((b, i) => (
                    <li key={i} className="flex gap-1.5"><span>•</span><span>{b}</span></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {edu.length > 0 && (
        <section className={gap}>
          <Title>Education</Title>
          <div className="space-y-2">
            {edu.map((e) => (
              <div key={e.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-bold text-black">{e.degree}</span>
                  <span className="shrink-0 text-[11px] text-[#666]">{range(e.start, e.end, false)}</span>
                </div>
                {(e.school || e.location) && <div className="text-[#333]">{[e.school, e.location].filter(Boolean).join(" — ")}</div>}
                {e.details && <div className="text-[#333]">{e.details}</div>}
              </div>
            ))}
          </div>
        </section>
      )}

      {skills.length > 0 && (
        <section className={gap}><Title>Skills</Title><p className="text-[#222]">{skills.join("  •  ")}</p></section>
      )}

      {proj.length > 0 && (
        <section className={gap}>
          <Title>Projects</Title>
          <div className="space-y-2">
            {proj.map((p) => (
              <div key={p.id}>
                <span className="font-bold text-black">{p.name}</span>
                {p.link && <div className="text-[11px] text-[#666]">{p.link}</div>}
                {p.description && <div className="text-[#333]">{p.description}</div>}
              </div>
            ))}
          </div>
        </section>
      )}

      {certs.length > 0 && (
        <section className={gap}>
          <Title>Certifications</Title>
          <ul className="space-y-0.5">{certs.map((c, i) => <li key={i} className="flex gap-1.5"><span>•</span><span>{c}</span></li>)}</ul>
        </section>
      )}
    </div>
  );
}
