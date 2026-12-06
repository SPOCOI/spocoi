import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { geolocation } from "@vercel/functions";
import { supabaseAdmin } from "@/lib/supabase-admin";

// Own minimal pageview logger for the admin dashboard — Vercel Web Analytics
// (enabled separately) has no public query API, so its data can't be pulled
// into /admin. No cookies, no per-visitor id: just enough to aggregate.
function deviceFromUserAgent(userAgent: string | null): "mobile" | "tablet" | "desktop" {
  if (!userAgent) return "desktop";
  if (/ipad|tablet/i.test(userAgent)) return "tablet";
  if (/mobile|iphone|android/i.test(userAgent)) return "mobile";
  return "desktop";
}

function refererHost(referer: string | null): string | null {
  if (!referer) return null;
  try {
    return new URL(referer).host;
  } catch {
    return null;
  }
}

const MAX_PATH_LENGTH = 200;

// A light brake on one address flooding the table. It lives in the memory
// of one server instance, so it slows a flood down rather than stopping a
// determined one — the firewall is the place for a hard limit.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 30;
const recent = new Map<string, { count: number; start: number }>();

function tooManyFrom(ip: string): boolean {
  const now = Date.now();
  const entry = recent.get(ip);
  if (!entry || now - entry.start > WINDOW_MS) {
    if (recent.size > 5000) recent.clear();
    recent.set(ip, { count: 1, start: now });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_PER_WINDOW;
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid-json" }, { status: 400 });
  }

  const { path } = (body ?? {}) as { path?: unknown };
  if (typeof path !== "string" || !path.startsWith("/") || path.length > MAX_PATH_LENGTH) {
    return NextResponse.json({ error: "invalid-body" }, { status: 400 });
  }
  // The admin panel and anything that isn't the live site (a preview
  // deployment, a developer's machine) are not visitors.
  const isAdminPath = /^\/(en\/)?admin(\/|$)/.test(path);
  if (isAdminPath || process.env.VERCEL_ENV !== "production") {
    return NextResponse.json({ status: "ok" });
  }
  if (tooManyFrom(request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown")) {
    return NextResponse.json({ status: "ok" });
  }

  const { country } = geolocation(request);
  const device = deviceFromUserAgent(request.headers.get("user-agent"));
  const referrer_host = refererHost(request.headers.get("referer"));

  await supabaseAdmin()
    .from("site_visits")
    .insert({ path, country: country ?? null, device, referrer_host });

  return NextResponse.json({ status: "ok" });
}
