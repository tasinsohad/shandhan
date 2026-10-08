"use client";
import type { CV } from "../lib/cv";

// On-screen preview of the CV — single column, mirrors the ATS PDF layout.
function range(start: string, end: string, current: boolean) {
  const e = current ? "Present" : end;
  return start && e ? `${start} – ${e}` : start || e || "";
}

export function CvPreview({ cv }: { cv: CV }) {
  const accent = cv.template === "modern" ? "#0d9488" : "#111827";
  const serif = cv.template === "classic";
  const compact = cv.template === "compact";
  const contact = [cv.email, cv.phone, cv.location, cv.website, cv.linkedin].map((s) => (s || "").trim()).filter(Boolean);

  const exp = cv.experience.filter((e) => e.title || e.company);
  const edu = cv.education.filter((e) => e.degree || e.school);
  const proj = cv.projects.filter((p) => p.name);
  const skills = cv.skills.filter(Boolean);
  const certs = cv.certifications.filter(Boolean);

  const Title = ({ children }: { children: React.ReactNode }) => (
    <h3
      className={`mb-2 border-b pb-1 text-[11px] font-bold uppercase tracking-[0.1em] ${serif ? "font-serif" : ""}`}
      style={{ color: accent, borderColor: cv.template === "modern" ? accent : "#d4d4d8" }}
    >
      {children}
    </h3>
  );

  return (
    <div
      className={`mx-auto w-full max-w-[720px] bg-white px-10 py-9 text-[12.5px] leading-relaxed text-[#1a1a1a] shadow-sm ring-1 ring-line ${compact ? "text-[11.5px] leading-snug" : ""}`}
      style={{ fontFamily: "Helvetica, Arial, sans-serif" }}
    >
      <div className={`text-[26px] font-extrabold tracking-tight text-black ${serif ? "font-serif" : ""}`}>
        {cv.fullName || "Your Name"}
      </div>
      {cv.headline && <div className="mt-0.5 text-[14px] font-semibold" style={{ color: accent }}>{cv.headline}</div>}
      {contact.length > 0 && <div className="mt-1 text-[11.5px] text-[#555]">{contact.join("  •  ")}</div>}

      {cv.summary && (
        <section className="mt-5"><Title>Summary</Title><p className="text-[#222]">{cv.summary}</p></section>
      )}

      {exp.length > 0 && (
        <section className="mt-5">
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
                  {e.bullets.filter(Boolean).map((b, i) => (
                    <li key={i} className="flex gap-1.5"><span>•</span><span>{b}</span></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {edu.length > 0 && (
        <section className="mt-5">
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
        <section className="mt-5"><Title>Skills</Title><p className="text-[#222]">{skills.join("  •  ")}</p></section>
      )}

      {proj.length > 0 && (
        <section className="mt-5">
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
        <section className="mt-5">
          <Title>Certifications</Title>
          <ul className="space-y-0.5">{certs.map((c, i) => <li key={i} className="flex gap-1.5"><span>•</span><span>{c}</span></li>)}</ul>
        </section>
      )}
    </div>
  );
}
