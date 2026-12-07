"use client";

import { useEffect, useRef, useState } from "react";
import { sendMessage, type ChatMessage } from "@/app/actions/conversations";
import { summarizeCurrentConversation } from "@/app/actions/recap";
import { LOCALE_TAG, type Locale } from "@/i18n/config";
import { HOME_MESSAGE_KEY } from "./HomeTalk";

/** Below this, a conversation is too short for a summary to be worth
 * anything — the button stays hidden rather than sitting there useless. */
const MIN_MESSAGES_FOR_SUMMARY = 10;

function formatTime(iso: string, locale: Locale) {
  return new Date(iso).toLocaleTimeString(LOCALE_TAG[locale], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ChatConversation({
  conversationId,
  initialMessages,
  locale,
  emptyState,
  inputPlaceholder,
  sendLabel,
  micLabel,
  youLabel,
  replyingLabel,
  messagesLabel,
  rateLimitedBurst,
  rateLimitedDaily,
  rateLimitedPlatform,
  sendFailed,
  summarizeLabel,
  summaryHeading,
  summaryClose,
}: {
  conversationId: string;
  initialMessages: ChatMessage[];
  locale: Locale;
  emptyState: string;
  inputPlaceholder: string;
  sendLabel: string;
  micLabel: string;
  youLabel: string;
  replyingLabel: string;
  messagesLabel: string;
  rateLimitedBurst: string;
  rateLimitedDaily: string;
  rateLimitedPlatform: string;
  sendFailed: string;
  summarizeLabel: string;
  summaryHeading: string;
  summaryClose: string;
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  // What was just sent, shown at once while the reply is on its way.
  const [pending, setPending] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const lastAttempt = useRef<{ text: string; id: string } | null>(null);

  async function handleSummarize() {
    if (summarizing) return;
    setSummarizing(true);
    const result = await summarizeCurrentConversation(conversationId, locale);
    setSummarizing(false);
    if (result) setSummary(result);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void send(draft);
  }

  async function send(raw: string) {
    const text = raw.trim();
    if (!text || sending) return;

    // The same text sent again after a failure keeps its id, so if the
    // first attempt did reach the server it isn't saved a second time.
    const attempt =
      lastAttempt.current?.text === text ? lastAttempt.current : { text, id: crypto.randomUUID() };
    lastAttempt.current = attempt;

    setSending(true);
    setPending(text);
    setDraft("");
    setNotice(null);
    let result: Awaited<ReturnType<typeof sendMessage>>;
    try {
      result = await sendMessage(conversationId, text, locale, attempt.id);
    } catch {
      // The connection dropped: nothing came back, so nothing is known.
      result = { status: "error", reason: "db-error" };
    }
    setSending(false);
    setPending(null);

    if (result.status === "ok") {
      lastAttempt.current = null;
      const { userMessage, assistantMessage } = result;
      setMessages((prev) =>
        prev.some((m) => m.id === userMessage.id) ? prev : [...prev, userMessage, assistantMessage],
      );
    } else if (result.status === "rate-limited") {
      const noticeByReason = {
        burst: rateLimitedBurst,
        daily: rateLimitedDaily,
        platform: rateLimitedPlatform,
      };
      setNotice(noticeByReason[result.reason]);
      setDraft(text);
    } else {
      setNotice(sendFailed);
      setDraft(text);
    }
  }

  // The newest message is what the person came for: the chat opens on it
  // and follows it as messages arrive. The first jump is instant; later
  // ones glide, unless the person asked their device for less motion.
  const endRef = useRef<HTMLDivElement>(null);
  const hasScrolled = useRef(false);
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    endRef.current?.scrollIntoView({ block: "end", behavior: hasScrolled.current && !calm ? "smooth" : "auto" });
    hasScrolled.current = true;
  }, [messages.length, pending, sending]);

  // A message written on the home page is sent as soon as the chat opens.
  // It is taken out of the tab's storage first, so it is sent only once.
  useEffect(() => {
    const fromHome = window.sessionStorage.getItem(HOME_MESSAGE_KEY);
    if (!fromHome) return;
    window.sessionStorage.removeItem(HOME_MESSAGE_KEY);
    void send(fromHome);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-5 py-6">
        {messages.length === 0 && !pending && (
          <p className="text-center text-sm text-ink-faint">{emptyState}</p>
        )}
        {/* A screen reader reads each new message as it arrives, and says
            who wrote it; sighted readers tell the two apart by the bubble. */}
        <div role="log" aria-live="polite" aria-label={messagesLabel} className="flex flex-col gap-6">
        {messages.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="flex flex-col items-end gap-1.5">
              <div
                className="max-w-[80%] rounded-2xl rounded-br-sm border border-line px-4 py-2.5 text-[15px] leading-relaxed text-ink"
                style={{ background: "var(--chat-surface)" }}
              >
                <span className="sr-only">{youLabel}: </span>
                {m.content}
              </div>
              <span className="pr-1 text-xs text-ink-faint">
                {formatTime(m.created_at, locale)}
              </span>
            </div>
          ) : (
            <div key={m.id} className="flex flex-col gap-1.5">
              <p className="max-w-[85%] whitespace-pre-line text-[15px] leading-relaxed text-ink-soft">
                <span className="sr-only">spocoi: </span>
                {m.content}
              </p>
              <span className="text-xs text-ink-faint">{formatTime(m.created_at, locale)}</span>
            </div>
          ),
        )}
        {pending && (
          <div className="flex flex-col items-end">
            <div
              className="max-w-[80%] rounded-2xl rounded-br-sm border border-line px-4 py-2.5 text-[15px] leading-relaxed text-ink"
              style={{ background: "var(--chat-surface)" }}
            >
              <span className="sr-only">{youLabel}: </span>
              {pending}
            </div>
          </div>
        )}
        </div>
        {sending && (
          <div role="status" className="flex gap-1 py-1">
            <span className="sr-only">{replyingLabel}</span>
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-faint [animation-delay:-0.3s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-faint [animation-delay:-0.15s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-faint" />
          </div>
        )}
        <div ref={endRef} aria-hidden="true" className="scroll-mb-40" />
      </main>

      <footer
        className="sticky bottom-0 border-t border-line/60 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4"
        style={{ background: "color-mix(in srgb, var(--chat-bg) 92%, transparent)" }}
      >
        {notice && (
          <p role="status" className="mx-auto mb-3 max-w-2xl text-center text-xs text-ink-faint">{notice}</p>
        )}
        {summary && (
          <div
            className="mx-auto mb-3 flex max-w-2xl items-start justify-between gap-3 rounded-2xl border border-line px-4 py-3"
            style={{ background: "var(--chat-surface)" }}
          >
            <p className="text-[13px] leading-relaxed text-ink-soft">
              <span className="font-medium text-ink">{summaryHeading} </span>
              {summary}
            </p>
            <button
              type="button"
              onClick={() => setSummary(null)}
              aria-label={summaryClose}
              className="shrink-0 text-ink-faint hover:text-ink"
            >
              <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        )}
        <form onSubmit={handleSubmit} className="mx-auto flex max-w-2xl items-center gap-2.5">
          {messages.length >= MIN_MESSAGES_FOR_SUMMARY && (
            <button
              type="button"
              onClick={handleSummarize}
              disabled={summarizing}
              aria-label={summarizeLabel}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line text-ink-soft hover:text-ink disabled:opacity-60"
            >
              <svg viewBox="0 0 24 24" fill="none" className="h-[18px] w-[18px]" aria-hidden="true">
                <path
                  d="M6 4h9l3 3v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <path d="M8.5 10h7M8.5 13.5h7M8.5 17h4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          )}
          <div
            className="flex flex-1 items-center rounded-full border border-line px-4 py-3 focus-within:border-ink focus-within:ring-2 focus-within:ring-ink/30"
            style={{ background: "var(--chat-surface)" }}
          >
            <input
              maxLength={4000}
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={inputPlaceholder}
              aria-label={inputPlaceholder}
              disabled={sending}
              className="w-full bg-transparent text-sm text-ink placeholder:text-ink-faint focus:outline-none disabled:opacity-60"
            />
          </div>
          <button
            type="submit"
            aria-label={draft.trim() ? sendLabel : micLabel}
            disabled={sending}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand transition-transform hover:scale-105 disabled:opacity-60 disabled:hover:scale-100"
          >
            {draft.trim() ? (
              <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
                <path
                  d="M4 12h15M13 5l7 7-7 7"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
                <path
                  d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Z"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
                <path
                  d="M6.5 11.5v.5a5.5 5.5 0 0 0 11 0v-.5M12 17.5V21"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </button>
        </form>
      </footer>
    </>
  );
}
