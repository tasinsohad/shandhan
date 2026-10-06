import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Bengali } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap"
});

const bengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  weight: ["500", "600", "700"],
  variable: "--font-bengali",
  display: "swap"
});

export const metadata: Metadata = {
  title: "Sandhan (সন্ধান) — Find your next role across the web",
  description:
    "Sandhan — Bengali for “the search” — scans a dozen free public job boards at once (LinkedIn, bdjobs, Greenhouse, Ashby, Lever, The Muse, Arbeitnow, Remotive, RemoteOK, Jobicy, Himalayas, We Work Remotely, Hacker News) straight from your browser. Filter by remote/onsite/hybrid. No account needed.",
  icons: { icon: "/favicon.svg" }
};

export const viewport: Viewport = {
  themeColor: "#f6f7f9"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${bengali.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
