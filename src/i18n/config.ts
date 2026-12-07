/** Every language the code knows how to speak. */
export const allLocales = ["ro", "en", "fr", "de", "it"] as const;
export type Locale = (typeof allLocales)[number];

/** French, German and Italian are built but stay switched off until Daniel
 *  turns them on (their tone has not been read by a native speaker yet). */
const NEW_LOCALES_ON = process.env.NEXT_PUBLIC_NEW_LOCALES === "true";

/** The languages a visitor can actually reach. */
export const locales: readonly Locale[] = NEW_LOCALES_ON ? allLocales : ["ro", "en"];

/** Texts that exist only in Romanian and English (the AI's instructions,
 *  emails, legal pages) fall back to English for the other languages. */
export function baseLocale(locale: Locale): "ro" | "en" {
  return locale === "ro" ? "ro" : "en";
}
export const defaultLocale: Locale = "ro";

/** Request header the proxy sets so the root layout can put the right
 *  `lang` on <html> in the server-rendered page, not only after hydration. */
export const LOCALE_HEADER = "x-spocoi-locale";

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

/** Strips a leading /en (or any non-default locale prefix) from a pathname. */
export function stripLocalePrefix(pathname: string): string {
  for (const locale of locales) {
    if (locale === defaultLocale) continue;
    if (pathname === `/${locale}`) return "/";
    if (pathname.startsWith(`/${locale}/`)) return pathname.slice(locale.length + 1);
  }
  return pathname;
}

/** Builds the href for `basePath` (already locale-stripped) in `locale`. */
export function localizedHref(basePath: string, locale: Locale): string {
  if (locale === defaultLocale) return basePath;
  return basePath === "/" ? `/${locale}` : `/${locale}${basePath}`;
}

/** The tag for dates, times and Open Graph in each language. */
export const LOCALE_TAG: Record<Locale, string> = {
  ro: "ro-RO",
  en: "en-US",
  fr: "fr-FR",
  de: "de-DE",
  it: "it-IT",
};

/** Set only when the visitor picks a language themselves, so the choice
 *  outlasts the guess made from where they are. */
export const LOCALE_COOKIE = "spocoi-locale";

/** Countries with one main language we speak. Belgium, Switzerland and
 *  Luxembourg have several, so there the browser's language decides. */
const COUNTRY_LOCALE: Record<string, Locale> = {
  RO: "ro",
  MD: "ro",
  FR: "fr",
  MC: "fr",
  DE: "de",
  AT: "de",
  LI: "de",
  IT: "it",
  SM: "it",
  VA: "it",
};

/** The first language in an Accept-Language header that we speak. */
function browserLocale(acceptLanguage: string | null | undefined): Locale | null {
  if (!acceptLanguage) return null;
  const wanted = acceptLanguage
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { code: tag.slice(0, 2).toLowerCase(), q: q ? Number(q) : 1 };
    })
    .filter((entry) => entry.q > 0)
    .sort((a, b) => b.q - a.q);
  for (const { code } of wanted) if (isLocale(code)) return code;
  return null;
}

/**
 * The language a first-time visitor sees on an address with no language in
 * it. Their own earlier choice wins. A browser set to Romanian keeps
 * Romanian wherever the person is: the diaspora is who the site was built
 * for. Otherwise the country decides, then the browser, then English.
 */
export function preferredLocale(input: {
  cookie?: string | null;
  acceptLanguage?: string | null;
  country?: string | null;
}): Locale {
  if (input.cookie && isLocale(input.cookie)) return input.cookie;
  const browser = browserLocale(input.acceptLanguage);
  if (browser === "ro") return "ro";
  const byCountry = input.country ? COUNTRY_LOCALE[input.country.toUpperCase()] : undefined;
  if (byCountry && isLocale(byCountry)) return byCountry;
  if (browser) return browser;
  // A browser in a language we do not speak is likelier to read English
  // than Romanian. No language at all (a crawler) keeps the default.
  return input.acceptLanguage && isLocale("en") ? "en" : defaultLocale;
}

/** The language prefix an address starts with, if it is one we serve. */
/**
 * The language a phone app asked for. The apps carry all five languages and
 * have no switch of their own, so this does not look at the site's switch.
 */
export function appLocale(acceptLanguage: string | null | undefined): Locale {
  const code = acceptLanguage?.trim().toLowerCase().slice(0, 2) ?? "";
  return (allLocales as readonly string[]).includes(code) ? (code as Locale) : defaultLocale;
}

export function localeFromPath(pathname: string): Locale | null {
  const first = pathname.split("/")[1] ?? "";
  return first !== defaultLocale && isLocale(first) ? first : null;
}
