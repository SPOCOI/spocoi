import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { geolocation } from "@vercel/functions";
import { resolveRegion } from "@/lib/region";
import { localizedHref, type Locale } from "@/i18n/config";
import { parseAddressForm, writeAddressForm } from "@/lib/address-form";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { checkAgeAndConsent } from "@/lib/age";
import { recordAdultConfirmation } from "@/lib/adult-confirmation";
import { getClientIp, getOrCreateDeviceId, isRateLimited, recordRateLimitEvent } from "@/lib/abuse-rate-limit";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid-json" }, { status: 400 });
  }

  const { email, password, birthDate, birthDateConfirmed, specialCategoryConsent, addressForm } = (body ?? {}) as {
    addressForm?: unknown;
    email?: unknown;
    password?: unknown;
    birthDate?: unknown;
    birthDateConfirmed?: unknown;
    specialCategoryConsent?: unknown;
  };

  if (typeof email !== "string" || typeof password !== "string") {
    return NextResponse.json({ error: "invalid-body" }, { status: 400 });
  }

  // Adults only, plus explicit consent. Self-reported, not verified
  // against an ID; the app remembers an under-18 answer so the date
  // can't simply be re-picked.
  const check = checkAgeAndConsent({ birthDate, birthDateConfirmed, specialCategoryConsent });
  if (check.status !== "ok") return NextResponse.json({ status: check.status });

  const ip = await getClientIp();
  const deviceId = await getOrCreateDeviceId();
  if (await isRateLimited("signup", ip, deviceId)) {
    return NextResponse.json({ status: "rate-limited" });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  // The link in the confirmation email ends on a page that sends the person
  // back to the app, written in the language the app is in.
  const locale: Locale = request.headers.get("accept-language")?.trim().toLowerCase().startsWith("en") ? "en" : "ro";
  const emailRedirectTo = `${new URL(request.url).origin}${localizedHref("/app-confirmed", locale)}`;

  const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo, data: { locale } } });

  if (error) {
    console.error("ios/auth/signup: signUp failed:", error);
    return NextResponse.json({ status: "error", message: error.message });
  }

  await recordRateLimitEvent("signup", ip, deviceId);

  if (data.user) {
    const { country } = geolocation(request);
    await recordAdultConfirmation(data.user.id, check.birthYear, { region: resolveRegion(country) });
    // Optional: how the person wants to be addressed. Skipped means not asked again here.
    const form = parseAddressForm(addressForm);
    if (form) await writeAddressForm(supabaseAdmin(), data.user.id, form);
  }

  if (!data.session) {
    // "Confirm email" is on for this Supabase project — no session yet.
    return NextResponse.json({ status: "confirm-email" });
  }

  return NextResponse.json({
    status: "ok",
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  });
}
