// Generates PWA / Play Store app icons from the Sandhan compass-star mark.
// Run: node scripts/gen-icons.mjs  (outputs to public/icons/)
import sharp from "sharp";
import { mkdirSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");
mkdirSync(outDir, { recursive: true });

// Standard icon: rounded ink tile + two-tone compass star (matches favicon.svg).
const standard = `<svg width="512" height="512" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
  <rect width="64" height="64" rx="16" fill="#0A0A0B"/>
  <path d="M32 10 L25 25 L10 32 L25 39 L32 54 Z" fill="#5B8CFF"/>
  <path d="M32 10 L39 25 L54 32 L39 39 L32 54 Z" fill="#FFFFFF"/>
  <circle cx="32" cy="32" r="2.6" fill="#0A0A0B"/>
</svg>`;

// Maskable: full-bleed ink background, star shrunk ~18% so it stays inside the
// maskable safe zone under any launcher mask (circle / squircle).
const maskable = `<svg width="512" height="512" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
  <rect width="64" height="64" fill="#0A0A0B"/>
  <path d="M32 13.96 L26.26 26.26 L13.96 32 L26.26 37.74 L32 50.04 Z" fill="#5B8CFF"/>
  <path d="M32 13.96 L37.74 26.26 L50.04 32 L37.74 37.74 L32 50.04 Z" fill="#FFFFFF"/>
  <circle cx="32" cy="32" r="2.13" fill="#0A0A0B"/>
</svg>`;

const jobs = [
  { svg: standard, size: 192, file: "icon-192.png" },
  { svg: standard, size: 512, file: "icon-512.png" },
  { svg: maskable, size: 512, file: "icon-maskable-512.png" },
  { svg: maskable, size: 180, file: "apple-touch-icon.png" }
];

for (const j of jobs) {
  await sharp(Buffer.from(j.svg)).resize(j.size, j.size).png().toFile(join(outDir, j.file));
  console.log("wrote", j.file, `${j.size}x${j.size}`);
}
console.log("done →", outDir);
