import type { Region } from "./region";
import type { Locale } from "@/i18n/config";

export type CrisisLine = { label: string; number: string };

export type CrisisResources = {
  /** Confident and universal — same emergency number in every region we serve. */
  emergency: string;
  /** Region-specific support lines. Empty when we don't have a verified number yet. */
  lines: CrisisLine[];
  /** Shown only when `lines` is empty, or as extra context — never invents a number. */
  note?: string;
};

/**
 * IMPORTANT: only include a phone number here if it's independently verified.
 * A wrong crisis-line number is worse than no number — it sends someone in a
 * real emergency down a dead end. Romania's two lines below come from the
 * recovered legal-page material (not independently re-verified this session
 * either — confirm before launch). Moldova and the general EU note are
 * deliberately conservative until someone sources a real, current number
 * (TODO before launch: a verified local line for Moldova).
 *
 * Line labels and notes are duplicated per locale (not routed through the
 * i18n dictionary) because they're tightly coupled to this region data —
 * keeping them together avoids the two getting out of sync.
 */
/**
 * Where the person is, for the purpose of who they can call — not the same
 * question as which price list they see. Pricing folds every country that
 * isn't RO or MD into "UE"; doing that here would hand the EU's 116 123 to
 * someone in the US or the UK, where it doesn't exist. INTL covers
 * everything outside RO, MD and the EU/EEA.
 */
export type CrisisZone = Region | "INTL";

export const CRISIS_ZONE_HEADER = "x-spocoi-crisis-zone";

/** EU member states plus the EEA (the area 116 xxx numbers are harmonized for). */
const EU_EEA = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE",
  "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "SK", "SI", "ES", "SE",
  "IS", "LI", "NO",
]);

/**
 * `country` is the ISO code of where the request comes from right now;
 * `fallback` is used only when there is no geo signal at all (local dev,
 * or a request that didn't pass through the edge).
 */
export function resolveCrisisZone(country: string | undefined | null, fallback: Region = "MD"): CrisisZone {
  if (!country) return fallback;
  const code = country.toUpperCase();
  if (code === "RO") return "RO";
  if (code === "MD") return "MD";
  if (EU_EEA.has(code)) return "UE";
  return "INTL";
}

export function isCrisisZone(value: string | null | undefined): value is CrisisZone {
  return value === "RO" || value === "MD" || value === "UE" || value === "INTL";
}

/** Reads the zone the proxy resolved; home market when the header is absent. */
export function resolveCrisisZoneHeader(value: string | null | undefined): CrisisZone {
  return isCrisisZone(value) ? value : "MD";
}

/** Vercel's edge sets this on every request it serves. */
export const GEO_COUNTRY_HEADER = "x-vercel-ip-country";

const RESOURCES: Record<Locale, Record<CrisisZone, CrisisResources>> = {
  ro: {
    RO: {
      emergency: "112",
      lines: [
        { label: "Linia de prevenire a suicidului", number: "0800 801 200" },
        { label: "Linia de suport pentru sănătate mintală", number: "021 9629" },
      ],
    },
    MD: {
      emergency: "112",
      lines: [],
      note:
        "Nu avem încă o linie de sprijin emoțional verificată pentru Moldova. Sună la 112 sau mergi la cea mai apropiată unitate medicală.",
    },
    UE: {
      emergency: "112",
      lines: [
        {
          label: "Linia armonizată UE de sprijin emoțional (disponibilă în majoritatea statelor membre)",
          number: "116 123",
        },
      ],
    },
    INTL: {
      emergency: "112",
      lines: [],
      note:
        "În țara în care ești, numărul de urgență poate fi altul, de exemplu 999 sau 911. Sună la numărul de urgență local sau mergi la cea mai apropiată unitate medicală.",
    },
  },
  en: {
    RO: {
      emergency: "112",
      lines: [
        { label: "Suicide prevention line", number: "0800 801 200" },
        { label: "Mental health support line", number: "021 9629" },
      ],
    },
    MD: {
      emergency: "112",
      lines: [],
      note:
        "We don't have a verified emotional-support line for Moldova yet. Call 112 or go to the nearest medical facility.",
    },
    UE: {
      emergency: "112",
      lines: [
        {
          label: "EU-harmonized emotional support line (available in most member states)",
          number: "116 123",
        },
      ],
    },
    INTL: {
      emergency: "112",
      lines: [],
      note:
        "Where you are, the emergency number may be different, for example 999 or 911. Call your local emergency number or go to the nearest medical facility.",
    },
  },
};

export function getCrisisResources(zone: CrisisZone, locale: Locale): CrisisResources {
  return RESOURCES[locale][zone];
}
