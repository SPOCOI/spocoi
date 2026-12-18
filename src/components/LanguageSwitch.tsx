"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getDictionary } from "@/i18n/dictionaries";
import { locales, stripLocalePrefix, localizedHref, LOCALE_COOKIE, type Locale } from "@/i18n/config";

// Each language in its own name, so it is readable whatever the page language.
const names: Record<Locale, string> = {
  ro: "Română",
  en: "English",
  fr: "Français",
  de: "Deutsch",
  it: "Italiano",
};

export function LanguageSwitch({
  locale,
  className = "",
  menuSide = "right",
}: {
  locale: Locale;
  className?: string;
  /** Which edge of the button the list lines up with; "left" where the button sits at the left edge. */
  menuSide?: "left" | "right";
}) {
  const pathname = usePathname();
  const basePath = stripLocalePrefix(pathname || "/");
  const menu = useRef<HTMLDetailsElement>(null);

  // A native <details> stays open on outside clicks and Escape; close it.
  useEffect(() => {
    const close = (e: Event) => {
      const el = menu.current;
      if (!el?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !el.contains(e.target as Node)) el.open = false;
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  return (
    <details ref={menu} className={`relative text-sm ${className}`}>
      <summary
        aria-label={`${getDictionary(locale).account.languageLabel}: ${names[locale]}`}
        className="flex h-9 cursor-pointer list-none items-center gap-1.5 rounded-full border border-line px-3 text-xs font-medium text-ink-soft transition-colors hover:text-ink [&::-webkit-details-marker]:hidden"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.6 2.5 4 5.6 4 9s-1.4 6.5-4 9c-2.6-2.5-4-5.6-4-9s1.4-6.5 4-9z" />
        </svg>
        {locale.toUpperCase()}
      </summary>
      <ul className={`absolute ${menuSide === "left" ? "left-0" : "right-0"} z-50 mt-2 min-w-36 rounded-2xl border border-line bg-surface p-1.5 shadow-lg`}>
        {locales.map((l) => (
          <li key={l}>
            <Link
              href={localizedHref(basePath, l)}
              lang={l}
              aria-current={l === locale ? "true" : undefined}
              // Remembers the choice, so the site stops guessing from the country.
              onClick={() => {
                document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
                if (menu.current) menu.current.open = false;
              }}
              className={`block rounded-xl px-3 py-2 transition-colors ${
                l === locale ? "bg-brand text-on-brand font-medium" : "text-ink-soft hover:bg-paper hover:text-ink"
              }`}
            >
              {names[l]}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
