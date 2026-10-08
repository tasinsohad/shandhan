// ATS-safe CV → PDF. Real, selectable text (Text nodes), single column, standard
// built-in fonts (Helvetica / Times) so no font downloads and clean parsing.
// Loaded dynamically on download so @react-pdf isn't in the initial bundle.
import { Document, Page, View, Text, Link, StyleSheet, pdf } from "@react-pdf/renderer";
import type { CV } from "./cv";
import { getTemplate, resolveColors, type TemplateSpec, type ResolvedColors } from "./cvTemplates";

const PAD_X = 44;
const PAD_Y = 36;

type S = ReturnType<typeof makeStyles>;

function makeStyles(t: TemplateSpec, c: ResolvedColors) {
  const head = t.serif ? "Times-Bold" : "Helvetica-Bold";
  const body = t.bodySerif ? "Times-Roman" : "Helvetica";
  const bodyBold = t.bodySerif ? "Times-Bold" : "Helvetica-Bold";
  const base = (t.dense ? 9.5 : 10.5) + (t.bodySerif ? 0.5 : 0);
  const gap = t.dense ? 6 : 9;
  const center = t.align === "center";

  const sectionTitle: Record<string, string | number> = {
    fontFamily: head, fontSize: base + 1, color: c.heading, textTransform: "uppercase",
    letterSpacing: 1, marginBottom: gap - 2, textAlign: t.sectionAlign
  };
  if (t.section === "rule") Object.assign(sectionTitle, { borderBottomWidth: 1, borderBottomColor: c.rule, paddingBottom: 2 });
  if (t.section === "double") Object.assign(sectionTitle, { borderTopWidth: 0.75, borderBottomWidth: 0.75, borderTopColor: c.rule, borderBottomColor: c.rule, paddingTop: 3, paddingBottom: 2 });
  if (t.section === "bar") Object.assign(sectionTitle, { backgroundColor: t.tint, paddingTop: 4, paddingBottom: 3, paddingHorizontal: 7 });
  if (t.section === "side") Object.assign(sectionTitle, { borderLeftWidth: 3, borderLeftColor: c.heading, paddingLeft: 7, paddingTop: 1 });
  // NB: keep letterSpacing modest — wide tracking makes PDF text extract as "S U M M A R Y",
  // which ATS parsers no longer recognise as a section heading.
  if (t.section === "plain") Object.assign(sectionTitle, { fontSize: base });

  return StyleSheet.create({
    page: { paddingVertical: PAD_Y, paddingHorizontal: PAD_X, fontFamily: body, fontSize: base, color: "#1a1a1a", lineHeight: 1.4 },
    band: { backgroundColor: c.band, marginTop: -PAD_Y, marginHorizontal: -PAD_X, paddingTop: 26, paddingBottom: 20, paddingHorizontal: PAD_X, marginBottom: 2 },
    name: { fontFamily: head, fontSize: t.dense ? 19 : 23, color: c.name, textAlign: center ? "center" : "left", lineHeight: 1.15 },
    headline: { fontFamily: bodyBold, fontSize: base + 1, color: c.headline, marginTop: 3, textAlign: center ? "center" : "left" },
    contact: { fontSize: base - 1.5, color: t.band ? "#d1d5db" : "#444444", marginTop: 4, textAlign: center ? "center" : "left" },
    section: { marginTop: gap + (t.section === "plain" ? 8 : 4) },
    sectionTitle: sectionTitle as any,
    item: { marginBottom: gap },
    rowBetween: { flexDirection: "row", justifyContent: "space-between" },
    itemTitle: { fontFamily: bodyBold, fontSize: base + 0.5, color: "#000000" },
    grow: { flex: 1, paddingRight: 8 },
    itemSub: { fontSize: base, color: "#333333" },
    dates: { fontSize: base - 1, color: "#666666" },
    bullet: { flexDirection: "row", marginTop: 2, paddingRight: 6 },
    bulletDot: { width: 10, fontSize: base },
    bulletText: { flex: 1, fontSize: base, color: c.text },
    text: { fontSize: base, color: c.text }
  });
}

function range(start: string, end: string, current: boolean): string {
  const e = current ? "Present" : end;
  if (start && e) return `${start} – ${e}`;
  return start || e || "";
}

function contactLine(cv: CV): string {
  return [cv.email, cv.phone, cv.location, cv.website, cv.linkedin].map((s) => (s || "").trim()).filter(Boolean).join("  •  ");
}

function Section({ title, styles, children }: { title: string; styles: S; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} minPresenceAhead={40}>{title}</Text>
      {children}
    </View>
  );
}

export function CvDocument({ cv }: { cv: CV }) {
  const t = getTemplate(cv.template);
  const styles = makeStyles(t, resolveColors(t, cv.colors));
  const hasExp = cv.experience.some((e) => e.title || e.company);
  const hasEdu = cv.education.some((e) => e.degree || e.school);
  const hasProj = cv.projects.some((p) => p.name);
  const skills = cv.skills.filter(Boolean);
  const certs = cv.certifications.filter(Boolean);
  const contact = contactLine(cv);

  const header = (
    <>
      <Text style={styles.name}>{cv.fullName || "Your Name"}</Text>
      {cv.headline ? <Text style={styles.headline}>{cv.headline}</Text> : null}
      {contact ? <Text style={styles.contact}>{contact}</Text> : null}
    </>
  );

  return (
    <Document author={cv.fullName || "Sandhan"} title={`${cv.fullName || "CV"} — CV`}>
      <Page size="A4" style={styles.page}>
        {t.band ? <View style={styles.band}>{header}</View> : header}

        {cv.summary ? (
          <Section title="Summary" styles={styles}>
            <Text style={styles.text}>{cv.summary}</Text>
          </Section>
        ) : null}

        {hasExp ? (
          <Section title="Experience" styles={styles}>
            {cv.experience.filter((e) => e.title || e.company).map((e) => (
              <View key={e.id} style={styles.item} wrap={false}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.itemTitle, styles.grow]}>{e.title}{e.company ? `, ${e.company}` : ""}</Text>
                  <Text style={styles.dates}>{range(e.start, e.end, e.current)}</Text>
                </View>
                {e.location ? <Text style={styles.itemSub}>{e.location}</Text> : null}
                {e.bullets.filter((b) => b.trim()).map((b, i) => (
                  <View key={i} style={styles.bullet}>
                    <Text style={styles.bulletDot}>•</Text>
                    <Text style={styles.bulletText}>{b.trim()}</Text>
                  </View>
                ))}
              </View>
            ))}
          </Section>
        ) : null}

        {hasEdu ? (
          <Section title="Education" styles={styles}>
            {cv.education.filter((e) => e.degree || e.school).map((e) => (
              <View key={e.id} style={styles.item} wrap={false}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.itemTitle, styles.grow]}>{e.degree}</Text>
                  <Text style={styles.dates}>{range(e.start, e.end, false)}</Text>
                </View>
                {(e.school || e.location) ? <Text style={styles.itemSub}>{[e.school, e.location].filter(Boolean).join(" — ")}</Text> : null}
                {e.details ? <Text style={styles.itemSub}>{e.details}</Text> : null}
              </View>
            ))}
          </Section>
        ) : null}

        {skills.length ? (
          <Section title="Skills" styles={styles}>
            <Text style={styles.text}>{skills.join("  •  ")}</Text>
          </Section>
        ) : null}

        {hasProj ? (
          <Section title="Projects" styles={styles}>
            {cv.projects.filter((p) => p.name).map((p) => (
              <View key={p.id} style={styles.item} wrap={false}>
                <Text style={styles.itemTitle}>{p.name}</Text>
                {p.link ? <Link src={/^https?:\/\//.test(p.link) ? p.link : `https://${p.link}`} style={styles.dates}>{p.link}</Link> : null}
                {p.description ? <Text style={styles.itemSub}>{p.description}</Text> : null}
              </View>
            ))}
          </Section>
        ) : null}

        {certs.length ? (
          <Section title="Certifications" styles={styles}>
            {certs.map((c, i) => (
              <View key={i} style={styles.bullet}>
                <Text style={styles.bulletDot}>•</Text>
                <Text style={styles.bulletText}>{c}</Text>
              </View>
            ))}
          </Section>
        ) : null}
      </Page>
    </Document>
  );
}

export async function downloadCV(cv: CV): Promise<void> {
  const blob = await pdf(<CvDocument cv={cv} />).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safe = (cv.fullName || "CV").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-") || "CV";
  a.href = url;
  a.download = `${safe}-CV.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
