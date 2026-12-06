import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { summarizeConversation, type ConversationSummary, type RecapTopic } from "@/lib/ai/recap";
import { isPlatformCapExceeded } from "@/lib/ai/usage-cap";
import type { Locale } from "@/i18n/config";

export type DailyRecap = { id: string; topic: RecapTopic; summary: string };

/** Bounds cost/prompt size for a single day's worth of messages. */
const MAX_MESSAGES_FOR_RECAP = 60;

function isoDateDaysAgo(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

type RecapRow = { id: string; topic: RecapTopic; summary: string; dismissed_at: string | null };

function visible(row: RecapRow | null): DailyRecap | null {
  if (!row || row.dismissed_at || !row.summary) return null;
  return { id: row.id, topic: row.topic, summary: row.summary };
}

/**
 * Yesterday's recap, written at most once per person per day: the first
 * load of the day makes the model call, every later one reads the row.
 *
 * A failed attempt is recorded too, as an empty row that is never shown.
 * Without it every page load of the day would pay for another attempt.
 */
export async function loadOrCreateDailyRecap(
  supabase: SupabaseClient,
  userId: string,
  locale: Locale,
): Promise<DailyRecap | null> {
  const yesterday = isoDateDaysAgo(1);

  const readExisting = async () => {
    const { data } = await supabase
      .from("daily_recaps")
      .select("id, topic, summary, dismissed_at")
      .eq("user_id", userId)
      .eq("recap_date", yesterday)
      .maybeSingle();
    return data as RecapRow | null;
  };

  const existing = await readExisting();
  if (existing) return visible(existing);

  const { data: messages } = await supabase
    .from("messages")
    .select("role, content")
    .eq("user_id", userId)
    .eq("modality", "text")
    .gte("created_at", `${yesterday}T00:00:00Z`)
    .lt("created_at", `${isoDateDaysAgo(0)}T00:00:00Z`)
    .order("created_at", { ascending: true })
    .limit(MAX_MESSAGES_FOR_RECAP);

  if (!messages || messages.length === 0) return null;

  const { data: profile } = await supabase.from("profiles").select("tier").eq("id", userId).single();
  const tier = profile?.tier ?? "free";
  // Not recorded as an attempt: nothing was spent, and the cap may lift later today.
  if (await isPlatformCapExceeded(tier)) return null;

  let result: ConversationSummary | null = null;
  try {
    result = await summarizeConversation(messages, locale, tier);
  } catch (error) {
    console.error("daily recap: summary failed:", error);
  }

  const { data: inserted, error } = await supabase
    .from("daily_recaps")
    .insert({
      user_id: userId,
      recap_date: yesterday,
      topic: result?.topic ?? "altele",
      summary: result?.summary ?? "",
      dismissed_at: result ? null : new Date().toISOString(),
    })
    .select("id, topic, summary, dismissed_at")
    .single();

  if (error) {
    // 23505: another tab or the phone wrote today's row first. Show that one.
    if (error.code === "23505") return visible(await readExisting());
    console.error("daily recap: insert failed:", error);
    return null;
  }

  return visible(inserted as RecapRow);
}
