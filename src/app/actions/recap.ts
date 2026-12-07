"use server";

import { createClient } from "@/lib/supabase/server";
import { summarizeConversation, type RecapTopic } from "@/lib/ai/recap";
import { isPlatformCapExceeded } from "@/lib/ai/usage-cap";
import { checkRateLimit, forgetMessageSend, recordMessageSend } from "@/lib/rate-limit";
import { loadOrCreateDailyRecap } from "@/lib/recap/daily";
import { defaultLocale, isLocale, type Locale } from "@/i18n/config";

export type DailyRecap = { id: string; topic: RecapTopic; summary: string };

/** Bounds cost/prompt size for the on-demand summary. */
const MAX_MESSAGES_FOR_RECAP = 60;

/**
 * Lazy, cached generation: computed at most once per user per day, the
 * first time the home page loads that day, not a background job.
 */
export async function getOrCreateDailyRecap(locale: Locale): Promise<DailyRecap | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  return loadOrCreateDailyRecap(supabase, user.id, locale);
}

export async function dismissDailyRecap(id: string): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase
    .from("daily_recaps")
    .update({ dismissed_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id);
}

/** On-demand quick summary — reuses the same summarization call as the
 * daily recap, but nothing is persisted; the topic classification is
 * discarded since it has no use outside the daily recap card. */
export async function summarizeCurrentConversation(
  conversationId: string,
  locale: Locale,
): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase.from("profiles").select("tier").eq("id", user.id).single();
  const tier = profile?.tier ?? "free";
  if (await isPlatformCapExceeded(tier)) return null;

  // A summary is a paid model call like any reply, so it counts as one of
  // the day's messages and obeys the same pace. Without this, the button
  // could be pressed without end.
  if ((await checkRateLimit(user.id, tier)).limited) return null;
  const sendEvent = await recordMessageSend(user.id);

  const { data: messages } = await supabase
    .from("messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .eq("modality", "text")
    .order("created_at", { ascending: false })
    .limit(MAX_MESSAGES_FOR_RECAP);

  if (!messages || messages.length === 0) {
    await forgetMessageSend(sendEvent);
    return null;
  }

  const result = await summarizeConversation(
    [...messages].reverse(),
    isLocale(locale) ? locale : defaultLocale,
    tier,
  );
  // No summary came back, so it does not count.
  if (!result?.summary) await forgetMessageSend(sendEvent);
  return result?.summary ?? null;
}
