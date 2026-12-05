"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getDictionary } from "@/i18n/dictionaries";
import { localizedHref, type Locale } from "@/i18n/config";
import { signUp } from "@/app/actions/auth";

export function SignupForm({ locale }: { locale: Locale }) {
  const t = getDictionary(locale).auth;
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [specialCategoryConsent, setSpecialCategoryConsent] = useState(false);
  const [status, setStatus] = useState<"idle" | "submitting" | "done" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    const result = await signUp(email, password, locale, ageConfirmed, specialCategoryConsent);

    if (result.status === "ok") {
      router.push(localizedHref("/chat", locale));
      router.refresh();
    } else if (result.status === "confirm-email") {
      setStatus("done");
    } else if (result.status === "rate-limited") {
      setErrorMessage(t.errorRateLimited);
      setStatus("error");
    } else if (result.status === "consent-required") {
      setErrorMessage(t.errorConsentRequired);
      setStatus("error");
    } else {
      const isUserExists = result.message?.toLowerCase().includes("already registered");
      setErrorMessage(isUserExists ? t.errorUserExists : t.errorGeneric);
      setStatus("error");
    }
  }

  if (status === "done") {
    return (
      <div className="rounded-2xl border border-line bg-surface p-7 text-center">
        <p className="font-semibold">{t.confirmEmailTitle}</p>
        <p className="mt-1.5 text-sm text-ink-soft">{t.confirmEmailBody}</p>
      </div>
    );
  }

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

        <div className="flex flex-col gap-3 rounded-xl border border-line bg-paper p-4">
          <label className="flex items-start gap-2.5 text-sm text-ink-soft">
            <input
              type="checkbox"
              required
              checked={ageConfirmed}
              onChange={(e) => setAgeConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-line text-brand focus:ring-brand"
            />
            <span>{t.consentAgeLabel}</span>
          </label>
          <label className="flex items-start gap-2.5 text-sm text-ink-soft">
            <input
              type="checkbox"
              required
              checked={specialCategoryConsent}
              onChange={(e) => setSpecialCategoryConsent(e.target.checked)}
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

        {status === "error" && (
          <p className="text-sm text-red-600" role="alert">
            {errorMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={status === "submitting" || !ageConfirmed || !specialCategoryConsent}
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
