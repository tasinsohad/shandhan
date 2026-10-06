import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Noto_Sans_Bengali } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { AuthProvider } from "../lib/auth";
import "./globals.css";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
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
  themeColor: "#ffffff"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${bengali.variable}`}>
      <body className="font-sans antialiased">
        <AuthProvider>{children}</AuthProvider>
        <Analytics />
      </body>
    </html>
  );
}
