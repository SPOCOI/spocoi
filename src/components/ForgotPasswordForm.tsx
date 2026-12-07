"use client";

import { useState } from "react";
import Link from "next/link";
import { getDictionary } from "@/i18n/dictionaries";
import { localizedHref, type Locale } from "@/i18n/config";
import { requestPasswordReset } from "@/app/actions/auth";

/** Asks for the account's address and sends a link for a new password. */
export function ForgotPasswordForm({ locale, expired = false }: { locale: Locale; expired?: boolean }) {
  const t = getDictionary(locale).auth;
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "wait" | "failed">("idle");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setStatus("sending");
    const result = await requestPasswordReset(email, locale).catch(() => null);
    setStatus(!result ? "failed" : result.status === "wait" ? "wait" : "sent");
  }

  const backLink = (
    <p className="mt-6 text-center text-sm text-ink-faint">
      <Link href={localizedHref("/login", locale)} className="font-medium text-ink underline">
        {t.forgotBack}
      </Link>
    </p>
  );

  if (status === "sent") {
    return (
      <div className="rounded-2xl border border-line bg-surface p-7">
        <h1 className="text-xl font-semibold tracking-tight">{t.forgotSentTitle}</h1>
        <p role="status" className="mt-3 text-sm leading-relaxed text-ink-soft">
          {t.forgotSentBody}
        </p>
        {backLink}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-7">
      <h1 className="text-xl font-semibold tracking-tight">{t.forgotTitle}</h1>
      <p className="mt-3 text-sm leading-relaxed text-ink-soft">{t.forgotBody}</p>

      {expired && status === "idle" && (
        <p role="status" className="mt-4 rounded-xl bg-paper px-4 py-3 text-sm leading-relaxed text-ink-soft">
          {t.forgotExpired}
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-sm font-medium text-ink-soft">
            {t.emailLabel}
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="rounded-xl border border-line bg-paper px-4 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </div>

        {status === "failed" && (
          <p className="text-sm text-red-600" role="alert">
            {t.errorGeneric}
          </p>
        )}

        {status === "wait" && (
          <p className="text-sm text-red-600" role="alert">
            {t.forgotWait}
          </p>
        )}

        <button
          type="submit"
          disabled={status === "sending"}
          className="mt-1 w-full rounded-full bg-brand px-6 py-3 text-sm font-semibold text-on-brand transition-transform hover:scale-[1.02] disabled:opacity-60 disabled:hover:scale-100"
        >
          {status === "sending" ? t.forgotSending : t.forgotButton}
        </button>
      </form>

      {backLink}
    </div>
  );
}
