// One source of truth for CV template designs. The PDF (lib/cvPdf), the live
// preview (components/CvPreview) and the picker thumbnails all read these specs,
// so a template looks the same everywhere. Every template is single-column with
// real text and built-in fonts, which is what keeps them ATS-parseable.

export type CVTemplate =
  | "classic" | "compact" | "modern" | "executive" | "minimal" | "bold" | "elegant" | "tech";

/** How a section heading ("Experience", "Education"…) is drawn. */
export type SectionStyle = "rule" | "double" | "bar" | "side" | "plain";

export type TemplateSpec = {
  key: CVTemplate;
  label: string;
  note: string;
  accent: string;        // headings, headline
  tint: string;          // light fill used by the "bar" section style
  rule: string;          // colour of section rules
  serif: boolean;        // name + headings in a serif face
  bodySerif: boolean;    // body text in a serif face
  align: "left" | "center"; // header (name / contact) alignment
  sectionAlign: "left" | "center";
  section: SectionStyle;
  band: boolean;         // name block sits on a solid accent band
  dense: boolean;        // tighter type + spacing
};

export const CV_TEMPLATES: TemplateSpec[] = [
  { key: "classic", label: "Classic", note: "Timeless, serif headings",
    accent: "#111827", tint: "#f3f4f6", rule: "#cfcfd4", serif: true, bodySerif: false,
    align: "left", sectionAlign: "left", section: "rule", band: false, dense: false },
  { key: "modern", label: "Modern", note: "Clean with teal accents",
    accent: "#0d9488", tint: "#ccfbf1", rule: "#0d9488", serif: false, bodySerif: false,
    align: "left", sectionAlign: "left", section: "rule", band: false, dense: false },
  { key: "executive", label: "Executive", note: "Centered, formal, navy",
    accent: "#1e3a5f", tint: "#e6ecf3", rule: "#1e3a5f", serif: true, bodySerif: true,
    align: "center", sectionAlign: "center", section: "double", band: false, dense: false },
  { key: "bold", label: "Bold", note: "Dark header band",
    accent: "#1f2937", tint: "#e5e7eb", rule: "#1f2937", serif: false, bodySerif: false,
    align: "left", sectionAlign: "left", section: "bar", band: true, dense: false },
  { key: "tech", label: "Tech", note: "Blue side-accent headings",
    accent: "#2563eb", tint: "#dbeafe", rule: "#2563eb", serif: false, bodySerif: false,
    align: "left", sectionAlign: "left", section: "side", band: false, dense: false },
  { key: "elegant", label: "Elegant", note: "Centered serif, burgundy",
    accent: "#7f1d1d", tint: "#f6e8e8", rule: "#7f1d1d", serif: true, bodySerif: true,
    align: "center", sectionAlign: "center", section: "rule", band: false, dense: false },
  { key: "minimal", label: "Minimal", note: "Airy, no lines",
    accent: "#4b5563", tint: "#f3f4f6", rule: "#e5e7eb", serif: false, bodySerif: false,
    align: "left", sectionAlign: "left", section: "plain", band: false, dense: false },
  { key: "compact", label: "Compact", note: "Fits more on one page",
    accent: "#111827", tint: "#f3f4f6", rule: "#cfcfd4", serif: false, bodySerif: false,
    align: "left", sectionAlign: "left", section: "rule", band: false, dense: true }
];

/** Spec for a template key; unknown/legacy keys fall back to Classic. */
export function getTemplate(key: string | undefined): TemplateSpec {
  return CV_TEMPLATES.find((t) => t.key === key) ?? CV_TEMPLATES[0];
}

/* ---------------- per-CV colour overrides ---------------- */

/** Parts of a CV whose colour the user can change by clicking them in the preview. */
export type ColorTarget = "name" | "headline" | "heading" | "text" | "band";
export type ColorOverrides = Partial<Record<ColorTarget, string>>;

export const COLOR_TARGET_LABELS: Record<ColorTarget, string> = {
  name: "Name", headline: "Headline", heading: "Section headings", text: "Body text", band: "Header background"
};

export type ResolvedColors = {
  name: string; headline: string; heading: string; rule: string; text: string; band: string; tint: string;
};

/** Final colours for a CV: the template's defaults with the user's overrides on top. */
export function resolveColors(t: TemplateSpec, o: ColorOverrides | undefined): ResolvedColors {
  // Ignore anything that isn't a plain hex colour (stored data is user-controlled).
  const c: ColorOverrides = {};
  for (const k of Object.keys(o ?? {}) as ColorTarget[]) if (isHexColor(o![k])) c[k] = o![k];
  return {
    name: c.name ?? (t.band ? "#ffffff" : "#000000"),
    headline: c.headline ?? (t.band ? "#e5e7eb" : t.accent),
    heading: c.heading ?? t.accent,
    rule: c.heading ?? t.rule,       // rules / side bars follow the heading colour
    text: c.text ?? "#222222",
    band: c.band ?? t.accent,
    tint: t.tint
  };
}

/** Only accept #rgb / #rrggbb so stored values are always safe to render. */
export function isHexColor(v: unknown): v is string {
  return typeof v === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v);
}
