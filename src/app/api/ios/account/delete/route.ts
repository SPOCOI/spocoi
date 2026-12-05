import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { getMobileUser } from "@/lib/supabase/mobile";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { getStripe } from "@/lib/stripe";

/**
 * Permanent account deletion from the app (App Store guideline 5.1.1(v)).
 * Same effect as deleteAccount() in src/app/actions/account.ts: removing
 * the auth user cascades through every table.
 *
 * A Stripe subscription is cancelled first, so nobody keeps paying for an
 * account that no longer exists; if that fails, nothing is deleted. An
 * App Store subscription can only be cancelled by the user — the app says
 * so before asking for confirmation.
 */
export async function POST(request: NextRequest) {
  const auth = await getMobileUser(request);
  if (!auth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { user, supabase } = auth;

  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("source, status, stripe_subscription_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (
    subscription?.source === "stripe" &&
    subscription.status !== "canceled" &&
    subscription.stripe_subscription_id
  ) {
    try {
      await getStripe().subscriptions.cancel(subscription.stripe_subscription_id);
    } catch (error) {
      console.error("ios account delete: stripe cancel failed:", error);
      return NextResponse.json({ status: "error", reason: "subscription" });
    }
  }

  const { error } = await supabaseAdmin().auth.admin.deleteUser(user.id);
  if (error) {
    console.error("ios account delete failed:", error);
    return NextResponse.json({ status: "error" });
  }

  return NextResponse.json({ status: "ok" });
}
