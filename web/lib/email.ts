// Gmail-backed transactional email for alert digests. Server-only.
// Requires GMAIL_USER (the full address) and GMAIL_APP_PASSWORD (a Google
// "App password", not the account password). No-op when unconfigured.
import nodemailer, { type Transporter } from "nodemailer";

const BRAND = "#2563EB";
const INK = "#0A0A0B";

export function emailConfigured(): boolean {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

export function emailFrom(): string {
  return process.env.GMAIL_USER || "";
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://sandhan.xyz").replace(/\/+$/, "");
}

let cached: Transporter | null = null;
function transport(): Transporter {
  if (cached) return cached;
  cached = nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD }
  });
  return cached;
}

function esc(s: string): string {
  return (s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export type DigestJob = {
  title: string; company: string; location: string; score: number; apply_link: string; source?: string;
};
export type DigestCircular = {
  title: string; organization: string | null; deadline: string | null; apply_link: string; reasons: string[];
};

function jobRow(j: DigestJob): string {
  return `
    <tr><td style="padding:12px 0;border-bottom:1px solid #eee;">
      <a href="${esc(j.apply_link)}" style="color:${INK};font-weight:700;font-size:15px;text-decoration:none;">${esc(j.title)}</a>
      <div style="color:#555;font-size:13px;margin-top:3px;">${esc(j.company)} · ${esc(j.location)}</div>
      <div style="margin-top:6px;">
        <span style="display:inline-block;background:#EEF2FF;color:${BRAND};font-size:12px;font-weight:700;padding:2px 8px;border-radius:6px;">${j.score}% match</span>
        ${j.source ? `<span style="color:#999;font-size:12px;margin-left:8px;">${esc(j.source)}</span>` : ""}
      </div>
    </td></tr>`;
}

function circRow(c: DigestCircular): string {
  const why = c.reasons.length ? `<div style="color:#555;font-size:12px;margin-top:5px;">Matches: ${esc(c.reasons.join(", "))}</div>` : "";
  const dl = c.deadline ? `<span style="color:#b91c1c;font-size:12px;margin-left:8px;">Closes ${esc(c.deadline)}</span>` : "";
  return `
    <tr><td style="padding:12px 0;border-bottom:1px solid #eee;">
      <a href="${esc(c.apply_link)}" style="color:${INK};font-weight:700;font-size:15px;text-decoration:none;">${esc(c.title)}</a>
      <div style="color:#555;font-size:13px;margin-top:3px;">${esc(c.organization || "")}${dl}</div>
      ${why}
    </td></tr>`;
}

function shell(inner: string): string {
  const site = siteUrl();
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;padding:24px 12px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
      <table role="presentation" width="100%" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e5e5e5;">
        <tr><td style="background:${INK};padding:18px 24px;">
          <span style="color:#fff;font-size:18px;font-weight:800;letter-spacing:-0.02em;">Sandhan</span>
          <span style="color:#9ca3af;font-size:14px;margin-left:6px;">সন্ধান</span>
        </td></tr>
        <tr><td style="padding:24px;">${inner}</td></tr>
        <tr><td style="padding:16px 24px;border-top:1px solid #eee;color:#999;font-size:12px;line-height:18px;">
          You're receiving this because email alerts are on in your Sandhan profile.
          <a href="${site}/profile" style="color:${BRAND};text-decoration:none;">Manage alerts</a> ·
          <a href="${site}" style="color:${BRAND};text-decoration:none;">Open Sandhan</a>
        </td></tr>
      </table>
    </td></tr></table>
  </body></html>`;
}

export function buildDigestHtml(opts: { name?: string; jobs: DigestJob[]; circulars: DigestCircular[] }): string {
  const { name, jobs, circulars } = opts;
  const greeting = name ? `Hi ${esc(name)},` : "Hi,";
  const parts: string[] = [
    `<p style="margin:0 0 16px;color:${INK};font-size:15px;">${greeting}</p>`,
    `<p style="margin:0 0 20px;color:#555;font-size:14px;line-height:22px;">New opportunities that match your profile:</p>`
  ];
  if (jobs.length) {
    parts.push(`<div style="color:${INK};font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:0.05em;margin:0 0 4px;">Jobs</div>`);
    parts.push(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${jobs.map(jobRow).join("")}</table>`);
  }
  if (circulars.length) {
    parts.push(`<div style="color:${INK};font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:0.05em;margin:${jobs.length ? "24px" : "0"} 0 4px;">Circulars</div>`);
    parts.push(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${circulars.map(circRow).join("")}</table>`);
  }
  parts.push(`<p style="margin:24px 0 0;color:#999;font-size:12px;">Always verify details on the employer's page before applying.</p>`);
  return shell(parts.join(""));
}

export async function sendDigest(to: string, opts: { name?: string; jobs: DigestJob[]; circulars: DigestCircular[] }): Promise<void> {
  const total = opts.jobs.length + opts.circulars.length;
  const subject = total === 1
    ? `New match on Sandhan: ${opts.jobs[0]?.title || opts.circulars[0]?.title || "opportunity"}`
    : `${total} new matches for you on Sandhan`;
  await transport().sendMail({
    from: `Sandhan <${emailFrom()}>`,
    to,
    subject,
    html: buildDigestHtml(opts)
  });
}

export async function sendTest(to: string): Promise<void> {
  await transport().sendMail({
    from: `Sandhan <${emailFrom()}>`,
    to,
    subject: "Sandhan email alerts — test",
    html: shell(`<p style="margin:0 0 12px;color:${INK};font-size:15px;font-weight:700;">Email alerts are working ✅</p>
      <p style="margin:0;color:#555;font-size:14px;line-height:22px;">This is a test from your Sandhan admin panel. Users with email alerts turned on will receive digests like this when a new job or circular matches their profile.</p>`)
  });
}
