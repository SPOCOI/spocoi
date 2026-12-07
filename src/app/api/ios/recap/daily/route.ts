import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { getMobileUser } from "@/lib/supabase/mobile";
import { loadOrCreateDailyRecap } from "@/lib/recap/daily";
import { appLocale } from "@/i18n/config";

export async function GET(request: NextRequest) {
  const auth = await getMobileUser(request);
  if (!auth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  // The app sends the language its screens are in (see APIClient.swift).
  const locale = appLocale(request.headers.get("accept-language"));
  const recap = await loadOrCreateDailyRecap(auth.supabase, auth.user.id, locale);
  return NextResponse.json({ recap });
}

export async function POST(request: NextRequest) {
  const auth = await getMobileUser(request);
  if (!auth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid-json" }, { status: 400 });
  }

  const { id } = (body ?? {}) as { id?: unknown };
  if (typeof id !== "string" || !id) {
    return NextResponse.json({ error: "invalid-body" }, { status: 400 });
  }

  await auth.supabase
    .from("daily_recaps")
    .update({ dismissed_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", auth.user.id);

  return NextResponse.json({ status: "ok" });
}
