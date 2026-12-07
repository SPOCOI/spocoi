import type { Region } from "./region";
import type { Locale } from "@/i18n/config";

/** `hours` is set when a line does not answer around the clock. */
export type CrisisLine = { label: string; number: string; hours?: string };

/** A line as it is written out: label, number and, when limited, its hours. */
/** French puts a space before the colon. */
export function formatCrisisLine(line: CrisisLine, locale?: Locale): string {
  return `${line.label}${locale === "fr" ? " :" : ":"} ${line.number}${line.hours ? ` (${line.hours})` : ""}`;
}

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
/** Countries with their own verified line; the rest of the EU/EEA is "UE". */
const LINE_COUNTRIES = ["FR", "DE", "AT", "CH", "BE", "LU", "IT"] as const;
type LineCountry = (typeof LINE_COUNTRIES)[number];

export type CrisisZone = Region | "INTL" | LineCountry;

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
  if ((LINE_COUNTRIES as readonly string[]).includes(code)) return code as LineCountry;
  if (EU_EEA.has(code)) return "UE";
  return "INTL";
}

export function isCrisisZone(value: string | null | undefined): value is CrisisZone {
  return (
    value === "RO" ||
    value === "MD" ||
    value === "UE" ||
    value === "INTL" ||
    (LINE_COUNTRIES as readonly string[]).includes(value ?? "")
  );
}

/** Reads the zone the proxy resolved; home market when the header is absent. */
export function resolveCrisisZoneHeader(value: string | null | undefined): CrisisZone {
  return isCrisisZone(value) ? value : "MD";
}

export { GEO_COUNTRY_HEADER } from "@/lib/region";

type Text = Record<Locale, string>;
type LineData = { label: string | Text; number: string; hours?: Text };
type ZoneData = { emergency: string; lines: LineData[]; note?: Text };

const FREE_ALWAYS: Text = {
  ro: "gratuit, non-stop",
  en: "free, 24/7",
  fr: "gratuit, 24 h/24 et 7 j/7",
  de: "kostenlos, rund um die Uhr",
  it: "gratuito, 24 ore su 24",
};

/**
 * Numbers, hours and cost as published by each line's operator or a public
 * health site, checked 7 December 2026. Foreign lines keep their official
 * name in every language. A line with no `hours` is not claimed to answer
 * around the clock: Telefono Amico's own pages disagree about its hours.
 * 116 123 is shown only for Germany; elsewhere it is a different service
 * with other hours (in Austria, 16:00–24:00), so "UE" names no line.
 */
const ZONES: Record<CrisisZone, ZoneData> = {
  RO: {
    emergency: "112",
    lines: [
      {
        label: {
          ro: "Linia de prevenire a suicidului",
          en: "Suicide prevention line",
          fr: "Ligne de prévention du suicide",
          de: "Telefon zur Suizidprävention",
          it: "Linea di prevenzione del suicidio",
        },
        number: "0800 801 200",
        // Hours as published on antisuicid.ro.
        hours: {
          ro: "gratuit, vineri–duminică, 19:00–07:00",
          en: "free, Friday–Sunday, 7 pm–7 am",
          fr: "gratuit, du vendredi au dimanche, de 19 h à 7 h",
          de: "kostenlos, Freitag bis Sonntag, 19–7 Uhr",
          it: "gratuito, da venerdì a domenica, 19:00–7:00",
        },
      },
    ],
  },
  MD: {
    emergency: "112",
    lines: [],
    note: {
      ro: "Nu avem încă o linie de sprijin emoțional verificată pentru Moldova. Sună la 112 sau mergi la cea mai apropiată unitate medicală.",
      en: "We don't have a verified emotional-support line for Moldova yet. Call 112 or go to the nearest medical facility.",
      fr: "Nous n'avons pas encore de ligne d'écoute vérifiée pour la Moldavie. Appelez le 112 ou allez à l'établissement médical le plus proche.",
      de: "Für die Republik Moldau haben wir noch keine geprüfte Telefonnummer für seelische Unterstützung. Ruf die 112 an oder geh zur nächsten medizinischen Einrichtung.",
      it: "Non abbiamo ancora una linea di ascolto verificata per la Moldavia. Chiama il 112 o vai alla struttura sanitaria più vicina.",
    },
  },
  FR: {
    emergency: "112",
    lines: [{ label: "Numéro national de prévention du suicide", number: "3114", hours: FREE_ALWAYS }],
  },
  DE: {
    emergency: "112",
    lines: [{ label: "TelefonSeelsorge", number: "0800 111 0 111 / 116 123", hours: FREE_ALWAYS }],
  },
  AT: {
    emergency: "112",
    lines: [{ label: "Telefonseelsorge", number: "142", hours: FREE_ALWAYS }],
  },
  CH: {
    emergency: "144",
    lines: [
      {
        label: "Die Dargebotene Hand / La Main Tendue / Telefono Amico",
        number: "143",
        hours: {
          ro: "non-stop; serviciul e gratuit, operatorul tău de telefonie poate taxa apelul",
          en: "24/7; the service is free, your phone provider may charge for the call",
          fr: "24 h/24 et 7 j/7 ; le service est gratuit, votre opérateur peut facturer l'appel",
          de: "rund um die Uhr; das Gespräch ist kostenlos, je nach Anbieter können Verbindungsgebühren anfallen",
          it: "24 ore su 24; il servizio è gratuito, il tuo operatore può addebitare la chiamata",
        },
      },
    ],
  },
  BE: {
    emergency: "112",
    lines: [
      {
        label: "Centre de Prévention du Suicide",
        number: "0800 32 123",
        hours: {
          ro: "gratuit, non-stop, în franceză",
          en: "free, 24/7, in French",
          fr: "gratuit, 24 h/24 et 7 j/7, en français",
          de: "kostenlos, rund um die Uhr, auf Französisch",
          it: "gratuito, 24 ore su 24, in francese",
        },
      },
      {
        label: "Zelfmoordlijn",
        number: "1813",
        hours: {
          ro: "gratuit, non-stop, în neerlandeză",
          en: "free, 24/7, in Dutch",
          fr: "gratuit, 24 h/24 et 7 j/7, en néerlandais",
          de: "kostenlos, rund um die Uhr, auf Niederländisch",
          it: "gratuito, 24 ore su 24, in olandese",
        },
      },
    ],
  },
  LU: {
    emergency: "112",
    lines: [
      {
        label: "SOS Détresse",
        number: "45 45 45",
        hours: {
          ro: "zilnic 11:00–23:00, vineri și sâmbătă până la 03:00",
          en: "daily 11 am–11 pm, Fridays and Saturdays until 3 am",
          fr: "tous les jours de 11 h à 23 h, les vendredis et samedis jusqu'à 3 h du matin",
          de: "täglich 11–23 Uhr, freitags und samstags bis 3 Uhr",
          it: "tutti i giorni 11:00–23:00, venerdì e sabato fino alle 3:00",
        },
      },
    ],
  },
  IT: {
    emergency: "112",
    lines: [
      {
        label: "Telefono Amico Italia",
        number: "02 2327 2327",
        hours: {
          ro: "costă cât un apel către un număr fix național",
          en: "costs the same as a call to a national landline",
          fr: "au prix d'un appel vers un fixe national",
          de: "zum Preis eines Anrufs ins nationale Festnetz",
          it: "costa come una chiamata a un fisso nazionale",
        },
      },
    ],
  },
  UE: {
    emergency: "112",
    lines: [],
    note: {
      ro: "Nu avem încă o linie de sprijin verificată pentru țara ta. Sună la 112 sau mergi la cea mai apropiată unitate medicală.",
      en: "We don't have a verified support line for your country yet. Call 112 or go to the nearest medical facility.",
      fr: "Nous n'avons pas encore de ligne d'écoute vérifiée pour votre pays. Appelez le 112 ou allez aux urgences les plus proches.",
      de: "Für dein Land haben wir noch keine geprüfte Nummer eines Krisentelefons. Ruf die 112 an oder geh in die nächste Notaufnahme.",
      it: "Non abbiamo ancora una linea di ascolto verificata per il tuo paese. Chiama il 112 o vai al pronto soccorso più vicino.",
    },
  },
  INTL: {
    emergency: "112",
    lines: [],
    note: {
      ro: "În țara în care ești, numărul de urgență poate fi altul, de exemplu 999 sau 911. Sună la numărul de urgență local sau mergi la cea mai apropiată unitate medicală.",
      en: "Where you are, the emergency number may be different, for example 999 or 911. Call your local emergency number or go to the nearest medical facility.",
      fr: "Dans le pays où vous êtes, le numéro d'urgence peut être différent, par exemple le 999 ou le 911. Appelez le numéro d'urgence local ou allez aux urgences les plus proches.",
      de: "In dem Land, in dem du bist, kann die Notrufnummer eine andere sein, zum Beispiel 999 oder 911. Ruf die örtliche Notrufnummer an oder geh in die nächste Notaufnahme.",
      it: "Nel paese in cui ti trovi il numero di emergenza può essere diverso, per esempio 999 o 911. Chiama il numero di emergenza locale o vai al pronto soccorso più vicino.",
    },
  },
};

export function getCrisisResources(zone: CrisisZone, locale: Locale): CrisisResources {
  const data = ZONES[zone];
  return {
    emergency: data.emergency,
    lines: data.lines.map((line) => ({
      label: typeof line.label === "string" ? line.label : line.label[locale],
      number: line.number,
      ...(line.hours ? { hours: line.hours[locale] } : {}),
    })),
    ...(data.note ? { note: data.note[locale] } : {}),
  };
}
