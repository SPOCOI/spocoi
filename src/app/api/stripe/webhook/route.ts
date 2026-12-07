import "server-only";
import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe, planFromPriceId } from "@/lib/stripe";
import { supabaseAdmin } from "@/lib/supabase-admin";

/** The only writer of the `subscriptions` table and of `profiles.tier` —
 * intentionally: a user must never be able to grant themselves a paid
 * tier by editing client state, only Stripe confirming real payment can. */

function tierFromMetadata(metadata: Stripe.Metadata | null | undefined): string {
  const tier = metadata?.tier;
  return tier === "simplu" || tier === "plus" || tier === "avansat" ? tier : "free";
}

/**
 * The plan comes from the price being paid. A change of plan made in
 * Stripe's own portal changes the price but leaves the labels from the
 * original purchase untouched, so the labels are only the fallback, for a
 * price this deployment no longer lists.
 */
function planOf(subscription: Stripe.Subscription): { tier: string; region: string } {
  const paid = planFromPriceId(subscription.items.data[0]?.price?.id);
  return {
    tier: paid?.tier ?? tierFromMetadata(subscription.metadata),
    region: subscription.metadata?.region ?? paid?.region ?? "UE",
  };
}

/** current_period_end moved from the subscription itself to its first
 * item in this Stripe API version — a single-price subscription (our
 * case) has exactly one. */
function currentPeriodEndOf(subscription: Stripe.Subscription): string | null {
  const seconds = subscription.items.data[0]?.current_period_end;
  return seconds ? new Date(seconds * 1000).toISOString() : null;
}

async function upsertSubscription(params: {
  userId: string;
  tier: string;
  region: string;
  stripeCustomerId: string;
  stripeSubscriptionId: string | null;
  status: string;
  currentPeriodEnd: string | null;
}) {
  const admin = supabaseAdmin();

  // An ended or unpaid Stripe subscription must not take away a plan that
  // now comes from somewhere else (an admin grant, the App Store), nor one
  // from a newer Stripe subscription.
  if (params.tier === "free") {
    const { data: existing } = await admin
      .from("subscriptions")
      .select("source, status, stripe_subscription_id")
      .eq("user_id", params.userId)
      .maybeSingle();
    const paidElsewhere =
      existing?.status === "active" &&
      (existing.source !== "stripe" ||
        (existing.stripe_subscription_id !== null &&
          existing.stripe_subscription_id !== params.stripeSubscriptionId));
    if (paidElsewhere) return;
  }

  const { error } = await admin.from("subscriptions").upsert(
    {
      user_id: params.userId,
      tier: params.tier,
      region: params.region,
      stripe_customer_id: params.stripeCustomerId,
      stripe_subscription_id: params.stripeSubscriptionId,
      status: params.status,
      current_period_end: params.currentPeriodEnd,
      source: "stripe",
      granted_by: null,
      expires_at: null,
    },
    { onConflict: "user_id" },
  );
  // Thrown, not just logged: the route then answers 500 and Stripe sends
  // the event again, instead of a payment being taken with no plan given.
  // The account was deleted: there is nobody to give the plan to, and
  // asking Stripe to send the event again would never change that.
  if (error?.code === "23503") {
    console.warn("stripe webhook: event for an account that no longer exists:", params.userId);
    return;
  }
  if (error) throw new Error(`subscriptions upsert failed: ${error.message}`);

  const { error: profileError } = await admin
    .from("profiles")
    .update({ tier: params.tier })
    .eq("id", params.userId);
  if (profileError) throw new Error(`profiles tier update failed: ${profileError.message}`);
}

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!signature || !webhookSecret) {
    return NextResponse.json({ error: "Missing signature or webhook secret" }, { status: 400 });
  }

  const rawBody = await request.text();
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (error) {
    console.error("stripe webhook: signature verification failed:", error);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.user_id ?? session.client_reference_id;
        let region = session.metadata?.region ?? "UE";
        let tier = tierFromMetadata(session.metadata);
        const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id;
        const subscriptionId =
          typeof session.subscription === "string" ? session.subscription : session.subscription?.id;

        if (!userId || !customerId) {
          console.error("stripe webhook: checkout.session.completed missing user_id or customer", session.id);
          break;
        }

        let currentPeriodEnd: string | null = null;
        if (subscriptionId) {
          const subscription = await getStripe().subscriptions.retrieve(subscriptionId);
          currentPeriodEnd = currentPeriodEndOf(subscription);
          const paid = planFromPriceId(subscription.items.data[0]?.price?.id);
          if (paid) {
            tier = paid.tier;
            region = session.metadata?.region ?? paid.region;
          }
        }

        await upsertSubscription({
          userId,
          tier,
          region,
          stripeCustomerId: customerId,
          stripeSubscriptionId: subscriptionId ?? null,
          status: "active",
          currentPeriodEnd,
        });
        break;
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        const userId = subscription.metadata?.user_id;
        const plan = planOf(subscription);
        const region = plan.region;
        const tier = subscription.status === "active" || subscription.status === "trialing" ? plan.tier : "free";
        const customerId =
          typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;

        if (!userId) {
          console.error("stripe webhook: customer.subscription.updated missing user_id", subscription.id);
          break;
        }

        await upsertSubscription({
          userId,
          tier,
          region,
          stripeCustomerId: customerId,
          stripeSubscriptionId: subscription.id,
          status: subscription.status,
          currentPeriodEnd: currentPeriodEndOf(subscription),
        });
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const userId = subscription.metadata?.user_id;
        const region = subscription.metadata?.region ?? "UE";
        const customerId =
          typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;

        if (!userId) {
          console.error("stripe webhook: customer.subscription.deleted missing user_id", subscription.id);
          break;
        }

        await upsertSubscription({
          userId,
          tier: "free",
          region,
          stripeCustomerId: customerId,
          stripeSubscriptionId: subscription.id,
          status: "canceled",
          currentPeriodEnd: null,
        });
        break;
      }

      default:
        break;
    }
  } catch (error) {
    console.error(`stripe webhook: failed handling ${event.type}:`, error);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
