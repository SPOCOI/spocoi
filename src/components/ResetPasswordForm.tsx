"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getDictionary } from "@/i18n/dictionaries";
import { localizedHref, type Locale } from "@/i18n/config";
import { updatePassword } from "@/app/actions/auth";

/** Shown to someone the emailed link has just signed in: a new password,
 * then straight home. */
export function ResetPasswordForm({ locale }: { locale: Locale }) {
  const t = getDictionary(locale).auth;
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const result = await updatePassword(password);

    if (result.status === "ok") {
      router.push(localizedHref("/home", locale));
      router.refresh();
      return;
    }
    if (result.status === "expired") {
      router.push(`${localizedHref("/forgot-password", locale)}?error=expired`);
      return;
    }
    setSaving(false);
    setError(
      result.status === "same" ? t.resetSamePassword : result.status === "weak" ? t.errorWeakPassword : t.errorGeneric,
    );
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-7">
      <h1 className="text-xl font-semibold tracking-tight">{t.resetTitle}</h1>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="new-password" className="text-sm font-medium text-ink-soft">
            {t.newPasswordLabel}
          </label>
          <input
            id="new-password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            aria-describedby="new-password-hint"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="rounded-xl border border-line bg-paper px-4 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand"
          />
          <p id="new-password-hint" className="text-xs text-ink-faint">
            {t.passwordHint}
          </p>
        </div>

        {error && (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="mt-1 w-full rounded-full bg-brand px-6 py-3 text-sm font-semibold text-on-brand transition-transform hover:scale-[1.02] disabled:opacity-60 disabled:hover:scale-100"
        >
          {saving ? t.resetSaving : t.resetButton}
        </button>
      </form>
    </div>
  );
}
