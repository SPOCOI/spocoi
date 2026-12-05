import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { getMobileUser } from "@/lib/supabase/mobile";
import { sendVoiceMessage } from "@/lib/voice/voice-message";
import { GEO_COUNTRY_HEADER } from "@/lib/crisis";
import { isLocale, defaultLocale, type Locale } from "@/i18n/config";

// Transcription, the reply and the speech each take a few seconds.
export const maxDuration = 60;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getMobileUser(request);
  if (!auth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id: conversationId } = await params;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "invalid-body" }, { status: 400 });
  }
  const audio = form.get("audio");
  if (!(audio instanceof File)) return NextResponse.json({ error: "invalid-body" }, { status: 400 });
  const rawLocale = form.get("locale");
  const locale: Locale = typeof rawLocale === "string" && isLocale(rawLocale) ? rawLocale : defaultLocale;

  const result = await sendVoiceMessage({
    supabase: auth.supabase,
    userId: auth.user.id,
    conversationId,
    audio,
    locale,
    geoCountry: request.headers.get(GEO_COUNTRY_HEADER),
  });

  // Always 200, like the text route: the app reads `status` from the body.
  return NextResponse.json(result);
}
