import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Noto_Sans_Bengali } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { AuthProvider } from "../lib/auth";
import { MembershipProvider } from "../lib/membership";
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

const SITE = "https://www.sandhan.xyz";
const TITLE = "Sandhan (সন্ধান) — Find your next role across the web";
const DESCRIPTION =
  "Sandhan — Bengali for “the search” — scans many free public job boards at once, from Bangladesh to fully remote, straight from your browser. Filter by remote, onsite, or hybrid. No account needed to look.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  applicationName: "Sandhan",
  title: TITLE,
  description: DESCRIPTION,
  // Without these, link previews pick whatever image they find on the page.
  openGraph: {
    type: "website",
    url: SITE,
    siteName: "Sandhan",
    title: TITLE,
    description: DESCRIPTION,
    locale: "en_US",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Sandhan — every job board, one search" }]
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/og.png"] },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icons/icon-96.png", sizes: "96x96", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }
    ],
    shortcut: "/favicon.ico",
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
      <head>
        {/* Mark the page with the visitor's version before first paint so
            version-specific navigation never flashes. */}
        <script dangerouslySetInnerHTML={{ __html: `try{document.documentElement.dataset.region=/(?:^|; )sandhan-region=ph(?:;|$)/.test(document.cookie)?"ph":"bd"}catch(e){}` }} />
      </head>
      <body className="font-sans antialiased">
        <LangProvider>
          <AuthProvider><MembershipProvider>{children}</MembershipProvider></AuthProvider>
          <PWA />
          <ActivityTracker />
        </LangProvider>
        <Analytics />
      </body>
    </html>
  );
}
