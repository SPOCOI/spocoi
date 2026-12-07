import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { isLocale, defaultLocale, type Locale } from "@/i18n/config";
import { generateSupportReply, type SupportChatMessage } from "@/lib/ai/support-chat";
import { isPlatformCapExceeded } from "@/lib/ai/usage-cap";
import { getClientIp, getOrCreateDeviceId, isRateLimited, recordRateLimitEvent } from "@/lib/abuse-rate-limit";

// Public, unauthenticated endpoint — the request shape is bounded tightly,
// each connection and browser gets a fixed number of replies an hour, and
// the shared platform cost cap sits behind both.
const MAX_MESSAGES = 12;
const MAX_MESSAGE_LENGTH = 1000;

function isValidHistory(value: unknown): value is SupportChatMessage[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_MESSAGES) return false;
  return value.every(
    (m) =>
      m &&
      typeof m === "object" &&
      (m.role === "user" || m.role === "assistant") &&
      typeof m.content === "string" &&
      m.content.length > 0 &&
      m.content.length <= MAX_MESSAGE_LENGTH,
  );
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid-json" }, { status: 400 });
  }

  const { messages, locale: rawLocale } = (body ?? {}) as {
    messages?: unknown;
    locale?: unknown;
  };

  if (!isValidHistory(messages)) {
    return NextResponse.json({ error: "invalid-messages" }, { status: 400 });
  }

  const locale: Locale =
    typeof rawLocale === "string" && isLocale(rawLocale) ? rawLocale : defaultLocale;

  const ip = await getClientIp();
  const deviceId = await getOrCreateDeviceId();
  if (await isRateLimited("support_chat", ip, deviceId)) {
    return NextResponse.json({ error: "rate-limited" }, { status: 429 });
  }

  if (await isPlatformCapExceeded("support")) {
    return NextResponse.json({ error: "cap-exceeded" }, { status: 503 });
  }

  // Counted before the model is called: counted afterwards, a burst of
  // requests sent together would all pass the check above.
  await recordRateLimitEvent("support_chat", ip, deviceId);

  try {
    const reply = await generateSupportReply(messages, locale);
    return NextResponse.json({ reply });
  } catch (error) {
    console.error("support-chat: generation failed:", error);
    return NextResponse.json({ error: "generation-failed" }, { status: 500 });
  }
}
