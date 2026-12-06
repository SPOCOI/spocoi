import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { applyAppleTransaction, verifyNotification } from "@/lib/apple/app-store";

/**
 * App Store Server Notifications V2. Renewals, expirations, refunds and
 * revocations all carry the current transaction, whose own expiresDate /
 * revocationDate already say whether access should continue — so they all
 * go through the same applyAppleTransaction, rather than a switch per type.
 */
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid-json" }, { status: 400 });
  }

  const { signedPayload } = (body ?? {}) as { signedPayload?: unknown };
  if (typeof signedPayload !== "string" || !signedPayload) {
    return NextResponse.json({ error: "invalid-body" }, { status: 400 });
  }

  const verified = await verifyNotification(signedPayload);
  if (!verified) return NextResponse.json({ error: "invalid-signature" }, { status: 400 });
  const { notification, verifier } = verified;

  const signedTransactionInfo = notification.data?.signedTransactionInfo;
  if (!signedTransactionInfo) {
    // TEST notifications and summary-only types carry no transaction.
    return NextResponse.json({ received: true });
  }

  let tx;
  try {
    tx = await verifier.verifyAndDecodeTransaction(signedTransactionInfo);
  } catch (error) {
    console.error("Apple notification transaction failed verification:", error);
    return NextResponse.json({ error: "invalid-transaction" }, { status: 400 });
  }

  const { result, userId } = await applyAppleTransaction(tx);
  if (result === "error") {
    // 5xx makes Apple retry the notification later.
    return NextResponse.json({ error: "apply-failed" }, { status: 500 });
  }
  if (result !== "ok" && result !== "stale") {
    console.error("Apple notification not applied:", notification.notificationType, result, tx.originalTransactionId);
  }

  if (result === "ok" && userId && notification.notificationType === "DID_FAIL_TO_RENEW") {
    await supabaseAdmin()
      .from("subscriptions")
      .update({ status: "past_due" })
      .eq("user_id", userId)
      .eq("source", "apple");
  }

  return NextResponse.json({ received: true });
}
