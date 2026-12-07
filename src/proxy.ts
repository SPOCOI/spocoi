import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { geolocation } from "@vercel/functions";
import { REGION_HEADER, resolveRegion } from "@/lib/region";
import { CRISIS_ZONE_HEADER, resolveCrisisZone } from "@/lib/crisis";
import {
  defaultLocale,
  LOCALE_COOKIE,
  LOCALE_HEADER,
  localeFromPath,
  localizedHref,
  locales,
  preferredLocale,
} from "@/i18n/config";

/** Pages a first-time visitor lands on; the rest are reached from these,
 *  already in a language, or belong to someone signed in. */
const GUESS_LANGUAGE_ON = new Set([
  "/",
  "/pricing",
  "/waitlist",
  "/login",
  "/signup",
  "/legal/ai-disclaimer",
  "/legal/privacy",
  "/legal/terms",
]);

export async function proxy(request: NextRequest) {
  const { country } = geolocation(request);
  const region = resolveRegion(country);

  const headers = new Headers(request.headers);
  headers.set(REGION_HEADER, region);
  headers.set(CRISIS_ZONE_HEADER, resolveCrisisZone(country, region));

  const { pathname } = request.nextUrl;
  const prefixLocale = localeFromPath(pathname);
  const hasLocalePrefix = prefixLocale !== null;

  // An address with no language in it is Romanian. Someone arriving for the
  // first time from France, Germany or Italy is sent to their own language
  // instead, unless they chose one before. Off until the new languages are on.
  if (!hasLocalePrefix && locales.length > 2 && request.method === "GET" && GUESS_LANGUAGE_ON.has(pathname)) {
    const guess = preferredLocale({
      cookie: request.cookies.get(LOCALE_COOKIE)?.value,
      acceptLanguage: request.headers.get("accept-language"),
      country,
    });
    if (guess !== defaultLocale) {
      const url = request.nextUrl.clone();
      url.pathname = localizedHref(pathname, guess);
      const redirect = NextResponse.redirect(url, 307);
      // The same address answers differently by visitor; caches must not share it.
      redirect.headers.set("Vary", "Accept-Language, Cookie");
      return redirect;
    }
  }
  // The root layout owns <html> but sits above the [locale] segment, so it
  // learns the language from here.
  headers.set(LOCALE_HEADER, prefixLocale ?? defaultLocale);

  let rewrittenUrl: URL | null = null;
  if (!hasLocalePrefix) {
    // Default locale (ro) is served unprefixed — rewrite internally to /ro/*
    // so the [locale] route segment still resolves, without changing the URL bar.
    const url = request.nextUrl.clone();
    url.pathname = pathname === "/" ? `/${defaultLocale}` : `/${defaultLocale}${pathname}`;
    rewrittenUrl = url;
  }

  let response = rewrittenUrl
    ? NextResponse.rewrite(rewrittenUrl, { request: { headers } })
    : NextResponse.next({ request: { headers } });

  // Refresh the Supabase auth session on every request that passes through
  // here — Server Components can read cookies but can't write them, so
  // without this, sessions would silently go stale.
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = rewrittenUrl
            ? NextResponse.rewrite(rewrittenUrl, { request: { headers } })
            : NextResponse.next({ request: { headers } });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  await supabase.auth.getUser();

  return response;
}

export const config = {
  matcher: [
    "/",
    "/pricing",
    "/waitlist",
    "/legal/ai-disclaimer",
    "/legal/privacy",
    "/legal/terms",
    "/app/legal/ai-disclaimer",
    "/app/legal/privacy",
    "/app/legal/terms",
    "/chat",
    "/home",
    "/login",
    "/signup",
    "/signup/check-email",
    "/forgot-password",
    "/reset-password",
    "/app-confirmed",
    "/account",
    "/admin",
    // The same pages under a language prefix.
    "/:locale(en|fr|de|it)",
    "/:locale(en|fr|de|it)/:path*",
  ],
};
