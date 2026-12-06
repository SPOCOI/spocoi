"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { getDictionary } from "@/i18n/dictionaries";
import { localizedHref, type Locale } from "@/i18n/config";
import { resendConfirmation } from "@/app/actions/auth";

/** Where the sign-up form leaves the address for this page. It stays in
 * the tab, out of the URL. */
export const SIGNUP_EMAIL_KEY = "spocoi-signup-email";

const INBOXES: { match: RegExp; name: string; url: string }[] = [
  { match: /@(gmail|googlemail)\.com$/, name: "Gmail", url: "https://mail.google.com/mail/u/0/#inbox" },
  { match: /@(outlook|hotmail|live|msn)\./, name: "Outlook", url: "https://outlook.live.com/mail/0/inbox" },
  { match: /@(yahoo|ymail)\./, name: "Yahoo Mail", url: "https://mail.yahoo.com" },
  { match: /@(proton|protonmail|pm)\.me$|@protonmail\.com$/, name: "Proton Mail", url: "https://mail.proton.me" },
  { match: /@(icloud|me|mac)\.com$/, name: "iCloud Mail", url: "https://www.icloud.com/mail" },
  { match: /@mail\.ru$/, name: "Mail.ru", url: "https://e.mail.ru/inbox" },
];

const noSubscription = () => () => {};

/** A letter with the spocoi moon for a seal, in the moon's light. */
function Letter() {
  return (
    <div aria-hidden="true" className="relative mx-auto h-28 w-40">
      <div
        className="absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl"
        style={{ background: "var(--color-moon-glow)" }}
      />
      <svg viewBox="0 0 160 112" className="relative h-full w-full">
        <rect
          x="26"
          y="22"
          width="108"
          height="72"
          rx="10"
          style={{ fill: "var(--color-surface)", stroke: "var(--color-hill-house)", strokeWidth: 2 }}
        />
        <path
          d="M28 30 L80 66 L132 30"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ stroke: "var(--color-hill-house)", strokeWidth: 2 }}
        />
        <circle cx="80" cy="66" r="15" style={{ fill: "var(--color-surface)" }} />
        {/* Crescent: a full disc with a bite taken out of it. */}
        <path
          d="M86 55.5 A12 12 0 1 0 90.5 72 A9.5 9.5 0 0 1 86 55.5 Z"
          style={{ fill: "var(--color-brand)" }}
        />
      </svg>
    </div>
  );
}

export function CheckEmail({ locale }: { locale: Locale }) {
  const t = getDictionary(locale).auth;
  const email = useSyncExternalStore(
    noSubscription,
    () => window.sessionStorage.getItem(SIGNUP_EMAIL_KEY),
    () => null,
  );
  const [note, setNote] = useState<string | null>(null);
  const [sending, startSending] = useTransition();

  const inbox = email ? INBOXES.find((item) => item.match.test(email.toLowerCase())) : undefined;

  function resend() {
    if (!email) return;
    setNote(null);
    startSending(async () => {
      const result = await resendConfirmation(email, locale);
      setNote(
        result.status === "ok"
          ? t.checkEmailResent
          : result.status === "wait"
            ? t.checkEmailResendWait
            : t.errorGeneric,
      );
    });
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-7 text-center">
      <Letter />

      <h1 className="mt-5 text-xl font-semibold tracking-tight">{t.checkEmailTitle}</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
        {email ? (
          <>
            {t.checkEmailBodyTo}
            <span className="my-1 block text-base font-medium text-ink [overflow-wrap:anywhere]">{email}</span>
          </>
        ) : (
          <>{t.checkEmailBodyNoAddress} </>
        )}
        {t.checkEmailNext}
      </p>

      {inbox && (
        <a
          href={inbox.url}
          target="_blank"
          rel="noreferrer"
          className="mt-6 block w-full rounded-full bg-brand px-6 py-3 text-sm font-semibold text-on-brand transition-transform hover:scale-[1.02]"
        >
          {t.checkEmailOpen} {inbox.name}
        </a>
      )}

      <p className="mt-6 text-xs leading-relaxed text-ink-soft">{t.checkEmailHint}</p>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-line pt-5 text-sm">
        {email && (
          <button
            type="button"
            onClick={resend}
            disabled={sending}
            className="font-medium text-ink underline disabled:opacity-60"
          >
            {sending ? t.checkEmailResending : t.checkEmailResend}
          </button>
        )}
        <Link href={localizedHref("/signup", locale)} className="font-medium text-ink underline">
          {t.checkEmailWrongAddress}
        </Link>
      </div>

      {note && (
        <p role="status" className="mt-3 text-sm text-ink-soft">
          {note}
        </p>
      )}
    </div>
  );
}
