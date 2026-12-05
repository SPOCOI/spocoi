"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  deleteConversation,
  listConversations,
  resumeConversation,
  startNewConversation,
  type ConversationActionResult,
} from "@/app/actions/conversations";
import type { ConversationSummary } from "@/lib/conversation-history";
import type { Locale } from "@/i18n/config";

export type ChatHistoryLabels = {
  title: string;
  newConversation: string;
  empty: string;
  openNow: string;
  retention: string;
  close: string;
  error: string;
  deleteLabel: string;
  deleteTitle: string;
  deleteBody: string;
  deleteConfirm: string;
  deleteCancel: string;
};

function formatWhen(iso: string, locale: Locale) {
  return new Date(iso).toLocaleString(locale === "ro" ? "ro-RO" : "en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * The button in the chat header and the panel it opens: earlier
 * conversations to go back to, a way to start a fresh one, and delete.
 * Same behaviour as the iOS app's history list.
 */
export function ChatHistory({
  initialConversations,
  locale,
  labels,
}: {
  initialConversations: ConversationSummary[];
  locale: Locale;
  labels: ChatHistoryLabels;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [conversations, setConversations] = useState(initialConversations);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  function open() {
    setFailed(false);
    setConfirmingId(null);
    setIsOpen(true);
    dialogRef.current?.showModal();
    // Messages sent since the page loaded change the list (a first message
    // makes a conversation appear), so it is read again on every open.
    startTransition(async () => {
      setConversations(await listConversations());
    });
  }

  function close() {
    dialogRef.current?.close();
  }

  /** Runs a change, then reloads the chat so it shows the right conversation. */
  function run(action: () => Promise<ConversationActionResult>, closeAfter: boolean) {
    setFailed(false);
    startTransition(async () => {
      const result = await action();
      if (result.status !== "ok") {
        setFailed(true);
        return;
      }
      setConfirmingId(null);
      router.refresh();
      if (closeAfter) close();
      else setConversations(await listConversations());
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-label={labels.title}
        className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-ink-soft hover:text-ink"
      >
        <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" aria-hidden="true">
          <path
            d="M4 6.5h16M4 12h16M4 17.5h10"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </button>

      <dialog
        ref={dialogRef}
        onClose={() => setIsOpen(false)}
        onClick={(event) => {
          // A click on the backdrop lands on the dialog element itself.
          if (event.target === dialogRef.current) close();
        }}
        aria-label={labels.title}
        className="chat-shell m-0 ml-auto h-dvh max-h-none w-full max-w-md border-l border-line p-0 text-ink backdrop:bg-black/40"
        style={{ background: "var(--chat-bg)" }}
      >
        {isOpen && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between gap-3 border-b border-line/60 px-5 py-4">
              <h2 className="text-base font-semibold">{labels.title}</h2>
              <button
                type="button"
                onClick={close}
                aria-label={labels.close}
                className="flex h-9 w-9 items-center justify-center rounded-full text-ink-soft hover:text-ink"
              >
                <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="px-5 pt-4">
              <button
                type="button"
                disabled={pending}
                onClick={() => run(startNewConversation, true)}
                className="w-full rounded-full bg-brand px-5 py-3 text-sm font-semibold text-on-brand disabled:opacity-60"
              >
                {labels.newConversation}
              </button>
              {failed && (
                <p role="alert" className="mt-3 text-sm text-red-500">
                  {labels.error}
                </p>
              )}
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {conversations.length === 0 ? (
                <p className="py-8 text-center text-sm leading-relaxed text-ink-soft">{labels.empty}</p>
              ) : (
                <ul className="divide-y divide-line/70">
                  {conversations.map((conversation) => (
                    <li key={conversation.id} className="py-1">
                      {confirmingId === conversation.id ? (
                        <div className="py-3">
                          <p className="text-sm font-medium">{labels.deleteTitle}</p>
                          <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-ink">
                            „{conversation.preview}”
                          </p>
                          <p className="mt-1 text-sm leading-relaxed text-ink-soft">{labels.deleteBody}</p>
                          <div className="mt-3 flex gap-2">
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() => run(() => deleteConversation(conversation.id), false)}
                              className="rounded-full bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
                            >
                              {labels.deleteConfirm}
                            </button>
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() => setConfirmingId(null)}
                              className="rounded-full border border-line px-4 py-2 text-sm font-medium text-ink"
                            >
                              {labels.deleteCancel}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start gap-1">
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() =>
                              conversation.isOpen ? close() : run(() => resumeConversation(conversation.id), true)
                            }
                            className="min-w-0 flex-1 rounded-xl px-2 py-3 text-left hover:bg-line/30 disabled:opacity-60"
                          >
                            <span className="block text-xs text-ink-faint">
                              {formatWhen(conversation.startedAt, locale)}
                              {conversation.isOpen && <> · {labels.openNow}</>}
                            </span>
                            <span className="mt-1 line-clamp-2 block text-sm leading-relaxed text-ink">
                              {conversation.preview}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => setConfirmingId(conversation.id)}
                            aria-label={labels.deleteLabel}
                            className="mt-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-faint hover:text-red-600"
                          >
                            <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" aria-hidden="true">
                              <path
                                d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10 11v5M14 11v5"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <p className="border-t border-line/60 px-5 py-3 text-xs text-ink-faint">{labels.retention}</p>
          </div>
        )}
      </dialog>
    </>
  );
}
