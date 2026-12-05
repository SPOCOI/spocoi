"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** What was typed on the home page, handed to the chat page through the
 * tab. The chat sends it on arrival. */
export const HOME_MESSAGE_KEY = "spocoi-home-message";

/** The answer to the question the night panel asks: write here, and the
 * conversation opens with it already sent. */
export function HomeTalk({
  chatHref,
  placeholder,
  sendLabel,
}: {
  chatHref: string;
  placeholder: string;
  sendLabel: string;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [leaving, setLeaving] = useState(false);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const message = text.trim();
    if (!message || leaving) return;
    setLeaving(true);
    window.sessionStorage.setItem(HOME_MESSAGE_KEY, message);
    router.push(chatHref);
  }

  return (
    <form
      onSubmit={submit}
      className="flex items-center gap-2 rounded-full bg-surface py-1.5 pl-5 pr-1.5 focus-within:ring-2 focus-within:ring-brand"
      style={{ boxShadow: "inset 0 0 0 1px var(--color-line)" }}
    >
      <label className="min-w-0 flex-1">
        <span className="sr-only">{placeholder}</span>
        <input
          type="text"
          maxLength={4000}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={placeholder}
          className="w-full bg-transparent py-2 text-base text-ink outline-none placeholder:text-ink-faint"
        />
      </label>
      <button
        type="submit"
        aria-label={sendLabel}
        disabled={!text.trim() || leaving}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand transition-transform active:scale-95 disabled:opacity-50"
      >
        <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
          <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </form>
  );
}
