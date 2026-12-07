"use server";

import { createClient } from "@/lib/supabase/server";
import { headers } from "next/headers";
import { GEO_COUNTRY_HEADER } from "@/lib/crisis";
import { sendChatMessage, type SendChatMessageResult } from "@/lib/chat/send-message";
import { defaultLocale, isLocale, type Locale } from "@/i18n/config";
import { putAwayOpenConversation } from "@/lib/conversation-switch";
import { listConversationHistory, type ConversationSummary } from "@/lib/conversation-history";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  modality: "text" | "voice";
  content: string;
  created_at: string;
};

/** Finds the user's open conversation, or starts a new one. */
export async function getActiveConversation(): Promise<string> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data: existing } = await supabase
    .from("conversations")
    .select("id")
    .eq("user_id", user.id)
    .is("ended_at", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing) return existing.id as string;

  const { data: created, error } = await supabase
    .from("conversations")
    .insert({ user_id: user.id })
    .select("id")
    .single();

  if (!error) return created.id as string;

  // A concurrent request already created the open conversation (the
  // conversations_one_open_per_user unique index rejected this insert) —
  // fetch the one that won instead of erroring out.
  if (error.code === "23505") {
    const { data: winner, error: refetchError } = await supabase
      .from("conversations")
      .select("id")
      .eq("user_id", user.id)
      .is("ended_at", null)
      .single();
    if (!refetchError && winner) return winner.id as string;
  }

  throw error;
}

/** The conversations the signed-in person can go back to, newest first. */
export async function listConversations(): Promise<ConversationSummary[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  return (await listConversationHistory(supabase, user.id)) ?? [];
}

export type ConversationActionResult = { status: "ok" } | { status: "error" };

/** Puts the open conversation away and starts a fresh one. */
export async function startNewConversation(): Promise<ConversationActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error" };

  const putAway = await putAwayOpenConversation(supabase, user.id);
  if (!putAway.ok) return { status: "error" };

  const { error } = await supabase.from("conversations").insert({ user_id: user.id });
  if (error) {
    console.error("startNewConversation failed:", error);
    return { status: "error" };
  }
  return { status: "ok" };
}

/** Goes back to an earlier conversation: it becomes the open one again. */
export async function resumeConversation(id: string): Promise<ConversationActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error" };

  const { data: target } = await supabase
    .from("conversations")
    .select("id")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!target) return { status: "error" };

  const putAway = await putAwayOpenConversation(supabase, user.id, id);
  if (!putAway.ok) return { status: "error" };

  const { error } = await supabase
    .from("conversations")
    .update({ ended_at: null })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) {
    console.error("resumeConversation failed:", error);
    return { status: "error" };
  }
  return { status: "ok" };
}

/**
 * Deletes one conversation and, through the foreign key, every message in
 * it. Things spocoi remembered from it stay (memory_entries only loses the
 * link back) — those are managed separately, in the account.
 */
export async function deleteConversation(id: string): Promise<ConversationActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error" };

  const { data, error } = await supabase
    .from("conversations")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data || data.length === 0) {
    if (error) console.error("deleteConversation failed:", error);
    return { status: "error" };
  }
  return { status: "ok" };
}

export async function listMessages(conversationId: string): Promise<ChatMessage[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("messages")
    .select("id, role, modality, content, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return data as ChatMessage[];
}

export type SendMessageResult = SendChatMessageResult;

export async function sendMessage(
  conversationId: string,
  content: string,
  locale: Locale,
  clientMessageId?: string,
): Promise<SendMessageResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", reason: "not-found" };

  return sendChatMessage({
    supabase,
    userId: user.id,
    conversationId,
    content,
    // Sent by the browser, so not to be trusted to be one of ours.
    locale: isLocale(locale) ? locale : defaultLocale,
    geoCountry: (await headers()).get(GEO_COUNTRY_HEADER),
    clientMessageId,
  });
}
