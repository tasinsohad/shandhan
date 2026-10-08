import type { MetadataRoute } from "next";

// Web app manifest — makes Sandhan installable and is the basis for the
// Play Store (TWA) wrapper. Served at /manifest.webmanifest.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Sandhan — Find your next role",
    short_name: "Sandhan",
    description:
      "Search every job board at once — Bangladesh and worldwide. Match scores, saved jobs, government & company circulars, and alerts.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    lang: "en",
    dir: "ltr",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
    ]
  };
}
