import "server-only";
import { Environment, SignedDataVerifier } from "@apple/app-store-server-library";
import type {
  JWSTransactionDecodedPayload,
  ResponseBodyV2DecodedPayload,
} from "@apple/app-store-server-library";
import { supabaseAdmin } from "@/lib/supabase-admin";
import type { Region } from "@/lib/region";
import { APPLE_INC_ROOT_CA, APPLE_ROOT_CA_G3 } from "./root-certs";

export type AppleTier = "simplu" | "plus" | "avansat";

/** Must match the product IDs configured in App Store Connect and Spocoi.storekit. */
const PRODUCT_TIERS: Record<string, AppleTier> = {
  "com.spocoi.app.simplu.monthly": "simplu",
  "com.spocoi.app.plus.monthly": "plus",
  "com.spocoi.app.avansat.monthly": "avansat",
};

export function productTier(productId: string | undefined): AppleTier | null {
  return productId ? (PRODUCT_TIERS[productId] ?? null) : null;
}

/** Storefronts are ISO 3166-1 alpha-3 — mirrors resolveRegion in src/lib/region.ts. */
export function storefrontRegion(storefront: string | undefined): Region {
  if (storefront === "MDA") return "MD";
  if (storefront === "ROU") return "RO";
  return "UE";
}

/**
 * TestFlight and sandbox purchases arrive as Sandbox even against the
 * production backend, so both are accepted everywhere — both are signed by
 * Apple and fully verified. Xcode (local StoreKit testing) is NOT signed:
 * the library skips signature checks for it entirely, so it is only ever
 * accepted outside production and behind an explicit opt-in.
 */
function isAllowed(environment: Environment): boolean {
  if (environment === Environment.PRODUCTION || environment === Environment.SANDBOX) return true;
  return (
    environment === Environment.XCODE &&
    process.env.NODE_ENV !== "production" &&
    process.env.APPLE_ALLOW_XCODE === "1"
  );
}

function verifierFor(claimedEnvironment: string | undefined): SignedDataVerifier | null {
  const environment = Object.values(Environment).find((e) => e === claimedEnvironment);
  if (!environment || !isAllowed(environment)) return null;

  const bundleId = process.env.APPLE_BUNDLE_ID;
  if (!bundleId) throw new Error("Missing APPLE_BUNDLE_ID — check .env.local.");

  const appAppleId = process.env.APPLE_APP_APPLE_ID ? Number(process.env.APPLE_APP_APPLE_ID) : undefined;
  // Production verification needs the numeric App Store app id, which only
  // exists once the app is created in App Store Connect.
  if (environment === Environment.PRODUCTION && appAppleId === undefined) return null;

  return new SignedDataVerifier(
    [Buffer.from(APPLE_ROOT_CA_G3, "base64"), Buffer.from(APPLE_INC_ROOT_CA, "base64")],
    true,
    environment,
    bundleId,
    appAppleId,
  );
}

/** Unverified peek, used only to pick which verifier to run — the verifier itself enforces the environment. */
function claimedEnvironment(jws: string): string | undefined {
  try {
    const payload = JSON.parse(Buffer.from(jws.split(".")[1] ?? "", "base64url").toString("utf8"));
    return payload.environment ?? payload.data?.environment;
  } catch {
    return undefined;
  }
}

export async function verifyTransaction(jws: string): Promise<JWSTransactionDecodedPayload | null> {
  const verifier = verifierFor(claimedEnvironment(jws));
  if (!verifier) return null;
  try {
    return await verifier.verifyAndDecodeTransaction(jws);
  } catch (error) {
    console.error("Apple transaction verification failed:", error);
    return null;
  }
}

export async function verifyNotification(
  signedPayload: string,
): Promise<{ notification: ResponseBodyV2DecodedPayload; verifier: SignedDataVerifier } | null> {
  const verifier = verifierFor(claimedEnvironment(signedPayload));
  if (!verifier) return null;
  try {
    return { notification: await verifier.verifyAndDecodeNotification(signedPayload), verifier };
  } catch (error) {
    console.error("Apple notification verification failed:", error);
    return null;
  }
}

export type ApplyResult =
  | "ok"
  | "stale"
  | "unknown-product"
  | "missing-user"
  | "user-mismatch"
  | "conflict"
  | "error";

export type ExistingSubscription = {
  source: string | null;
  status: string | null;
  expires_at: string | null;
  apple_original_transaction_id: string | null;
};

type TransactionFacts = Pick<
  JWSTransactionDecodedPayload,
  "expiresDate" | "revocationDate" | "originalTransactionId"
>;

export function isTransactionActive(tx: TransactionFacts, now: number): boolean {
  return !tx.revocationDate && (tx.expiresDate ?? 0) > now;
}

/**
 * Transactions do not arrive in order: StoreKit replays old ones at launch
 * and on restore, and Apple retries notifications. Only the newest period
 * of the subscription the row describes may change it.
 *
 * - "conflict": a live purchase next to a live Stripe subscription.
 * - "stale": nothing to write. Either an older period of the same Apple
 *   subscription, or an ended one that the current plan does not come from
 *   (an admin grant, Stripe, a different Apple subscription).
 */
export function decideAppleWrite(
  tx: TransactionFacts,
  existing: ExistingSubscription | null,
  now: number,
): "apply" | "stale" | "conflict" {
  const active = isTransactionActive(tx, now);
  const sameAppleSubscription =
    existing?.source === "apple" &&
    existing.apple_original_transaction_id !== null &&
    existing.apple_original_transaction_id === (tx.originalTransactionId ?? null);

  if (!active && !sameAppleSubscription) return "stale";

  if (sameAppleSubscription && existing?.expires_at) {
    const storedExpiry = new Date(existing.expires_at).getTime();
    if ((tx.expiresDate ?? 0) < storedExpiry) return "stale";
  }

  if (existing?.source === "stripe" && (existing.status === "active" || existing.status === "trialing")) {
    return "conflict";
  }
  return "apply";
}

/**
 * Writes a verified Apple transaction into the same subscriptions row +
 * profiles.tier that the Stripe webhook maintains, so every existing tier
 * gate (rate limits, cost caps) works unchanged. Idempotent: replaying the
 * same transaction converges to the same state.
 */
export async function applyAppleTransaction(
  tx: JWSTransactionDecodedPayload,
  expectedUserId?: string,
): Promise<{ result: ApplyResult; userId?: string }> {
  const tier = productTier(tx.productId);
  if (!tier) return { result: "unknown-product" };

  const db = supabaseAdmin();

  let userId = tx.appAccountToken?.toLowerCase();
  if (!userId && tx.originalTransactionId) {
    const { data } = await db
      .from("subscriptions")
      .select("user_id")
      .eq("apple_original_transaction_id", tx.originalTransactionId)
      .maybeSingle();
    userId = data?.user_id;
  }
  if (!userId) return { result: "missing-user" };
  if (expectedUserId && userId !== expectedUserId.toLowerCase()) return { result: "user-mismatch" };

  const { data: existing } = await db
    .from("subscriptions")
    .select("source, status, expires_at, apple_original_transaction_id")
    .eq("user_id", userId)
    .maybeSingle();

  const now = Date.now();
  const decision = decideAppleWrite(tx, existing as ExistingSubscription | null, now);
  if (decision === "stale") return { result: "stale", userId };
  // A live Stripe subscription would keep billing if its row were
  // overwritten — leave it alone and surface the double purchase instead.
  if (decision === "conflict") {
    console.error("Apple purchase for a user with an active Stripe subscription:", userId, tx.originalTransactionId);
    return { result: "conflict", userId };
  }

  const isActive = isTransactionActive(tx, now);
  const expiresAt = tx.expiresDate ? new Date(tx.expiresDate).toISOString() : null;
  const effectiveTier = isActive ? tier : "free";

  const { error: subError } = await db.from("subscriptions").upsert(
    {
      user_id: userId,
      tier: effectiveTier,
      region: storefrontRegion(tx.storefront),
      stripe_customer_id: null,
      stripe_subscription_id: null,
      status: isActive ? "active" : "canceled",
      current_period_end: expiresAt,
      source: "apple",
      granted_by: null,
      expires_at: expiresAt,
      apple_original_transaction_id: tx.originalTransactionId ?? null,
      apple_environment: tx.environment ?? null,
    },
    { onConflict: "user_id" },
  );
  if (subError) {
    console.error("applyAppleTransaction (subscriptions) failed:", subError);
    return { result: "error", userId };
  }

  const { error: profileError } = await db.from("profiles").update({ tier: effectiveTier }).eq("id", userId);
  if (profileError) {
    console.error("applyAppleTransaction (profiles) failed:", profileError);
    return { result: "error", userId };
  }

  return { result: "ok", userId };
}
