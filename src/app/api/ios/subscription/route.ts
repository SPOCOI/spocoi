import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { getMobileUser } from "@/lib/supabase/mobile";

export async function GET(request: NextRequest) {
  const auth = await getMobileUser(request);
  if (!auth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { user, supabase } = auth;

  const [{ data: profile }, { data: subscription }] = await Promise.all([
    supabase.from("profiles").select("tier").eq("id", user.id).single(),
    supabase.from("subscriptions").select("source, status, expires_at").eq("user_id", user.id).maybeSingle(),
  ]);

  return NextResponse.json({
    tier: profile?.tier ?? "free",
    source: subscription?.source ?? null,
    status: subscription?.status ?? null,
    expiresAt: subscription?.expires_at ?? null,
  });
}
