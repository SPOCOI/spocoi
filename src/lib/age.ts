// spocoi is for adults only (decision 5 December 2026). The birth date is
// self-reported: it is checked once at signup and then discarded — only
// the birth year and the moment of confirmation are stored.
export const MINIMUM_AGE = 18;

export type BirthDate = { year: number; month: number; day: number };

/** Strict "yyyy-MM-dd". Rejects impossible dates (2001-02-30), dates in
 * the future, and anything before 1900. */
export function parseBirthDate(value: string, now: Date = new Date()): BirthDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  const roundTrips =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  if (!roundTrips || year < 1900 || date.getTime() > now.getTime()) return null;
  return { year, month, day };
}

export function ageOn(birth: BirthDate, now: Date = new Date()): number {
  let age = now.getUTCFullYear() - birth.year;
  const beforeBirthday =
    now.getUTCMonth() + 1 < birth.month ||
    (now.getUTCMonth() + 1 === birth.month && now.getUTCDate() < birth.day);
  if (beforeBirthday) age -= 1;
  return age;
}

export function isAdult(birth: BirthDate, now: Date = new Date()): boolean {
  return ageOn(birth, now) >= MINIMUM_AGE;
}

export type AgeAndConsentCheck =
  | { status: "ok"; birthYear: number }
  | { status: "consent-required" | "adults-only" };

/** The one check every way into spocoi goes through: email signup on web
 * and iOS, and the confirmation step for accounts made with Apple or
 * Google or before the 18+ rule. Inputs are untrusted request values. */
export function checkAgeAndConsent(
  input: { birthDate: unknown; birthDateConfirmed: unknown; specialCategoryConsent: unknown },
  now: Date = new Date(),
): AgeAndConsentCheck {
  const birth = typeof input.birthDate === "string" ? parseBirthDate(input.birthDate, now) : null;
  if (!birth || input.birthDateConfirmed !== true || input.specialCategoryConsent !== true) {
    return { status: "consent-required" };
  }
  if (!isAdult(birth, now)) return { status: "adults-only" };
  return { status: "ok", birthYear: birth.year };
}
