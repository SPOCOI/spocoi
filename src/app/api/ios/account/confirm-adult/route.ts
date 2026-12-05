import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { getMobileUser } from "@/lib/supabase/mobile";
import { checkAgeAndConsent } from "@/lib/age";
import { isAdultConfirmed, recordAdultConfirmation } from "@/lib/adult-confirmation";

/** Whether this account has been through the age check. Accounts made
 * with Apple or Google, or before the 18+ rule, have not. */
export async function GET(request: NextRequest) {
  const auth = await getMobileUser(request);
  if (!auth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ confirmed: await isAdultConfirmed(auth.supabase, auth.user.id) });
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
