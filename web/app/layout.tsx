import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Noto_Sans_Bengali } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { AuthProvider } from "../lib/auth";
import { LangProvider } from "../lib/i18n";
import { PWA } from "../components/PWA";
import { ActivityTracker } from "../components/ActivityTracker";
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
  applicationName: "Sandhan",
  title: "Sandhan (সন্ধান) — Find your next role across the web",
  description:
    "Sandhan — Bengali for “the search” — scans many free public job boards at once, from Bangladesh to fully remote, straight from your browser. Filter by remote, onsite, or hybrid. No account needed to look.",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }
    ],
    apple: "/icons/apple-touch-icon.png"
  },
  appleWebApp: { capable: true, title: "Sandhan", statusBarStyle: "default" }
};

export const viewport: Viewport = {
  themeColor: "#ffffff"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${bengali.variable}`}>
      <body className="font-sans antialiased">
        <LangProvider>
          <AuthProvider>{children}</AuthProvider>
          <PWA />
          <ActivityTracker />
        </LangProvider>
        <Analytics />
      </body>
    </html>
  );
}
