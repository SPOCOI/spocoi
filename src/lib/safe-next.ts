/**
 * Where a confirmation link may send someone after it signs them in: only
 * a plain path on this site. Anything else falls back to the home page.
 *
 * Browsers drop tabs and line breaks from a link and read "\\" as "/", so
 * "/\t/host" and "/\\host" both lead to another site even though they
 * start with a single slash. Only letters, digits, "-", "_" and single
 * slashes are let through, which leaves no room for any of that.
 */
const PLAIN_PATH = /^(\/[A-Za-z0-9_-]+)+\/?$/;

export function safeNext(next: string | null | undefined): string {
  if (!next || next.length > 200 || !PLAIN_PATH.test(next)) return "/home";
  return next;
}

/** "/en" when the path is in English, "" for the default language. */
export function localePrefixOf(path: string): "" | "/en" {
  return path === "/en" || path.startsWith("/en/") ? "/en" : "";
}
