import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendVoiceMessage } from "@/lib/voice/voice-message";
import { GEO_COUNTRY_HEADER } from "@/lib/crisis";
import { isLocale, defaultLocale, type Locale } from "@/i18n/config";

// Transcription, the reply and the speech each take a few seconds.
export const maxDuration = 60;

/** The website's voice message. A route, not a server action: it carries a recording. */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "invalid-body" }, { status: 400 });
  }
  const audio = form.get("audio");
  const conversationId = form.get("conversationId");
  if (!(audio instanceof File) || typeof conversationId !== "string") {
    return NextResponse.json({ error: "invalid-body" }, { status: 400 });
  }
  const rawLocale = form.get("locale");
  const locale: Locale = typeof rawLocale === "string" && isLocale(rawLocale) ? rawLocale : defaultLocale;

  const result = await sendVoiceMessage({
    supabase,
    userId: user.id,
    conversationId,
    audio,
    locale,
    geoCountry: request.headers.get(GEO_COUNTRY_HEADER),
  });
  return NextResponse.json(result);
}
