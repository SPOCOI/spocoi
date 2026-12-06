export type Region = "MD" | "RO" | "UE";

export const REGION_HEADER = "x-spocoi-region";

/** Vercel's edge sets this on every request it serves, replacing anything
 * the browser sent under the same name. */
export const GEO_COUNTRY_HEADER = "x-vercel-ip-country";

export function resolveRegion(country?: string): Region {
  if (country === "RO") return "RO";
  if (country === "MD") return "MD";
  if (!country) return "MD"; // local dev / no geo signal from Vercel — fall back to home market
  return "UE"; // any other country buys at the "restul UE" price
}

/**
 * The region a price is shown and charged in. It is read from the edge's
 * own country header, never from a header the browser could have written,
 * so nobody can pick the cheapest region for themselves. Where the edge
 * gave no country, the live site charges the standard price; only local
 * development falls back to the home market.
 */
export function resolvePricingRegion(
  headers: { get(name: string): string | null },
  production: boolean = process.env.NODE_ENV === "production",
): Region {
  const country = headers.get(GEO_COUNTRY_HEADER)?.trim().toUpperCase();
  if (!country) return production ? "UE" : "MD";
  return resolveRegion(country);
}
