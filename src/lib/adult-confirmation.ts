import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase-admin";

// Bump this when the Privacy Policy or the wording of the signup
// checkboxes changes in a way that affects what the user agreed to —
// existing consent records stay pinned to the version they actually saw.
// 2026-12-05: minimum age raised to 18; the age box now vouches for the
// birth date entered.
export const CONSENT_POLICY_VERSION = "2026-12-05";

/** Writes what a passed age-and-consent check leaves behind: the birth
 * year, the moment of confirmation, and the two consent records. Service
 * role only — users cannot write these columns themselves. The full birth
 * date is never stored. */
export async function recordAdultConfirmation(
  userId: string,
  birthYear: number,
  extra: { region?: string } = {},
): Promise<boolean> {
  const admin = supabaseAdmin();

  const { error: consentError } = await admin.from("consents").insert([
    { user_id: userId, consent_type: "age_attestation", policy_version: CONSENT_POLICY_VERSION },
    { user_id: userId, consent_type: "special_category_data", policy_version: CONSENT_POLICY_VERSION },
  ]);
  if (consentError) {
    console.error("recordAdultConfirmation: recording consent failed:", consentError);
    return false;
  }

  const { error: profileError } = await admin
    .from("profiles")
    .update({ ...extra, birth_year: birthYear, adult_confirmed_at: new Date().toISOString() })
    .eq("id", userId);
  if (profileError) {
    console.error("recordAdultConfirmation: updating profile failed:", profileError);
    return false;
  }
  return true;
}

/** False for accounts that never went through the check: made with Apple
 * or Google, or before the 18+ rule. They confirm before they can talk. */
export async function isAdultConfirmed(supabase: SupabaseClient, userId: string): Promise<boolean> {
  const { data } = await supabase.from("profiles").select("adult_confirmed_at").eq("id", userId).single();
  return Boolean(data?.adult_confirmed_at);
}
