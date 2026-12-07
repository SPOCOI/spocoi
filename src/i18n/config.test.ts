import { describe, it, expect } from "vitest";
import { isLocale, stripLocalePrefix, localizedHref } from "./config";
import { preferredLocale } from "./config";

describe("isLocale", () => {
  it("accepts ro and en", () => {
    expect(isLocale("ro")).toBe(true);
    expect(isLocale("en")).toBe(true);
  });

  it("rejects Russian and any other locale — excluded explicitly (12 Sep 2026)", () => {
    expect(isLocale("ru")).toBe(false);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale("")).toBe(false);
  });
});

describe("stripLocalePrefix", () => {
  it("strips /en", () => {
    expect(stripLocalePrefix("/en")).toBe("/");
    expect(stripLocalePrefix("/en/pricing")).toBe("/pricing");
  });

  it("leaves unprefixed (default locale) paths untouched", () => {
    expect(stripLocalePrefix("/pricing")).toBe("/pricing");
    expect(stripLocalePrefix("/")).toBe("/");
  });
});

describe("localizedHref", () => {
  it("leaves the default locale (ro) unprefixed", () => {
    expect(localizedHref("/pricing", "ro")).toBe("/pricing");
    expect(localizedHref("/", "ro")).toBe("/");
  });

  it("prefixes non-default locales", () => {
    expect(localizedHref("/pricing", "en")).toBe("/en/pricing");
    expect(localizedHref("/", "en")).toBe("/en");
  });
});

describe("preferredLocale", () => {
  it("keeps the visitor's own choice above everything", () => {
    expect(preferredLocale({ cookie: "en", acceptLanguage: "fr-FR", country: "FR" })).toBe("en");
  });

  it("keeps Romanian for a Romanian browser, wherever the person is", () => {
    expect(preferredLocale({ acceptLanguage: "ro-RO,ro;q=0.9,en;q=0.8", country: "IT" })).toBe("ro");
  });

  it("stays Romanian when nothing is known", () => {
    expect(preferredLocale({})).toBe("ro");
  });

  it("offers English to a browser in a language the site does not speak", () => {
    expect(preferredLocale({ cookie: "xx", acceptLanguage: "pl-PL", country: "PL" })).toBe("en");
    expect(preferredLocale({ acceptLanguage: "ru-RU", country: "MD" })).toBe("ro");
  });
});

describe("appLocale", () => {
  it("keeps any of the five app languages and falls back to Romanian", async () => {
    const { appLocale } = await import("./config");
    expect(appLocale("fr")).toBe("fr");
    expect(appLocale("de-DE")).toBe("de");
    expect(appLocale("IT")).toBe("it");
    expect(appLocale("en-US")).toBe("en");
    expect(appLocale("pl")).toBe("ro");
    expect(appLocale(null)).toBe("ro");
  });
});
