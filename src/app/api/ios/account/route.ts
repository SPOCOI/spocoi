import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { getMobileUser } from "@/lib/supabase/mobile";
import { dailyMessageCap, dailyWindowStart } from "@/lib/rate-limit";
import { GEO_COUNTRY_HEADER, getCrisisResources, resolveCrisisZone } from "@/lib/crisis";
import type { Locale } from "@/i18n/config";
import { resolveRegion, type Region } from "@/lib/region";

/** Everything the app's Account tab shows, in one round trip. */
export async function GET(request: NextRequest) {
  const auth = await getMobileUser(request);
  if (!auth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { user, supabase } = auth;

  const [{ data: profile }, { data: subscription }, { count: messagesToday }] = await Promise.all([
    supabase.from("profiles").select("tier, region, mood_phase").eq("id", user.id).single(),
    supabase.from("subscriptions").select("source, status, expires_at").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("role", "user")
      .gte("created_at", dailyWindowStart()),
  ]);

  const tier = profile?.tier ?? "free";
  const region = (profile?.region as Region | null) ?? resolveRegion(undefined);
  // Numbers follow where the person is now; the labels follow the app's
  // own language, which it sends as Accept-Language (see APIClient.swift).
  const crisisZone = resolveCrisisZone(request.headers.get(GEO_COUNTRY_HEADER), region);
  const locale: Locale = request.headers.get("accept-language")?.trim().toLowerCase().startsWith("en") ? "en" : "ro";
  const crisis = getCrisisResources(crisisZone, locale);

  return NextResponse.json({
    email: user.email ?? null,
    memberSince: user.created_at,
    moonPhase: profile?.mood_phase ?? 0,
    tier,
    source: subscription?.source ?? null,
    status: subscription?.status ?? null,
    expiresAt: subscription?.expires_at ?? null,
    messagesToday: messagesToday ?? 0,
    dailyCap: dailyMessageCap(tier),
    // Only verified numbers: a zone without one sends an empty list plus
    // a note, and the app points to the emergency number alone.
    crisis: { emergency: crisis.emergency, lines: crisis.lines, note: crisis.note ?? null },
  });
}
