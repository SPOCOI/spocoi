import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { getMobileUser } from "@/lib/supabase/mobile";
import { checkAgeAndConsent } from "@/lib/age";
import { recordAdultConfirmation } from "@/lib/adult-confirmation";

/** Whether this account has been through the age check. Accounts made
 * with Apple or Google, or before the 18+ rule, have not. */
export async function GET(request: NextRequest) {
  const auth = await getMobileUser(request);
  if (!auth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  // A read that fails is not an answer. Saying "not confirmed" here would
  // put the age step in front of someone who already passed it, so the
  // app is told the answer is unavailable and carries on; messages from an
  // unconfirmed account are refused on the server either way.
  const { data, error } = await auth.supabase
    .from("profiles")
    .select("adult_confirmed_at")
    .eq("id", auth.user.id)
    .maybeSingle();
  if (error || !data) {
    console.error("confirm-adult: reading the profile failed:", error ?? "no row");
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
  return NextResponse.json({ confirmed: Boolean(data.adult_confirmed_at) });
}

/** The same questions as email signup, for an account that skipped them. */
export async function POST(request: NextRequest) {
  const auth = await getMobileUser(request);
  if (!auth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid-json" }, { status: 400 });
  }

  const { birthDate, birthDateConfirmed, specialCategoryConsent } = (body ?? {}) as Record<string, unknown>;
  const check = checkAgeAndConsent({ birthDate, birthDateConfirmed, specialCategoryConsent });
  if (check.status !== "ok") return NextResponse.json({ status: check.status });

  const saved = await recordAdultConfirmation(auth.user.id, check.birthYear);
  return NextResponse.json({ status: saved ? "ok" : "error" });
}
