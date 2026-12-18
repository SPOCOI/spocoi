import type { MetadataRoute } from "next";
import { locales, localizedHref } from "@/i18n/config";
import { SITE_URL } from "@/lib/site";
import { START_PATH } from "@/lib/signups";


// Only public, indexable marketing pages — /chat, /account, /admin are
// behind auth (or internal), and /pret-test, /dezabonare are already
// noindex, so none of them belong in a sitemap meant to drive crawling.
const PUBLIC_PATHS = [
  "/",
  "/pricing",
  "/legal/privacy",
  "/legal/terms",
  "/legal/ai-disclaimer",
  "/login",
  START_PATH,
];

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];

  for (const path of PUBLIC_PATHS) {
    for (const locale of locales) {
      entries.push({
        url: `${SITE_URL}${localizedHref(path, locale)}`,
        alternates: {
          languages: Object.fromEntries(
            locales.map((l) => [l, `${SITE_URL}${localizedHref(path, l)}`]),
          ),
        },
      });
    }
  }

  return entries;
}
