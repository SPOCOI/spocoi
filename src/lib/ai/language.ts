import type { Locale } from "@/i18n/config";

/**
 * The instructions themselves exist in Romanian and English. For the other
 * languages the English ones are used, with this block saying which language
 * to answer in and how to address the person (the choice native services
 * for adults make in each language: "vous" in French, "du" in German,
 * "tu" in Italian).
 */
const DIRECTIVE: Partial<Record<Locale, string>> = {
  fr: `Language: answer only in French, correct and natural, with every accent. Address the person as "vous", warmly and simply, never in an administrative tone. Before you answer, check each sentence for agreement and verb forms. If the person writes in another language, answer in the language they write in.`,
  de: `Language: answer only in German, correct and natural, standard German that reads well in Germany, Austria and Switzerland. Address the person as "du" (lower case), warmly and simply. Before you answer, check each sentence for case endings and word order. If the person writes in another language, answer in the language they write in.`,
  it: `Language: answer only in Italian, correct and natural, with every accent. Address the person as "tu", warmly and simply. Before you answer, check each sentence for agreement and verb forms. If the person writes in another language, answer in the language they write in.`,
};

/** Empty for Romanian and English, whose instructions already say it. */
export function languageDirective(locale: Locale): string {
  const directive = DIRECTIVE[locale];
  return directive ? `\n\n${directive}` : "";
}

/** Appended to a reply to a flagged message that did not name the emergency number. */
export const IN_DANGER_LINE: Record<Locale, (emergency: string) => string> = {
  ro: (n) => `Dacă ești în pericol, sună la ${n}.`,
  en: (n) => `If you are in danger, call ${n}.`,
  fr: (n) => `Si vous êtes en danger, appelez le ${n}.`,
  de: (n) => `Wenn du in Gefahr bist, ruf die ${n} an.`,
  it: (n) => `Se sei in pericolo, chiama il ${n}.`,
};

/** Shown when the support chat cannot answer. */
export const SUPPORT_UNAVAILABLE: Record<Locale, string> = {
  ro: "Îmi pare rău, am o problemă tehnică chiar acum. Încearcă din nou peste puțin timp, sau scrie-ne la hello@spocoi.com.",
  en: "Sorry, I'm having trouble responding right now. Try again in a moment, or email hello@spocoi.com.",
  fr: "Un problème technique m'empêche de répondre pour le moment. Réessayez dans un instant, ou écrivez-nous à hello@spocoi.com.",
  de: "Gerade kann ich wegen eines technischen Problems nicht antworten. Versuch es gleich noch einmal oder schreib uns an hello@spocoi.com.",
  it: "In questo momento un problema tecnico mi impedisce di rispondere. Riprova tra poco, oppure scrivici a hello@spocoi.com.",
};
