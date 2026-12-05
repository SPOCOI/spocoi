import type { Metadata } from "next";
import { locales, localizedHref, defaultLocale, type Locale } from "@/i18n/config";

/** The host search engines should index. `www`, not the apex: spocoi.com
 *  308-redirects to www.spocoi.com, and a canonical, sitemap or robots.txt
 *  pointing at a redirecting host tells crawlers to index the wrong URL. */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.spocoi.com";

/** Canonical + hreflang for one page. `path` is locale-stripped ("/pricing").
 *  Without these, the Romanian and English versions of a page look like
 *  near-duplicates competing with each other. */
export function pageAlternates(path: string, locale: Locale): NonNullable<Metadata["alternates"]> {
  const languages: Record<string, string> = {};
  for (const l of locales) languages[l] = localizedHref(path, l);
  languages["x-default"] = localizedHref(path, defaultLocale);
  return { canonical: localizedHref(path, locale), languages };
}
