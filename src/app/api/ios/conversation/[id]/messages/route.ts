import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { getMobileUser } from "@/lib/supabase/mobile";
import { sendChatMessage } from "@/lib/chat/send-message";
import { GEO_COUNTRY_HEADER } from "@/lib/crisis";
import { appLocale, defaultLocale, type Locale } from "@/i18n/config";

// A reply is one model call; if it has not come back in a minute it will
// not, and the app should be told rather than left waiting.
export const maxDuration = 60;

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getMobileUser(request);
  if (!auth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id: conversationId } = await params;

  const { data, error } = await auth.supabase
    .from("messages")
    .select("id, role, modality, content, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("ios/conversation/[id]/messages GET failed:", error);
    return NextResponse.json({ error: "db-error" }, { status: 500 });
  }

  return NextResponse.json({ messages: data });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getMobileUser(request);
  if (!auth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id: conversationId } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid-json" }, { status: 400 });
  }

  const { content, locale: rawLocale, clientMessageId } = (body ?? {}) as {
    content?: unknown;
    locale?: unknown;
    clientMessageId?: unknown;
  };
  if (typeof content !== "string") {
    return NextResponse.json({ error: "invalid-body" }, { status: 400 });
  }
  const locale: Locale = typeof rawLocale === "string" ? appLocale(rawLocale) : defaultLocale;

  const result = await sendChatMessage({
    supabase: auth.supabase,
    userId: auth.user.id,
    conversationId,
    content,
    locale,
    geoCountry: request.headers.get(GEO_COUNTRY_HEADER),
    clientMessageId: typeof clientMessageId === "string" ? clientMessageId : undefined,
  });

  // Always 200: the app reads `status` and `reason` from the body. A
  // non-2xx would surface the raw response text as the error message.
  return NextResponse.json(result);
}
