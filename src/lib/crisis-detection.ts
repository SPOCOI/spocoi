import "server-only";
import { formatCrisisLine, getCrisisResources, type CrisisZone } from "@/lib/crisis";
import type { Locale } from "@/i18n/config";

/**
 * Deliberately basic — plain keyword matching, not sentiment analysis.
 * A false positive (routes to crisis resources unnecessarily) is a much
 * smaller harm than a false negative here, so this stays sensitive rather
 * than clever. Does not replace the legal disclaimer that the AI cannot
 * reliably detect a crisis — this only closes the gap between that
 * disclaimer and the crisis-detection capability described in the
 * Minister pitch deck.
 */
const CRISIS_KEYWORDS = [
  // Romanian
  "sinucid",
  "sinucig",
  "mă omor",
  "sa ma omor",
  "nu mai vreau să trăiesc",
  "nu mai vreau sa traiesc",
  "vreau să mor",
  "vreau sa mor",
  "să-mi iau viața",
  "sa-mi iau viata",
  "îmi iau viața",
  "pun capăt zilelor",
  "să-mi fac rău",
  "să îmi fac rău",
  "nu mai pot trăi",
  "automutilare",
  "să mă tai",
  "sa ma tai",
  "să mă rănesc",
  "sa ma ranesc",
  "nu mai am rost",
  "mai bine mor",
  // English
  "suicide",
  "kill myself",
  "want to die",
  "end my life",
  "self-harm",
  "self harm",
  "hurt myself",
  "no reason to live",
  "better off dead",
  "end it all",
  "take my own life",
  // French
  "me suicider",
  "suicidaire",
  "me tuer",
  "veux mourir",
  "envie de mourir",
  "en finir",
  "mettre fin à mes jours",
  "plus envie de vivre",
  "plus de raison de vivre",
  "me faire du mal",
  "automutilation",
  "me scarifier",
  "mieux mort",
  // German
  "suizid",
  "selbstmord",
  "mich umbringen",
  "bring mich um",
  "will sterben",
  "nicht mehr leben",
  "mir das leben nehmen",
  "mir etwas antun",
  "selbstverletzung",
  "mich ritzen",
  "keinen sinn mehr",
  "besser tot",
  "allem ein ende setzen",
  // Italian
  "suicidio",
  "suicidarmi",
  "uccidermi",
  "ammazzarmi",
  "mi ammazzo",
  "voglio morire",
  "farla finita",
  "togliermi la vita",
  "non voglio più vivere",
  "farmi del male",
  "autolesionismo",
  "tagliarmi",
  "meglio morto",
];

/** Lower case, without diacritics. Covers the comma-below letters, the
 * older cedilla ones (ş, ţ) and letters typed as a base plus a mark. */
function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function toWords(s: string): string[] {
  return normalize(s)
    .split(/[^a-z]+/)
    .filter(Boolean);
}

/** Edit distance where two neighbouring letters swapped ("mysefl") count
 * as one slip, like a missing or wrong letter. */
function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) => [i, ...new Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i][j - 1] + 1, d[i - 1][j] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[m][n];
}

/**
 * How many mistyped letters a word may have and still count. Short words
 * get none: with even one, "sa ma tai" matched "că m-ai ascultat" and
 * "end my life" matched "and my wife", so ordinary sentences were answered
 * with the emergency text.
 */
function maxTypoDistance(length: number): number {
  if (length < 5) return 0;
  if (length <= 8) return 1;
  return 2;
}

function fuzzyWordMatch(word: string, target: string): boolean {
  if (word === target) return true;
  const threshold = maxTypoDistance(target.length);
  if (threshold === 0 || Math.abs(word.length - target.length) > threshold) return false;
  return levenshtein(word, target) <= threshold;
}

/** Real words that sit within a typo or two of a keyword. */
const HARMLESS_STEMS = ["automatiz"];

// Stem keywords ("sinucid") are meant to match as the start of a longer
// word ("sinucidere") — compare against the word's prefix, not the whole
// word, so a typo doesn't have to land past the stem to still count.
function fuzzyStemMatch(word: string, stem: string): boolean {
  if (word.startsWith(stem)) return true;
  if (HARMLESS_STEMS.some((harmless) => word.startsWith(harmless))) return false;
  const threshold = maxTypoDistance(stem.length);
  if (threshold === 0) return false;
  for (const len of [stem.length - 1, stem.length, stem.length + 1]) {
    if (len <= 0 || len > word.length) continue;
    if (levenshtein(word.slice(0, len), stem) <= threshold) return true;
  }
  return false;
}

function fuzzyPhraseMatch(messageWords: string[], phraseWords: string[]): boolean {
  for (let start = 0; start <= messageWords.length - phraseWords.length; start++) {
    let matched = true;
    for (let i = 0; i < phraseWords.length; i++) {
      if (!fuzzyWordMatch(messageWords[start + i], phraseWords[i])) {
        matched = false;
        break;
      }
    }
    if (matched) return true;
  }
  return false;
}

// Split the same way as a message, so "să-mi iau viața" is four words on
// both sides and the hyphen can't keep them apart.
const KEYWORD_WORDS = CRISIS_KEYWORDS.map(toWords);

/**
 * Whole words only, in order. A stressed or panicked person is more likely
 * to mistype, so longer words are allowed a typo; a missed signal is far
 * worse than an extra emergency reply.
 */
export function containsCrisisSignal(text: string): boolean {
  const messageWords = toWords(text);
  return KEYWORD_WORDS.some((words) =>
    words.length === 1
      ? messageWords.some((w) => fuzzyStemMatch(w, words[0]))
      : fuzzyPhraseMatch(messageWords, words),
  );
}

export function buildCrisisReply(zone: CrisisZone, locale: Locale): string {
  const resources = getCrisisResources(zone, locale);
  const lines = resources.lines.map((line) => formatCrisisLine(line, locale)).join("\n");

  const numbers = `${resources.emergency}${lines ? `\n${lines}` : ""}`;
  const text = CRISIS_REPLY[locale];
  return [text.sorry, `${text.reachOut} ${numbers}`, resources.note ?? "", text.notAlone]
    .filter(Boolean)
    .join("\n\n");
}

/** French, German and Italian avoid forms that would assume the person's gender. */
const CRISIS_REPLY: Record<Locale, { sorry: string; reachOut: string; notAlone: string }> = {
  ro: {
    sorry: "Îmi pare rău că treci prin asta — dar nu pot să te ajut într-o urgență reală.",
    reachOut: "Te rog să ceri ajutor chiar acum:",
    notAlone:
      "Nu trebuie să treci prin asta singur/ă — te rog vorbește cu cineva care te poate ajuta cu adevărat, chiar acum.",
  },
  en: {
    sorry: "I'm really sorry you're going through this — but I'm not able to help in a real emergency.",
    reachOut: "Please reach out right now:",
    notAlone: "You don't have to go through this alone — please talk to someone who can actually help, right now.",
  },
  fr: {
    sorry: "Ce que vous traversez est très difficile. Je ne peux pas vous aider en cas d'urgence.",
    reachOut: "Appelez maintenant le",
    notAlone:
      "Vous n'avez pas à affronter cela sans aide. Parlez dès maintenant à quelqu'un qui peut réellement vous aider.",
  },
  de: {
    sorry: "Es tut mir sehr leid, dass du das gerade durchmachst. In einem echten Notfall kann ich dir aber nicht helfen.",
    reachOut: "Bitte hol dir jetzt Hilfe:",
    notAlone: "Du musst das nicht allein durchstehen. Bitte sprich jetzt mit jemandem, der dir wirklich helfen kann.",
  },
  it: {
    sorry: "Mi dispiace molto che tu stia attraversando un momento così difficile, ma in una vera emergenza non posso aiutarti.",
    reachOut: "Chiedi aiuto adesso: chiama il",
    notAlone: "Non devi affrontare tutto questo senza aiuto. Parla adesso con qualcuno che può aiutarti davvero.",
  },
};
