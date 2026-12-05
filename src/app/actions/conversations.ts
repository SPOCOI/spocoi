"use server";

import { waitUntil } from "@vercel/functions";
import { createClient } from "@/lib/supabase/server";
import { generateAssistantReply } from "@/lib/ai/reply";
import { runMemoryExtraction } from "@/lib/ai/memory-extraction";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { containsCrisisSignal, buildCrisisReply } from "@/lib/crisis-detection";
import { MAX_MESSAGE_LENGTH, checkRateLimit, recordMessageSend } from "@/lib/rate-limit";
import { isPlatformCapExceeded } from "@/lib/ai/usage-cap";
import { headers } from "next/headers";
import { resolveRegion, type Region } from "@/lib/region";
import { GEO_COUNTRY_HEADER, resolveCrisisZone, type CrisisZone } from "@/lib/crisis";
import type { Locale } from "@/i18n/config";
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

// How much history gets sent to the AI per reply — deliberately NOT the
// same as what the UI shows (listMessages, above, returns everything).
// Without a cap, cost per message grows with every turn of a long
// conversation (the whole history gets re-sent as context each time),
// and a long-running conversation would eventually exceed the model's
// context window outright. Long-term memory across sessions is meant to
// live in memory_entries (the "portrait"), not in raw message history.
const AI_CONTEXT_MESSAGE_LIMIT = 20;

async function listRecentMessages(conversationId: string, limit: number): Promise<ChatMessage[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("messages")
    .select("id, role, modality, content, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data as ChatMessage[]).reverse();
}

export type SendMessageResult =
  | { status: "ok"; userMessage: ChatMessage; assistantMessage: ChatMessage }
  | { status: "rate-limited"; reason: "burst" | "daily" | "platform" }
  | { status: "error" };

export async function sendMessage(
  conversationId: string,
  content: string,
  locale: Locale,
): Promise<SendMessageResult> {
  const trimmed = content.trim();
  if (!trimmed || trimmed.length > MAX_MESSAGE_LENGTH) return { status: "error" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("tier, region, personalization_enabled, adult_confirmed_at")
    .eq("id", user.id)
    .single();
  // The chat page asks unconfirmed accounts for their age before showing
  // the composer; this is the lock behind that door.
  if (!profile?.adult_confirmed_at) return { status: "error" };
  const tier = profile?.tier ?? "free";
  const region = (profile?.region as Region | null) ?? resolveRegion(undefined);
  // Who to call depends on where the person is now, not where they signed
  // up; the profile's region is only the fallback when there's no geo signal.
  const crisisZone = resolveCrisisZone((await headers()).get(GEO_COUNTRY_HEADER), region);

  let memoryEntries: { category: string; content: string }[] = [];
  if (profile?.personalization_enabled) {
    const { data } = await supabase
      .from("memory_entries")
      .select("category, content")
      .eq("user_id", user.id)
      .order("last_confirmed_at", { ascending: false })
      .limit(20);
    memoryEntries = data ?? [];
  }

  // A message can only go into a conversation of the sender's own.
  const { data: owned } = await supabase
    .from("conversations")
    .select("id")
    .eq("id", conversationId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!owned) return { status: "error" };

  // Someone in crisis always gets the emergency numbers, whatever their
  // message count: that reply costs nothing and must never be withheld.
  if (!containsCrisisSignal(trimmed)) {
    const rateLimit = await checkRateLimit(user.id, tier);
    if (rateLimit.limited) {
      return { status: "rate-limited", reason: rateLimit.reason };
    }

    if (await isPlatformCapExceeded(tier)) {
      return { status: "rate-limited", reason: "platform" };
    }
  }

  // Messages are written with the service role: users can read and delete
  // their own, but not insert them.
  const admin = supabaseAdmin();
  await recordMessageSend(user.id);

  const { data: userMessage, error: insertError } = await admin
    .from("messages")
    .insert({
      conversation_id: conversationId,
      user_id: user.id,
      role: "user",
      modality: "text",
      content: trimmed,
    })
    .select("id, role, modality, content, created_at")
    .single();

  if (insertError) {
    console.error("sendMessage (user insert) failed:", insertError);
    return { status: "error" };
  }

  const replyText = await getReplyText(conversationId, trimmed, crisisZone, locale, tier, memoryEntries);

  const { data: assistantMessage, error: replyError } = await admin
    .from("messages")
    .insert({
      conversation_id: conversationId,
      user_id: user.id,
      role: "assistant",
      modality: "text",
      content: replyText,
    })
    .select("id, role, modality, content, created_at")
    .single();

  if (replyError) {
    console.error("sendMessage (assistant insert) failed:", replyError);
    return { status: "error" };
  }

  waitUntil(runMemoryExtraction(user.id, conversationId));

  return {
    status: "ok",
    userMessage: userMessage as ChatMessage,
    assistantMessage: assistantMessage as ChatMessage,
  };
}

async function getReplyText(
  conversationId: string,
  latestUserText: string,
  crisisZone: CrisisZone,
  locale: Locale,
  tier: string,
  memoryEntries: { category: string; content: string }[],
): Promise<string> {
  if (containsCrisisSignal(latestUserText)) {
    return buildCrisisReply(crisisZone, locale);
  }

  const history = await listRecentMessages(conversationId, AI_CONTEXT_MESSAGE_LIMIT);

  try {
    return await generateAssistantReply(history, locale, tier, memoryEntries);
  } catch (err) {
    console.error("generateAssistantReply failed:", err);
    return locale === "en"
      ? "I'm having trouble connecting right now — please try again in a moment."
      : "Am o problemă de conexiune chiar acum — te rog încearcă din nou peste puțin timp.";
  }
}
