"use client";

import { useEffect, useState } from "react";
import { getDictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";

const APP_LINK = "spocoi://open";

/**
 * The account was made in the phone app, so the session belongs there:
 * this page only says the address is confirmed and offers the way back.
 */
export function AppConfirmed({ locale }: { locale: Locale }) {
  const t = getDictionary(locale).auth;
  const [expired, setExpired] = useState(false);
  const [onPhone, setOnPhone] = useState(false);

  useEffect(() => {
    // Supabase reports a dead link, or hands over session tokens, after
    // the "#". Neither belongs in the address bar or the history.
    const hash = window.location.hash;
    setExpired(hash.includes("error="));
    if (hash) window.history.replaceState(null, "", window.location.pathname);
    // Only the phone apps answer the spocoi:// link.
    setOnPhone(/android|iphone|ipad|ipod/i.test(navigator.userAgent));
  }, []);

  return (
    <div className="rounded-2xl border border-line bg-surface p-7">
      <h1 className="text-xl font-semibold tracking-tight">
        {expired ? t.appConfirmedExpiredTitle : t.appConfirmedTitle}
      </h1>
      <p role="status" className="mt-3 text-sm leading-relaxed text-ink-soft">
        {expired ? t.appConfirmedExpiredBody : <BodyWithName text={t.appConfirmedBody} linked={onPhone} />}
      </p>
      {onPhone && (
        <a
          href={APP_LINK}
          className="mt-6 block w-full rounded-full bg-brand px-6 py-3 text-center text-sm font-semibold text-on-brand transition-transform hover:scale-[1.02]"
        >
          {t.appConfirmedOpen}
        </a>
      )}
    </div>
  );
}

/** The app's name stands out in the sentence and, on a phone, opens the app. */
function BodyWithName({ text, linked }: { text: string; linked: boolean }) {
  const [before, after] = text.split("spocoi");
  if (after === undefined) return <>{text}</>;
  return (
    <>
      {before}
      {linked ? (
        <a href={APP_LINK} className="font-semibold text-brand-deep underline underline-offset-4">
          spocoi
        </a>
      ) : (
        <strong className="font-semibold text-ink">spocoi</strong>
      )}
      {after}
    </>
  );
}
