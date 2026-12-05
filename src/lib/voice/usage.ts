import "server-only";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { MONTHLY_VOICE_SECONDS } from "./config";

function monthStartUtc(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export function monthlyVoiceSeconds(tier: string): number {
  return MONTHLY_VOICE_SECONDS[tier] ?? 0;
}

/**
 * Seconds of spoken reply left this calendar month. A total that can't be
 * read counts as none left: the limit is what keeps the voice bill bounded.
 */
export async function remainingVoiceSeconds(userId: string, tier: string): Promise<number> {
  const allowance = monthlyVoiceSeconds(tier);
  if (allowance <= 0) return 0;
  const { data, error } = await supabaseAdmin().rpc("voice_seconds_since", { uid: userId, since: monthStartUtc() });
  if (error || data === null) {
    console.error("remainingVoiceSeconds failed:", error);
    return 0;
  }
  return Math.max(0, allowance - Number(data));
}

export async function recordVoiceUse(userId: string, seconds: number, characters: number): Promise<void> {
  const { error } = await supabaseAdmin()
    .from("voice_usage_events")
    .insert({ user_id: userId, seconds: Math.round(seconds * 100) / 100, characters });
  if (error) console.error("recordVoiceUse failed:", error);
}
