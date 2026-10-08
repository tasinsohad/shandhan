// ATS-safe CV → PDF. Real, selectable text (Text nodes), single column, standard
// built-in fonts (Helvetica / Times-Roman) so no font downloads and clean parsing.
// Loaded dynamically on download so @react-pdf isn't in the initial bundle.
import { Document, Page, View, Text, Link, StyleSheet, pdf } from "@react-pdf/renderer";
import type { CV, CVTemplate } from "./cv";

type S = ReturnType<typeof makeStyles>;

function makeStyles(template: CVTemplate) {
  const accent = template === "modern" ? "#0d9488" : "#111111";
  const headingFont = template === "classic" ? "Times-Roman" : "Helvetica";
  const base = template === "compact" ? 9.5 : 10.5;
  const gap = template === "compact" ? 6 : 9;
  return StyleSheet.create({
    page: { paddingVertical: 36, paddingHorizontal: 44, fontFamily: "Helvetica", fontSize: base, color: "#1a1a1a", lineHeight: 1.4 },
    name: { fontFamily: headingFont, fontSize: template === "compact" ? 19 : 22, fontWeight: 700, color: "#000", letterSpacing: template === "modern" ? 0.5 : 0 },
    headline: { fontSize: base + 1, color: accent, marginTop: 2, fontWeight: 600 },
    contact: { fontSize: base - 1.5, color: "#444", marginTop: 4 },
    section: { marginTop: gap + 4 },
    sectionTitle: { fontFamily: headingFont, fontSize: base + 1.5, fontWeight: 700, color: accent, textTransform: "uppercase", letterSpacing: 1, borderBottomWidth: 1, borderBottomColor: template === "modern" ? accent : "#cccccc", paddingBottom: 2, marginBottom: gap - 2 },
    item: { marginBottom: gap },
    rowBetween: { flexDirection: "row", justifyContent: "space-between" },
    itemTitle: { fontSize: base + 0.5, fontWeight: 700, color: "#000" },
    itemSub: { fontSize: base, color: "#333" },
    dates: { fontSize: base - 1, color: "#666" },
    bullet: { flexDirection: "row", marginTop: 2, paddingRight: 6 },
    bulletDot: { width: 10, fontSize: base },
    bulletText: { flex: 1, fontSize: base },
    skills: { fontSize: base, color: "#222" },
    summaryText: { fontSize: base, color: "#222" }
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
    <View style={styles.section} wrap={false}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function CvDocument({ cv }: { cv: CV }) {
  const styles = makeStyles(cv.template);
  const hasExp = cv.experience.some((e) => e.title || e.company);
  const hasEdu = cv.education.some((e) => e.degree || e.school);
  const hasProj = cv.projects.some((p) => p.name);
  const skills = cv.skills.filter(Boolean);
  const certs = cv.certifications.filter(Boolean);

  return (
    <Document author={cv.fullName || "Sandhan"} title={`${cv.fullName || "CV"} — CV`}>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <Text style={styles.name}>{cv.fullName || "Your Name"}</Text>
        {cv.headline ? <Text style={styles.headline}>{cv.headline}</Text> : null}
        {contactLine(cv) ? <Text style={styles.contact}>{contactLine(cv)}</Text> : null}

        {cv.summary ? (
          <Section title="Summary" styles={styles}>
            <Text style={styles.summaryText}>{cv.summary}</Text>
          </Section>
        ) : null}

        {hasExp ? (
          <Section title="Experience" styles={styles}>
            {cv.experience.filter((e) => e.title || e.company).map((e) => (
              <View key={e.id} style={styles.item} wrap={false}>
                <View style={styles.rowBetween}>
                  <Text style={styles.itemTitle}>{e.title}{e.company ? `, ${e.company}` : ""}</Text>
                  <Text style={styles.dates}>{range(e.start, e.end, e.current)}</Text>
                </View>
                {e.location ? <Text style={styles.itemSub}>{e.location}</Text> : null}
                {e.bullets.filter(Boolean).map((b, i) => (
                  <View key={i} style={styles.bullet}>
                    <Text style={styles.bulletDot}>•</Text>
                    <Text style={styles.bulletText}>{b}</Text>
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
                  <Text style={styles.itemTitle}>{e.degree}</Text>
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
            <Text style={styles.skills}>{skills.join("  •  ")}</Text>
          </Section>
        ) : null}

        {hasProj ? (
          <Section title="Projects" styles={styles}>
            {cv.projects.filter((p) => p.name).map((p) => (
              <View key={p.id} style={styles.item} wrap={false}>
                <Text style={styles.itemTitle}>{p.name}</Text>
                {p.link ? <Link src={p.link} style={styles.dates}>{p.link}</Link> : null}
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
