"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { getStripe, getPriceId, type PaidTier } from "@/lib/stripe";
import { resolvePricingRegion } from "@/lib/region";
import { localizedHref, type Locale } from "@/i18n/config";

async function siteOrigin() {
  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin;
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${h.get("host")}`;
}

/** Stripe statuses in which a subscription still charges, or will again. */
const STILL_BILLING = new Set(["active", "trialing", "past_due", "unpaid", "paused"]);

/** Starts a Stripe-hosted Checkout session for a paid tier and returns
 * its URL — the client redirects the browser there. We don't create or
 * touch the `subscriptions` row here: that table is written exclusively
 * by the Stripe webhook once payment actually succeeds. */
export async function createCheckoutSession(
  tier: PaidTier,
  locale: Locale,
): Promise<{ status: "ok"; url: string } | { status: "error"; message?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email) return { status: "error", message: "not-authenticated" };

  // The Stripe webhook upserts on user_id, so a second subscription here
  // would overwrite the App Store row while Apple keeps billing.
  const { data: existing } = await supabase
    .from("subscriptions")
    .select("source, status, stripe_customer_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (existing?.source === "apple" && existing.status !== "canceled") {
    return { status: "error", message: "managed-by-app-store" };
  }
  // A plan that is still being paid for is changed from the billing portal.
  // A second checkout would start a second subscription next to the first,
  // and both would be charged.
  if (existing?.source === "stripe" && STILL_BILLING.has(existing.status)) {
    return { status: "error", message: "already-subscribed" };
  }

  const region = resolvePricingRegion(await headers());
  const origin = await siteOrigin();
  // Someone who paid before comes back as the same Stripe customer.
  const customer = existing?.stripe_customer_id
    ? { customer: existing.stripe_customer_id as string }
    : { customer_email: user.email };

  try {
    const session = await getStripe().checkout.sessions.create({
      mode: "subscription",
      ...customer,
      client_reference_id: user.id,
      line_items: [{ price: getPriceId(tier, region), quantity: 1 }],
      success_url: `${origin}${localizedHref("/account", locale)}?checkout=success`,
      cancel_url: `${origin}${localizedHref("/pricing", locale)}?checkout=cancelled`,
      metadata: { user_id: user.id, tier, region },
      subscription_data: { metadata: { user_id: user.id, tier, region } },
    });

    if (!session.url) return { status: "error", message: "no-url" };
    return { status: "ok", url: session.url };
  } catch (error) {
    console.error("createCheckoutSession failed:", error);
    return { status: "error" };
  }
}

/** Opens the Stripe-hosted billing portal (cancel, change payment
 * method, view invoices) for the signed-in user's existing subscription. */
export async function createPortalSession(
  locale: Locale,
): Promise<{ status: "ok"; url: string } | { status: "error"; message?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: "not-authenticated" };

  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("stripe_customer_id, source")
    .eq("user_id", user.id)
    .maybeSingle();

  if (subscription?.source === "apple") return { status: "error", message: "managed-by-app-store" };
  if (!subscription?.stripe_customer_id) return { status: "error", message: "no-subscription" };

  const origin = await siteOrigin();

  try {
    const session = await getStripe().billingPortal.sessions.create({
      customer: subscription.stripe_customer_id,
      return_url: `${origin}${localizedHref("/account", locale)}`,
    });
    return { status: "ok", url: session.url };
  } catch (error) {
    console.error("createPortalSession failed:", error);
    return { status: "error" };
  }
}
