import "server-only";
import { supabaseAdmin } from "@/lib/supabase-admin";

type Tier = "free" | "simplu" | "plus" | "avansat";
export type UsageKind = "reply" | "memory_extraction" | "recap" | "support_chat" | "voice_tts" | "voice_stt";

/**
 * $ per 1M tokens — matches CLAUDE.md's documented pricing, plus Sonnet 5 for
 * the marketing-site support-chat widget (support-chat.ts) — a different
 * model than the product's Haiku, so it needs its own row. Add a row here
 * whenever another model gets used (e.g. the FREE-tier GPT-4o-mini routing
 * described in CLAUDE.md, not yet implemented).
 */
const PRICING: Record<string, { input: number; output: number }> = {
  "claude-haiku-4-5-20251001": { input: 1, output: 5 },
  "claude-sonnet-5": { input: 2, output: 10 },
};

/**
 * Sliding daily budget, not a lifetime total — resets at UTC midnight,
 * same convention as the per-tier daily message cap in rate-limit.ts.
 * Two thresholds, decided in chat: a soft one that only degrades FREE
 * (protects the revenue-generating tiers from a FREE-tier cost spike)
 * and a hard one, well above it, that stops everyone — a safety net for
 * a bug or attack that runs up cost regardless of tier. Conservative
 * pre-launch defaults (chosen with near-zero real traffic) — revisit
 * once there's real usage data to calibrate against.
 */
const FREE_DAILY_CAP_USD = 5;
const TOTAL_DAILY_CAP_USD = 25;
/**
 * The public support chat can be reached without an account, so it gets a
 * small budget of its own and is left out of the total above: traffic
 * nobody signed in for must not be able to switch the product off.
 */
const SUPPORT_DAILY_CAP_USD = 3;

function computeCost(model: string, inputTokens: number, outputTokens: number): number {
  let pricing = PRICING[model];
  if (!pricing) {
    // A model missing from the table must not count as free: that would
    // quietly switch the daily cap off. It is charged at the dearest rate
    // known, and the log says which row to add.
    console.error(`computeCost: no price for model "${model}"; charging the highest known rate.`);
    pricing = Object.values(PRICING).reduce((a, b) => (b.output > a.output ? b : a));
  }
  return (inputTokens / 1_000_000) * pricing.input + (outputTokens / 1_000_000) * pricing.output;
}

export async function recordUsage(
  kind: UsageKind,
  tier: string,
  model: string,
  inputTokens: number,
  outputTokens: number,
): Promise<void> {
  const cost_usd = computeCost(model, inputTokens, outputTokens);
  const { error } = await supabaseAdmin().from("ai_usage_events").insert({
    kind,
    tier,
    model,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    cost_usd,
  });
  if (error) console.error("recordUsage failed:", error);
}

/** For calls priced by something other than tokens (voice: characters, seconds). */
export async function recordFlatCost(kind: UsageKind, tier: string, model: string, costUsd: number): Promise<void> {
  const { error } = await supabaseAdmin().from("ai_usage_events").insert({
    kind,
    tier,
    model,
    input_tokens: 0,
    output_tokens: 0,
    cost_usd: costUsd,
  });
  if (error) console.error("recordFlatCost failed:", error);
}

function todayStartUtc(): string {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  return start.toISOString();
}

// Summed in the database (ai_cost_since). Fetching the rows and adding
// them here stopped at the API's 1000-row page, so the cap could never
// trip on a busy day. An unreadable total counts as over the cap: the
// cap exists for the day something has gone wrong.
async function sumCostSince(since: string, tier?: Tier | "support"): Promise<number> {
  const { data, error } = await supabaseAdmin().rpc("ai_cost_since", { since, only_tier: tier ?? null });
  if (error || data === null) {
    console.error("sumCostSince failed:", error);
    return Number.POSITIVE_INFINITY;
  }
  return Number(data);
}

export async function isPlatformCapExceeded(tier: string): Promise<boolean> {
  const since = todayStartUtc();

  const supportToday = await sumCostSince(since, "support");
  if (tier === "support") return supportToday >= SUPPORT_DAILY_CAP_USD;

  const totalToday = await sumCostSince(since);
  if (totalToday - supportToday >= TOTAL_DAILY_CAP_USD) return true;

  if (tier === "free") {
    const freeToday = await sumCostSince(since, "free");
    if (freeToday >= FREE_DAILY_CAP_USD) return true;
  }

  return false;
}
