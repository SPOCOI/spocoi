"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getDictionary } from "@/i18n/dictionaries";
import { localizedHref, type Locale } from "@/i18n/config";
import { signIn } from "@/app/actions/auth";

export function LoginForm({ locale, confirmFailed = false }: { locale: Locale; confirmFailed?: boolean }) {
  const t = getDictionary(locale).auth;
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "error" | "unconfirmed" | "failed" | "limited">("idle");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    // No answer at all (the connection dropped) is not a wrong password.
    const result = await signIn(email, password).catch(() => null);
    if (!result) {
      setStatus("failed");
      return;
    }

    if (result.status === "ok") {
      router.push(localizedHref("/home", locale));
      router.refresh();
    } else if (result.status === "rate-limited") {
      setStatus("limited");
    } else {
      setStatus(result.message?.toLowerCase().includes("not confirmed") ? "unconfirmed" : "error");
    }
  }

  const errorMessage =
    status === "error"
      ? t.errorInvalidCredentials
      : status === "unconfirmed"
        ? t.errorEmailNotConfirmed
        : status === "failed"
          ? t.errorGeneric
          : status === "limited"
            ? t.errorTooManyAttempts
            : null;

  return (
    <div className="rounded-2xl border border-line bg-surface p-7">
      <h1 className="text-xl font-semibold tracking-tight">{t.signInTitle}</h1>

      {confirmFailed && status !== "error" && status !== "unconfirmed" && (
        <p role="status" className="mt-4 rounded-xl bg-paper px-4 py-3 text-sm leading-relaxed text-ink-soft">
          {t.confirmLinkFailed}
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
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-xl border border-line bg-paper px-4 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="password" className="text-sm font-medium text-ink-soft">
              {t.passwordLabel}
            </label>
            <Link href={localizedHref("/forgot-password", locale)} className="text-sm text-ink-soft underline hover:text-ink">
              {t.forgotLink}
            </Link>
          </div>
          <input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-xl border border-line bg-paper px-4 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </div>

        {errorMessage && (
          <p className="text-sm text-red-600" role="alert">
            {errorMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={status === "submitting"}
          className="mt-1 w-full rounded-full bg-brand px-6 py-3 text-sm font-semibold text-on-brand transition-transform hover:scale-[1.02] disabled:opacity-60 disabled:hover:scale-100"
        >
          {status === "submitting" ? t.signingIn : t.signInButton}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-faint">
        {t.noAccount}{" "}
        <Link href={localizedHref("/signup", locale)} className="font-medium text-ink underline">
          {t.signUpLink}
        </Link>
      </p>
    </div>
  );
}
