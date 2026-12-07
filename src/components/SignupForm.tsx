"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getDictionary } from "@/i18n/dictionaries";
import { localizedHref, type Locale } from "@/i18n/config";
import { signUp } from "@/app/actions/auth";
import { AddressFormRadios, type AddressChoice } from "./AddressFormChoice";
import { SIGNUP_EMAIL_KEY } from "./CheckEmail";
import {
  AdultsOnlyNotice,
  AgeAndConsentFields,
  birthDateOf,
  emptyAgeAndConsent,
  isAgeAndConsentComplete,
  type AgeAndConsent,
} from "./AgeAndConsentFields";

export function SignupForm({ locale }: { locale: Locale }) {
  const t = getDictionary(locale).auth;
  const account = getDictionary(locale).account;
  const [address, setAddress] = useState<AddressChoice>("neutral");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ageAndConsent, setAgeAndConsent] = useState<AgeAndConsent>(emptyAgeAndConsent);
  const [status, setStatus] = useState<"idle" | "submitting" | "error" | "adults-only">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    const result = await signUp(
      email,
      password,
      locale,
      birthDateOf(ageAndConsent),
      ageAndConsent.birthDateConfirmed,
      ageAndConsent.specialCategoryConsent,
      address === "neutral" ? null : address,
    ).catch(() => ({ status: "error" as const, message: undefined }));

    if (result.status === "ok") {
      router.push(localizedHref("/home", locale));
      router.refresh();
    } else if (result.status === "confirm-email") {
      // The address goes to the next page through the tab, not the URL.
      window.sessionStorage.setItem(SIGNUP_EMAIL_KEY, email);
      router.push(localizedHref("/signup/check-email", locale));
    } else if (result.status === "rate-limited") {
      setErrorMessage(t.errorRateLimited);
      setStatus("error");
    } else if (result.status === "adults-only") {
      setStatus("adults-only");
    } else if (result.status === "consent-required") {
      setErrorMessage(t.errorConsentRequired);
      setStatus("error");
    } else {
      const reason = result.message?.toLowerCase() ?? "";
      setErrorMessage(
        reason.includes("already registered")
          ? t.errorUserExists
          : reason.includes("password")
            ? t.errorWeakPassword
            : t.errorGeneric,
      );
      setStatus("error");
    }
  }

  if (status === "adults-only") return <AdultsOnlyNotice locale={locale} />;

  return (
    <div className="rounded-2xl border border-line bg-surface p-7">
      <h1 className="text-xl font-semibold tracking-tight">{t.signUpTitle}</h1>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-sm font-medium text-ink-soft">
            {t.emailLabel}
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-xl border border-line bg-paper px-4 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="text-sm font-medium text-ink-soft">
            {t.passwordLabel}
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-xl border border-line bg-paper px-4 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </div>

        <AgeAndConsentFields locale={locale} value={ageAndConsent} onChange={setAgeAndConsent} />

        <fieldset>
          <legend className="text-sm font-medium text-ink-soft">{account.addressLabel}</legend>
          <AddressFormRadios
            value={address}
            onChange={setAddress}
            options={{
              feminine: account.addressFeminine,
              masculine: account.addressMasculine,
              neutral: account.addressNeutral,
            }}
          />
          <p className="mt-3 text-xs leading-relaxed text-ink-faint">{account.addressNoteSignup}</p>
        </fieldset>

        {status === "error" && (
          <p className="text-sm text-red-600" role="alert">
            {errorMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={status === "submitting" || !isAgeAndConsentComplete(ageAndConsent)}
          className="mt-1 w-full rounded-full bg-brand px-6 py-3 text-sm font-semibold text-on-brand transition-transform hover:scale-[1.02] disabled:opacity-60 disabled:hover:scale-100"
        >
          {status === "submitting" ? t.signingUp : t.signUpButton}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-faint">
        {t.hasAccount}{" "}
        <Link href={localizedHref("/login", locale)} className="font-medium text-ink underline">
          {t.signInLink}
        </Link>
      </p>
    </div>
  );
}
