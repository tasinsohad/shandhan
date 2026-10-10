// Sandhan runs two versions from one site: the free Bangladesh version (also
// the default everywhere else) and the paid Philippines version.
export type Region = "bd" | "ph";

export const REGION_COOKIE = "sandhan-region";

/** Free Philippines accounts: searches per day, and results shown per search. */
export const FREE_SEARCHES_PER_DAY = 3;
export const FREE_RESULTS = 3;

export function regionFromCountry(country?: string | null): Region {
  return (country || "").toUpperCase() === "PH" ? "ph" : "bd";
}

/** The visitor's version as the middleware recorded it (browser only). */
export function readRegionCookie(): Region {
  if (typeof document === "undefined") return "bd";
  return new RegExp(`(?:^|; )${REGION_COOKIE}=ph(?:;|$)`).test(document.cookie) ? "ph" : "bd";
}
