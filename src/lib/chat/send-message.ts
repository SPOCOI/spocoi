import "server-only";
import { waitUntil } from "@vercel/functions";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChatMessage } from "@/app/actions/conversations";
import { generateAssistantReply } from "@/lib/ai/reply";
import { readAddressForm } from "@/lib/address-form";
import { REPLY_ABANDONED_AFTER_MS } from "@/lib/ai/request-limits";
import { runMemoryExtraction } from "@/lib/ai/memory-extraction";
import { isPlatformCapExceeded } from "@/lib/ai/usage-cap";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { containsCrisisSignal, buildCrisisReply } from "@/lib/crisis-detection";
import { resolveCrisisZone, type CrisisZone } from "@/lib/crisis";
import { resolveRegion, type Region } from "@/lib/region";
import { MAX_MESSAGE_LENGTH, claimMessageSend, forgetMessageSend } from "@/lib/rate-limit";
import type { Locale } from "@/i18n/config";

// How much history gets sent to the AI per reply — deliberately NOT what
// the UI shows, which is everything. Without a cap, cost per message grows
// with every turn of a long conversation, and a long-running one would
// eventually exceed the model's context window. Long-term memory across
// sessions lives in memory_entries, not in raw message history.
const AI_CONTEXT_MESSAGE_LIMIT = 40;

const MESSAGE_COLUMNS = "id, role, modality, content, created_at";

export type SendChatMessageResult =
  | { status: "ok"; userMessage: ChatMessage; assistantMessage: ChatMessage }
  | { status: "rate-limited"; reason: "burst" | "daily" | "platform" }
  | {
      status: "error";
      reason: "empty" | "too-long" | "adult-confirmation-required" | "not-found" | "ai-unavailable" | "db-error" | "in-progress";
    };

/**
 * One person's message in, one reply out. The website and the iOS app both
 * come through here, so the checks and their order can't drift apart.
 *
 * `supabase` is the caller's own client (cookie or bearer token): reads go
 * through it and so through row-level security. Messages are written with
 * the service role, because people can read and delete their own messages
 * but not insert them.
 */
export async function sendChatMessage(input: {
  supabase: SupabaseClient;
  userId: string;
  conversationId: string;
  content: string;
  locale: Locale;
  /** The visitor's country as the edge saw it, when there is one. */
  geoCountry: string | null;
  /** "voice" when the text is the transcript of a voice message. */
  modality?: "text" | "voice";
  /**
   * An id the app makes up for this message and sends again if it retries.
   * A message that was already saved under it is answered from what is
   * stored instead of being saved and answered a second time.
   */
  clientMessageId?: string;
}): Promise<SendChatMessageResult> {
  const { supabase, userId, conversationId, locale } = input;
  const modality = input.modality ?? "text";

  const text = input.content.trim();
  if (!text) return { status: "error", reason: "empty" };
  if (text.length > MAX_MESSAGE_LENGTH) return { status: "error", reason: "too-long" };

  // Worked out first, because every failure below is handled differently
  // for someone who may be in danger: they are never left with a bare
  // "could not send".
  const isCrisis = containsCrisisSignal(text);
  const unsavedCrisisReply = (zone: CrisisZone, replyText?: string): SendChatMessageResult => {
    const now = new Date().toISOString();
    return {
      status: "ok",
      userMessage: { id: crypto.randomUUID(), role: "user", modality, content: text, created_at: now },
      assistantMessage: {
        id: crypto.randomUUID(),
        role: "assistant",
        modality,
        content: replyText ?? buildCrisisReply(zone, locale),
        created_at: now,
      },
    } as SendChatMessageResult;
  };
  const zoneWithoutProfile = resolveCrisisZone(input.geoCountry, resolveRegion(undefined));

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("tier, region, personalization_enabled, adult_confirmed_at")
    .eq("id", userId)
    .single();
  if (profileError && isCrisis) {
    console.error("sendChatMessage (profile read) failed on a flagged message:", profileError);
    return unsavedCrisisReply(zoneWithoutProfile);
  }
  // Unconfirmed accounts are asked their age before they see the chat;
  // this is the lock behind that door.
  if (!profile?.adult_confirmed_at) return { status: "error", reason: "adult-confirmation-required" };
  const tier: string = profile.tier ?? "free";

  // A message can only go into a conversation of the sender's own.
  const { data: owned, error: ownedError } = await supabase
    .from("conversations")
    .select("id")
    .eq("id", conversationId)
    .eq("user_id", userId)
    .maybeSingle();
  // Who to call depends on where the person is now, not where they
  // signed up; the profile's region is only the fallback.
  const region = (profile.region as Region | null) ?? resolveRegion(undefined);
  const crisisZone = resolveCrisisZone(input.geoCountry, region);
  if (ownedError && isCrisis) {
    console.error("sendChatMessage (ownership read) failed on a flagged message:", ownedError);
    return unsavedCrisisReply(crisisZone);
  }
  if (!owned) return { status: "error", reason: "not-found" };

  const clientMessageId = isUuid(input.clientMessageId) ? input.clientMessageId : null;
  if (clientMessageId) {
    const already = await alreadySent(supabase, userId, conversationId, clientMessageId);
    if (already) return already;
  }

  // Someone in crisis always gets an answer with the emergency number,
  // whatever their message count: it must never be withheld. Past the
  // limits that answer is the fixed emergency text rather than a reply
  // from the model, so a flagged phrase can't be used to run up cost
  // without bound or to spend the day's budget for everyone else.
  let limitReason: "burst" | "daily" | "platform" | null = null;
  let sendEventId: number | null = null;
  if (await isPlatformCapExceeded(tier)) {
    limitReason = "platform";
  } else {
    // Counted and recorded in one step, so messages sent at the same
    // instant cannot all slip under the limit.
    const claim = await claimMessageSend(userId, tier);
    if (claim.limited) limitReason = claim.reason;
    else sendEventId = claim.eventId;
  }
  const overLimit = limitReason !== null;
  if (limitReason && !isCrisis) return { status: "rate-limited", reason: limitReason };

  const admin = supabaseAdmin();

  const { data: userMessage, error: insertError } = await admin
    .from("messages")
    .insert({
      conversation_id: conversationId,
      user_id: userId,
      role: "user",
      modality,
      content: text,
      client_id: clientMessageId,
    })
    .select(MESSAGE_COLUMNS)
    .single();
  // The same message arrived twice at once and the other one got there first.
  if (insertError?.code === UNIQUE_VIOLATION && clientMessageId) {
    await forgetMessageSend(sendEventId);
    return (
      (await alreadySent(supabase, userId, conversationId, clientMessageId)) ?? { status: "error", reason: "in-progress" }
    );
  }
  if (insertError || !userMessage) {
    console.error("sendChatMessage (user insert) failed:", insertError);
    await forgetMessageSend(sendEventId);
    if (isCrisis) return unsavedCrisisReply(crisisZone);
    return { status: "error", reason: "db-error" };
  }

  // If no reply can be produced or saved, the message is taken back: it
  // doesn't count against the day's limit, and no apology is stored as if
  // spocoi had said it. The app puts the text back in the composer.
  const takeBack = async () => {
    await admin.from("messages").delete().eq("id", userMessage.id);
    await forgetMessageSend(sendEventId);
  };

  // The phrase detector can't read a negation ("I don't want to hurt
  // myself"), so a flagged message still goes to the model, which is told
  // it was flagged. The fixed emergency text is what the person gets if
  // the model can't answer.
  let replyText: string;
  if (overLimit) {
    replyText = buildCrisisReply(crisisZone, locale);
  } else try {
    replyText = await generateAssistantReply(
      await recentMessages(supabase, conversationId),
      locale,
      tier,
      await memoryEntries(supabase, userId, profile.personalization_enabled === true),
      crisisZone,
      isCrisis,
      await readAddressForm(supabase, userId),
    );
  } catch (err) {
    console.error("sendChatMessage: reply generation failed:", err);
    if (!isCrisis) {
      await takeBack();
      return { status: "error", reason: "ai-unavailable" };
    }
    replyText = buildCrisisReply(crisisZone, locale);
  }

  const { data: assistantMessage, error: replyError } = await admin
    .from("messages")
    .insert({ conversation_id: conversationId, user_id: userId, role: "assistant", modality, content: replyText })
    .select(MESSAGE_COLUMNS)
    .single();
  if (replyError || !assistantMessage) {
    console.error("sendChatMessage (assistant insert) failed:", replyError);
    // A crisis message stays even if the reply couldn't be saved, and the
    // person still gets the reply that was written for them.
    if (isCrisis) return unsavedCrisisReply(crisisZone, replyText);
    await takeBack();
    return { status: "error", reason: "db-error" };
  }

  waitUntil(runMemoryExtraction(userId, conversationId));

  return {
    status: "ok",
    userMessage: userMessage as ChatMessage,
    assistantMessage: assistantMessage as ChatMessage,
  };
}

const UNIQUE_VIOLATION = "23505";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

// How long a retry waits for a first attempt that is still being answered.
const IN_PROGRESS_CHECKS = 5;
const IN_PROGRESS_WAIT_MS = 1500;

/** True when a message has waited longer than any reply could still take. */
export function isAbandoned(createdAt: string, now: number = Date.now()): boolean {
  const sentAt = Date.parse(createdAt);
  return Number.isFinite(sentAt) && now - sentAt > REPLY_ABANDONED_AFTER_MS;
}

/**
 * The stored message and its reply, if this message was already sent.
 * Null when it wasn't (including when it was taken back after a failure,
 * so a retry starts clean). While the first attempt is still being
 * answered this waits a little for the reply, then says it's in progress.
 */
async function alreadySent(
  supabase: SupabaseClient,
  userId: string,
  conversationId: string,
  clientMessageId: string,
): Promise<SendChatMessageResult | null> {
  for (let check = 0; check < IN_PROGRESS_CHECKS; check++) {
    const { data: userMessage } = await supabase
      .from("messages")
      .select(MESSAGE_COLUMNS)
      .eq("user_id", userId)
      .eq("conversation_id", conversationId)
      .eq("client_id", clientMessageId)
      .maybeSingle();
    if (!userMessage) return null;

    const { data: reply } = await supabase
      .from("messages")
      .select(MESSAGE_COLUMNS)
      .eq("conversation_id", conversationId)
      .eq("role", "assistant")
      .gte("created_at", (userMessage as ChatMessage).created_at)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (reply) {
      return { status: "ok", userMessage: userMessage as ChatMessage, assistantMessage: reply as ChatMessage };
    }
    // A first attempt that died halfway (the function was cut off) leaves
    // the message with no reply and nothing still working on one. It is
    // taken back so this retry starts clean instead of waiting forever.
    if (isAbandoned((userMessage as ChatMessage).created_at)) {
      await supabaseAdmin().from("messages").delete().eq("id", (userMessage as ChatMessage).id);
      return null;
    }
    if (check < IN_PROGRESS_CHECKS - 1) await new Promise((resolve) => setTimeout(resolve, IN_PROGRESS_WAIT_MS));
  }
  return { status: "error", reason: "in-progress" };
}

async function recentMessages(supabase: SupabaseClient, conversationId: string): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from("messages")
    .select(MESSAGE_COLUMNS)
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(AI_CONTEXT_MESSAGE_LIMIT);
  if (error) throw error;
  return ((data as ChatMessage[]) ?? []).reverse();
}

async function memoryEntries(
  supabase: SupabaseClient,
  userId: string,
  personalizationEnabled: boolean,
): Promise<{ category: string; content: string }[]> {
  if (!personalizationEnabled) return [];
  const { data } = await supabase
    .from("memory_entries")
    .select("category, content")
    .eq("user_id", userId)
    .order("last_confirmed_at", { ascending: false })
    .limit(20);
  return data ?? [];
}
