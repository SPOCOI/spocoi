"use client";

import Link from "next/link";
import { getDictionary } from "@/i18n/dictionaries";
import { localizedHref, type Locale } from "@/i18n/config";

export type AgeAndConsent = {
  day: string;
  month: string;
  year: string;
  birthDateConfirmed: boolean;
  specialCategoryConsent: boolean;
};

export const emptyAgeAndConsent: AgeAndConsent = {
  day: "",
  month: "",
  year: "",
  birthDateConfirmed: false,
  specialCategoryConsent: false,
};

/** "yyyy-MM-dd" once all three parts are filled in, otherwise "". Whether
 * it is a real date, and what it means, is decided on the server. */
export function birthDateOf(value: AgeAndConsent): string {
  if (!value.day || !value.month || value.year.length !== 4) return "";
  return `${value.year}-${value.month.padStart(2, "0")}-${value.day.padStart(2, "0")}`;
}

export function isAgeAndConsentComplete(value: AgeAndConsent): boolean {
  return Boolean(birthDateOf(value)) && value.birthDateConfirmed && value.specialCategoryConsent;
}

const fieldClass =
  "w-full rounded-xl border border-line bg-paper px-4 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-brand";

/** Birth date and the two required boxes — the same questions at signup
 * and when an existing account is asked to confirm. The form never names
 * the age threshold. */
export function AgeAndConsentFields({
  locale,
  value,
  onChange,
}: {
  locale: Locale;
  value: AgeAndConsent;
  onChange: (next: AgeAndConsent) => void;
}) {
  const t = getDictionary(locale).auth;
  const monthNames = Array.from({ length: 12 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2000, i, 1))),
  );

  return (
    <>
    <fieldset className="flex flex-col gap-1.5" aria-describedby="birth-date-hint">
      <legend className="mb-1.5 text-sm font-medium text-ink-soft">{t.birthDateLabel}</legend>
      <div className="grid grid-cols-[4.5rem_1fr_5.5rem] gap-2">
        <input
          id="birth-day"
          type="text"
          inputMode="numeric"
          autoComplete="bday-day"
          required
          maxLength={2}
          placeholder={t.birthDayPlaceholder}
          aria-label={t.birthDayPlaceholder}
          value={value.day}
          onChange={(e) => onChange({ ...value, day: e.target.value.replace(/\D/g, "") })}
          className={`${fieldClass} text-center`}
        />
        <div className="relative">
          <select
            id="birth-month"
            autoComplete="bday-month"
            required
            aria-label={t.birthMonthPlaceholder}
            value={value.month}
            onChange={(e) => onChange({ ...value, month: e.target.value })}
            className={`${fieldClass} appearance-none pr-9 capitalize ${value.month ? "" : "text-ink-faint"}`}
          >
            <option value="" disabled>
              {t.birthMonthPlaceholder}
            </option>
            {monthNames.map((name, i) => (
              <option key={name} value={String(i + 1)} className="text-ink">
                {name}
              </option>
            ))}
          </select>
          <svg
            aria-hidden
            viewBox="0 0 12 8"
            className="pointer-events-none absolute right-3.5 top-1/2 h-2 w-3 -translate-y-1/2 text-ink-faint"
          >
            <path d="M1 1.5 6 6.5l5-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <input
          id="birth-year"
          type="text"
          inputMode="numeric"
          autoComplete="bday-year"
          required
          maxLength={4}
          placeholder={t.birthYearPlaceholder}
          aria-label={t.birthYearPlaceholder}
          value={value.year}
          onChange={(e) => onChange({ ...value, year: e.target.value.replace(/\D/g, "") })}
          className={`${fieldClass} text-center`}
        />
      </div>
      <p id="birth-date-hint" className="text-xs text-ink-faint">
        {t.birthDateHint}
      </p>
    </fieldset>

    <div className="flex flex-col gap-3 rounded-xl border border-line bg-paper p-4">
      <label className="flex items-start gap-2.5 text-sm text-ink-soft">
        <input
          type="checkbox"
          required
          checked={value.birthDateConfirmed}
          onChange={(e) => onChange({ ...value, birthDateConfirmed: e.target.checked })}
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-line text-brand focus:ring-brand"
        />
        <span>{t.consentBirthDateLabel}</span>
      </label>
      <label className="flex items-start gap-2.5 text-sm text-ink-soft">
        <input
          type="checkbox"
          required
          checked={value.specialCategoryConsent}
          onChange={(e) => onChange({ ...value, specialCategoryConsent: e.target.checked })}
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-line text-brand focus:ring-brand"
        />
        <span>
          {t.consentDataLabelPrefix}{" "}
          <Link href={localizedHref("/legal/privacy", locale)} className="underline">
            {t.consentPrivacyLinkText}
          </Link>
          {t.consentDataLabelSuffix}
        </span>
      </label>
    </div>
    </>
  );
}

export function AdultsOnlyNotice({ locale }: { locale: Locale }) {
  const t = getDictionary(locale).auth;
  return (
    <div className="rounded-2xl border border-line bg-surface p-7 text-center" role="alert">
      <p className="font-semibold">{t.adultsOnlyTitle}</p>
      <p className="mt-1.5 text-sm text-ink-soft">{t.adultsOnlyBody}</p>
    </div>
  );
}
