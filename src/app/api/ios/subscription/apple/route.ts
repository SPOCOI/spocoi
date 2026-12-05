import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { getMobileUser } from "@/lib/supabase/mobile";
import { applyAppleTransaction, verifyTransaction } from "@/lib/apple/app-store";

/** Called by the app after a StoreKit purchase, restore, or Transaction.updates event. */
export async function POST(request: NextRequest) {
  const auth = await getMobileUser(request);
  if (!auth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid-json" }, { status: 400 });
  }

  const { signedTransaction } = (body ?? {}) as { signedTransaction?: unknown };
  if (typeof signedTransaction !== "string" || !signedTransaction) {
    return NextResponse.json({ error: "invalid-body" }, { status: 400 });
  }

  const tx = await verifyTransaction(signedTransaction);
  if (!tx) return NextResponse.json({ status: "invalid-transaction" }, { status: 400 });

  const { result } = await applyAppleTransaction(tx, auth.user.id);
  if (result === "error") return NextResponse.json({ status: "error" }, { status: 500 });

  return NextResponse.json({ status: result });
}
