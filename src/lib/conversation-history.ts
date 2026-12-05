import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

const HISTORY_LIMIT = 60;
const PREVIEW_LENGTH = 140;

export type ConversationSummary = {
  id: string;
  /** When the person wrote the first message in it. */
  startedAt: string;
  /** The start of that first message. */
  preview: string;
  /** The conversation the chat currently shows. */
  isOpen: boolean;
};

type Row = {
  id: string;
  started_at: string;
  ended_at: string | null;
  messages: { content: string; created_at: string }[];
};

/**
 * The conversations a person can go back to: every one that still has
 * something they wrote in it. Messages are removed after 30 days (see
 * 20260914175313_message_retention_job.sql), so older ones drop out of
 * this list on their own. Shared by the web chat and the iOS app.
 */
export async function listConversationHistory(
  supabase: SupabaseClient,
  userId: string,
): Promise<ConversationSummary[] | null> {
  const { data, error } = await supabase
    .from("conversations")
    .select("id, started_at, ended_at, messages!inner(content, created_at)")
    .eq("user_id", userId)
    .eq("messages.role", "user")
    .order("started_at", { ascending: false })
    .order("created_at", { referencedTable: "messages", ascending: true })
    .limit(1, { referencedTable: "messages" })
    .limit(HISTORY_LIMIT);

  if (error) {
    console.error("listConversationHistory failed:", error);
    return null;
  }

  return ((data as Row[] | null) ?? [])
    .filter((row) => row.messages.length > 0)
    .map((row) => {
      const first = row.messages[0];
      const text = first.content.replace(/\s+/g, " ").trim();
      return {
        id: row.id,
        startedAt: first.created_at,
        preview: text.length > PREVIEW_LENGTH ? `${text.slice(0, PREVIEW_LENGTH).trimEnd()}…` : text,
        isOpen: row.ended_at === null,
      };
    });
}
