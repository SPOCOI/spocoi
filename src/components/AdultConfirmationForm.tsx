"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getDictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { confirmAdultAccount } from "@/app/actions/auth";
import {
  AdultsOnlyNotice,
  AgeAndConsentFields,
  birthDateOf,
  emptyAgeAndConsent,
  isAgeAndConsentComplete,
  type AgeAndConsent,
} from "./AgeAndConsentFields";

/** Shown in place of the chat to an account that hasn't been through the
 * age check yet. Asked once; the answer is recorded on the server. */
export function AdultConfirmationForm({ locale }: { locale: Locale }) {
  const t = getDictionary(locale).auth;
  const router = useRouter();
  const [ageAndConsent, setAgeAndConsent] = useState<AgeAndConsent>(emptyAgeAndConsent);
  const [status, setStatus] = useState<"idle" | "submitting" | "error" | "adults-only">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    const result = await confirmAdultAccount(
      birthDateOf(ageAndConsent),
      ageAndConsent.birthDateConfirmed,
      ageAndConsent.specialCategoryConsent,
    ).catch(() => ({ status: "error" as const, message: undefined }));

    if (result.status === "ok") {
      router.refresh();
    } else if (result.status === "adults-only") {
      setStatus("adults-only");
    } else {
      setErrorMessage(result.status === "consent-required" ? t.errorConsentRequired : t.errorGeneric);
      setStatus("error");
    }
  }

  if (status === "adults-only") return <AdultsOnlyNotice locale={locale} />;

  return (
    <div className="rounded-2xl border border-line bg-surface p-7">
      <h1 className="text-xl font-semibold tracking-tight">{t.confirmAdultTitle}</h1>
      <p className="mt-1.5 text-sm text-ink-soft">{t.confirmAdultBody}</p>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <AgeAndConsentFields locale={locale} value={ageAndConsent} onChange={setAgeAndConsent} />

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
          {status === "submitting" ? t.confirmAdultSubmitting : t.confirmAdultButton}
        </button>
      </form>
    </div>
  );
}
