import "server-only";
import { supabaseAdmin } from "@/lib/supabase-admin";

type Tier = "free" | "simplu" | "plus" | "avansat";

/**
 * Daily text-message caps, per tier. FREE matches the usage assumption
 * already baked into the financial model's cost estimate ("30 msg/day x 5
 * days active" — see CLAUDE.md / SPOCOI_Financial_Model_UPDATED.xlsx), so
 * enforcing it here doesn't invent a new number, just makes the existing
 * assumption real. Paid-tier numbers are provisional placeholders — nobody
 * is actually on a paid tier yet (no Stripe), revisit these once real
 * subscriptions exist to differentiate.
 */
const DAILY_MESSAGE_CAP: Record<Tier, number> = {
  free: 30,
  simplu: 150,
  plus: 400,
  avansat: 1000,
};

export function dailyMessageCap(tier: string): number {
  return DAILY_MESSAGE_CAP[tier as Tier] ?? DAILY_MESSAGE_CAP.free;
}

/** Start of the day the daily cap counts from (UTC midnight). */
export function dailyWindowStart(): string {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  return start.toISOString();
}

/** Pure abuse prevention — applies to every tier, not a cost/business lever. */
const BURST_WINDOW_SECONDS = 60;
const BURST_MAX_MESSAGES = 10;

export type RateLimitResult =
  | { limited: false }
  | { limited: true; reason: "burst" | "daily" };

/** A person's message, in characters. Long enough for anything someone
 * would type about their day; short enough that one account can't spend
 * the platform's AI budget in a handful of messages. */
export const MAX_MESSAGE_LENGTH = 4000;

// Counts come from message_send_events, a log only the server can write.
// Counting rows in `messages` let people reset their own limit by deleting
// a conversation.
async function countSendsSince(userId: string, since: string): Promise<number | null> {
  const { count, error } = await supabaseAdmin()
    .from("message_send_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", since);
  if (error) {
    console.error("countSendsSince failed:", error);
    return null;
  }
  return count ?? 0;
}

export async function countMessagesToday(userId: string): Promise<number> {
  return (await countSendsSince(userId, dailyWindowStart())) ?? 0;
}

/**
 * Call once per message accepted for a reply, before generating it.
 * Returns the log entry's id so it can be taken back if no reply comes.
 */
export async function recordMessageSend(userId: string): Promise<number | null> {
  const { data, error } = await supabaseAdmin()
    .from("message_send_events")
    .insert({ user_id: userId })
    .select("id")
    .single();
  if (error || !data) {
    console.error("recordMessageSend failed:", error);
    return null;
  }
  return data.id as number;
}

/** Takes a send back out of the log: the message got no reply, so it
 * shouldn't count against the day's limit. */
export async function forgetMessageSend(eventId: number | null): Promise<void> {
  if (eventId === null) return;
  const { error } = await supabaseAdmin().from("message_send_events").delete().eq("id", eventId);
  if (error) console.error("forgetMessageSend failed:", error);
}

export type SendClaim = { limited: false; eventId: number } | { limited: true; reason: "burst" | "daily" };

/**
 * Checks the limits and records the send in one step in the database, so
 * requests arriving at the same instant take turns instead of all reading
 * the same count and all passing. Returns the log entry's id, to be taken
 * back with forgetMessageSend if no reply comes.
 */
export async function claimMessageSend(userId: string, tier: string): Promise<SendClaim> {
  const { data, error } = await supabaseAdmin().rpc("record_message_send_if_allowed", {
    p_user_id: userId,
    p_daily_cap: dailyMessageCap(tier),
    p_day_start: dailyWindowStart(),
    p_burst_max: BURST_MAX_MESSAGES,
    p_burst_seconds: BURST_WINDOW_SECONDS,
  });
  const row = (Array.isArray(data) ? data[0] : data) as { event_id: number | null; refused: string | null } | null;
  // If the limit can't be read, hold the message rather than wave it
  // through: an unreadable limit is not an absent one.
  if (error || !row) {
    console.error("claimMessageSend failed:", error);
    return { limited: true, reason: "burst" };
  }
  if (row.event_id === null) return { limited: true, reason: row.refused === "daily" ? "daily" : "burst" };
  return { limited: false, eventId: Number(row.event_id) };
}

/** Read-only look at the limits, for screens that show them. Sending goes
 * through claimMessageSend. */
export async function checkRateLimit(userId: string, tier: string): Promise<RateLimitResult> {
  const burstSince = new Date(Date.now() - BURST_WINDOW_SECONDS * 1000).toISOString();
  const burstCount = await countSendsSince(userId, burstSince);
  const dailyCount = await countSendsSince(userId, dailyWindowStart());

  // If the count can't be read, hold the message rather than wave it
  // through: an unreadable limit is not an absent one.
  if (burstCount === null || burstCount >= BURST_MAX_MESSAGES) {
    return { limited: true, reason: "burst" };
  }
  if (dailyCount === null || dailyCount >= dailyMessageCap(tier)) {
    return { limited: true, reason: "daily" };
  }
  return { limited: false };
}
