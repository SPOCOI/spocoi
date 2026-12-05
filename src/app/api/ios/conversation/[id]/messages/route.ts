import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { waitUntil } from "@vercel/functions";
import { getMobileUser } from "@/lib/supabase/mobile";
import { generateAssistantReply } from "@/lib/ai/reply";
import type { ChatMessage } from "@/app/actions/conversations";
import { runMemoryExtraction } from "@/lib/ai/memory-extraction";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { containsCrisisSignal, buildCrisisReply } from "@/lib/crisis-detection";
import { MAX_MESSAGE_LENGTH, checkRateLimit, recordMessageSend } from "@/lib/rate-limit";
import { isPlatformCapExceeded } from "@/lib/ai/usage-cap";
import { resolveRegion, type Region } from "@/lib/region";
import { GEO_COUNTRY_HEADER, resolveCrisisZone } from "@/lib/crisis";
import { isLocale, defaultLocale, type Locale } from "@/i18n/config";

// Same message-history window sent to the model as the web app
// (src/app/actions/conversations.ts) — see the comment there for why this
// is deliberately smaller than what the UI shows.
const AI_CONTEXT_MESSAGE_LIMIT = 20;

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
  const { user, supabase } = auth;
  const { id: conversationId } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid-json" }, { status: 400 });
  }

  const { content, locale: rawLocale } = (body ?? {}) as { content?: unknown; locale?: unknown };
  if (typeof content !== "string" || !content.trim()) {
    return NextResponse.json({ error: "invalid-body" }, { status: 400 });
  }
  const trimmed = content.trim();
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json({ status: "error", reason: "too-long" }, { status: 413 });
  }
  const locale: Locale = typeof rawLocale === "string" && isLocale(rawLocale) ? rawLocale : defaultLocale;

  const { data: profile } = await supabase
    .from("profiles")
    .select("tier, region, personalization_enabled, adult_confirmed_at")
    .eq("id", user.id)
    .single();
  // The app asks unconfirmed accounts for their age before showing the
  // chat; this is the lock behind that door.
  if (!profile?.adult_confirmed_at) {
    return NextResponse.json({ status: "error", reason: "adult-confirmation-required" }, { status: 403 });
  }
  const tier = profile?.tier ?? "free";

  // A message can only go into a conversation of the sender's own.
  const { data: owned } = await supabase
    .from("conversations")
    .select("id")
    .eq("id", conversationId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!owned) return NextResponse.json({ status: "error", reason: "not-found" }, { status: 404 });

  const region = (profile?.region as Region | null) ?? resolveRegion(undefined);
  // Who to call depends on where the person is now, not where they signed up.
  const crisisZone = resolveCrisisZone(request.headers.get(GEO_COUNTRY_HEADER), region);

  let memoryEntries: { category: string; content: string }[] = [];
  if (profile?.personalization_enabled) {
    const { data } = await supabase
      .from("memory_entries")
      .select("category, content")
      .eq("user_id", user.id)
      .order("last_confirmed_at", { ascending: false })
      .limit(20);
    memoryEntries = data ?? [];
  }

  // Someone in crisis always gets the emergency numbers, whatever their
  // message count: that reply costs nothing and must never be withheld.
  const isCrisis = containsCrisisSignal(trimmed);
  if (!isCrisis) {
    const rateLimit = await checkRateLimit(user.id, tier);
    if (rateLimit.limited) {
      return NextResponse.json({ status: "rate-limited", reason: rateLimit.reason });
    }
    if (await isPlatformCapExceeded(tier)) {
      return NextResponse.json({ status: "rate-limited", reason: "platform" });
    }
  }

  // Messages are written with the service role: users can read and delete
  // their own, but not insert them. Ownership was checked above.
  const admin = supabaseAdmin();
  await recordMessageSend(user.id);

  const { data: userMessage, error: insertError } = await admin
    .from("messages")
    .insert({ conversation_id: conversationId, user_id: user.id, role: "user", modality: "text", content: trimmed })
    .select("id, role, modality, content, created_at")
    .single();

  if (insertError) {
    console.error("ios/conversation/[id]/messages POST (user insert) failed:", insertError);
    return NextResponse.json({ status: "error" }, { status: 500 });
  }

  let replyText: string;
  if (isCrisis) {
    replyText = buildCrisisReply(crisisZone, locale);
  } else {
    const { data: recent } = await supabase
      .from("messages")
      .select("id, role, modality, content, created_at")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(AI_CONTEXT_MESSAGE_LIMIT);
    const history = ((recent as ChatMessage[]) ?? []).reverse();

    try {
      replyText = await generateAssistantReply(history, locale, tier, memoryEntries);
    } catch (err) {
      console.error("ios/conversation/[id]/messages: generateAssistantReply failed:", err);
      replyText =
        locale === "en"
          ? "I'm having trouble connecting right now — please try again in a moment."
          : "Am o problemă de conexiune chiar acum — te rog încearcă din nou peste puțin timp.";
    }
  }

  const { data: assistantMessage, error: replyError } = await admin
    .from("messages")
    .insert({ conversation_id: conversationId, user_id: user.id, role: "assistant", modality: "text", content: replyText })
    .select("id, role, modality, content, created_at")
    .single();

  if (replyError) {
    console.error("ios/conversation/[id]/messages POST (assistant insert) failed:", replyError);
    return NextResponse.json({ status: "error" }, { status: 500 });
  }

  waitUntil(runMemoryExtraction(user.id, conversationId));

  return NextResponse.json({ status: "ok", userMessage, assistantMessage });
}
