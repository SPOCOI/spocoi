import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { getMobileUser } from "@/lib/supabase/mobile";
import { parseAddressForm, writeAddressForm } from "@/lib/address-form";

/** Sets or clears how the person wants to be addressed. */
export async function POST(request: NextRequest) {
  const auth = await getMobileUser(request);
  if (!auth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid-json" }, { status: 400 });
  }
  const raw = (body as { addressForm?: unknown } | null)?.addressForm;
  const form = parseAddressForm(raw);
  // Anything but the two forms or an explicit null is a mistake, not "clear".
  if (form === null && raw !== null) return NextResponse.json({ error: "invalid-body" }, { status: 400 });

  const ok = await writeAddressForm(auth.supabase, auth.user.id, form);
  return NextResponse.json({ status: ok ? "ok" : "error", addressForm: ok ? form : undefined });
}
