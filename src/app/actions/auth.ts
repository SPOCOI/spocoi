"use server";

import { parseAddressForm, writeAddressForm } from "@/lib/address-form";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { localizedHref, type Locale } from "@/i18n/config";
import { REGION_HEADER, resolveRegion } from "@/lib/region";
import {
  getClientIp,
  getOrCreateDeviceId,
  isAuthAttemptRefused,
  isRateLimited,
  recordRateLimitEvent,
} from "@/lib/abuse-rate-limit";
import { checkAgeAndConsent } from "@/lib/age";
import { recordAdultConfirmation } from "@/lib/adult-confirmation";
import { closeAgeGate, isAgeGateClosed } from "@/lib/age-gate";
import { SIGNUPS_OPEN } from "@/lib/signups";

export type AuthResult = {
  status: "ok" | "confirm-email" | "error" | "rate-limited" | "consent-required" | "adults-only";
  message?: string;
};

async function siteOrigin() {
  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin;
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${h.get("host")}`;
}

export async function signUp(
  email: string,
  password: string,
  locale: Locale,
  birthDate: string,
  birthDateConfirmed: boolean,
  specialCategoryConsent: boolean,
  addressForm: string | null = null,
): Promise<AuthResult> {
  // Paused while the waitlist runs; the page redirects, this closes the action too.
  if (!SIGNUPS_OPEN) return { status: "error" };
  // Adults only, plus explicit Art. 9(2)(a) consent to process
  // health-adjacent data (mood, memory entries, conversation content).
  // The form asks for a birth date without naming the threshold, and an
  // under-18 answer closes the gate for this browser so the date can't
  // simply be retyped. Self-reported, not ID-verified.
  if (await isAgeGateClosed()) return { status: "adults-only" };
  const check = checkAgeAndConsent({ birthDate, birthDateConfirmed, specialCategoryConsent });
  if (check.status === "adults-only") await closeAgeGate();
  if (check.status !== "ok") return { status: check.status };

  const supabase = await createClient();
  const origin = await siteOrigin();

  const ip = await getClientIp();
  const deviceId = await getOrCreateDeviceId();
  if (await isRateLimited("signup", ip, deviceId)) {
    return { status: "rate-limited" };
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/confirm?next=${encodeURIComponent(localizedHref("/home", locale))}`,
      // Lets the confirmation and reset emails be written in the person's language.
      data: { locale },
    },
  });

  if (error) {
    console.error("signUp failed:", error);
    return { status: "error", message: error.message };
  }

  await recordRateLimitEvent("signup", ip, deviceId);

  if (data.user) {
    const h = await headers();
    const region = h.get(REGION_HEADER) ?? resolveRegion(undefined);
    await recordAdultConfirmation(data.user.id, check.birthYear, { region });
    // Optional: how the person wants to be addressed.
    const form = parseAddressForm(addressForm);
    if (form) await writeAddressForm(supabaseAdmin(), data.user.id, form);
  }

  return data.session ? { status: "ok" } : { status: "confirm-email" };
}

/** Sends the confirmation email once more. Supabase itself refuses a
 * second one for the same address within a minute. */
export async function resendConfirmation(
  email: string,
  locale: Locale,
): Promise<{ status: "ok" | "wait" | "error" }> {
  if (!email || email.length > 320) return { status: "error" };
  const supabase = await createClient();
  const origin = await siteOrigin();
  // The same link as the first email, so the person lands in their language.
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: {
      emailRedirectTo: `${origin}/auth/confirm?next=${encodeURIComponent(localizedHref("/home", locale))}`,
    },
  });
  if (!error) return { status: "ok" };
  if (error.status === 429) return { status: "wait" };
  console.error("resendConfirmation failed:", error);
  return { status: "error" };
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  if (await isAuthAttemptRefused("signin", email)) return { status: "rate-limited" };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    console.error("signIn failed:", error);
    return { status: "error", message: error.message };
  }
  return { status: "ok" };
}

/** Sends a link for choosing a new password. The answer is the same
 * whether or not the address has an account, so it can't be used to find
 * out who is signed up. */
export async function requestPasswordReset(email: string, locale: Locale): Promise<{ status: "ok" | "wait" }> {
  const address = email.trim();
  if (!address || address.length > 320) return { status: "ok" };
  if (await isAuthAttemptRefused("password_reset", address)) return { status: "wait" };
  const supabase = await createClient();
  const origin = await siteOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(address, {
    redirectTo: `${origin}/auth/confirm?next=${encodeURIComponent(localizedHref("/reset-password", locale))}`,
  });
  if (error?.status === 429) return { status: "wait" };
  if (error) console.error("requestPasswordReset failed:", error);
  return { status: "ok" };
}

/** Sets a new password for the person the emailed link signed in. */
export async function updatePassword(
  password: string,
): Promise<{ status: "ok" | "expired" | "same" | "weak" | "error" }> {
  if (password.length < 8 || password.length > 200) return { status: "weak" };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "expired" };

  const { error } = await supabase.auth.updateUser({ password });
  if (!error) return { status: "ok" };
  if (error.code === "same_password") return { status: "same" };
  if (error.code === "weak_password") return { status: "weak" };
  console.error("updatePassword failed:", error);
  return { status: "error" };
}

export async function signOut(locale: Locale) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(localizedHref("/", locale));
}

/** For accounts that never went through the age check — made before the
 * 18+ rule — the chat page asks once, and this is where the answer lands. */
export async function confirmAdultAccount(
  birthDate: string,
  birthDateConfirmed: boolean,
  specialCategoryConsent: boolean,
): Promise<AuthResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error" };

  if (await isAgeGateClosed()) return { status: "adults-only" };
  const check = checkAgeAndConsent({ birthDate, birthDateConfirmed, specialCategoryConsent });
  if (check.status === "adults-only") await closeAgeGate();
  if (check.status !== "ok") return { status: check.status };

  return { status: (await recordAdultConfirmation(user.id, check.birthYear)) ? "ok" : "error" };
}
