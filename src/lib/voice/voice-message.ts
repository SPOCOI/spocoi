import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChatMessage } from "@/app/actions/conversations";
import { sendChatMessage, type SendChatMessageResult } from "@/lib/chat/send-message";
import { isPlatformCapExceeded, recordFlatCost } from "@/lib/ai/usage-cap";
import type { Locale } from "@/i18n/config";
import {
  MAX_RECORDING_BYTES,
  STT_USD_PER_HOUR,
  TRANSCRIPTION_MODEL,
  TTS_USD_PER_1000_CHARACTERS,
  VOICE_MODEL,
  VOICE_OUTPUT_MIME,
  isVoiceEnabled,
} from "./config";
import { synthesize, transcribe } from "./elevenlabs";
import { recordVoiceUse, remainingVoiceSeconds } from "./usage";

export type SendVoiceMessageResult =
  | {
      status: "ok";
      userMessage: ChatMessage;
      assistantMessage: ChatMessage;
      /** Base64 MP3 of the reply; null when it could only be given as text. */
      audio: string | null;
      audioMime: string;
      remainingSeconds: number;
    }
  | {
      status: "voice-error";
      reason: "disabled" | "not-in-plan" | "no-minutes" | "empty" | "too-large" | "nothing-heard" | "unavailable";
    }
  | Exclude<SendChatMessageResult, { status: "ok" }>;

/**
 * A voice message: speech in, the same text conversation in the middle,
 * speech out. The transcript goes through `sendChatMessage`, so crisis
 * handling, limits and memory are exactly those of a typed message. Only
 * the text is kept; neither recording is stored.
 */
export async function sendVoiceMessage(input: {
  supabase: SupabaseClient;
  userId: string;
  conversationId: string;
  audio: File;
  locale: Locale;
  geoCountry: string | null;
}): Promise<SendVoiceMessageResult> {
  const { supabase, userId, audio, locale } = input;

  if (!isVoiceEnabled()) return { status: "voice-error", reason: "disabled" };
  if (audio.size === 0) return { status: "voice-error", reason: "empty" };
  if (audio.size > MAX_RECORDING_BYTES) return { status: "voice-error", reason: "too-large" };

  const { data: profile } = await supabase.from("profiles").select("tier").eq("id", userId).single();
  const tier: string = profile?.tier ?? "free";

  const remaining = await remainingVoiceSeconds(userId, tier);
  if (remaining <= 0) {
    return { status: "voice-error", reason: tier === "free" ? "not-in-plan" : "no-minutes" };
  }
  // Checked before anything is spent on transcription.
  if (await isPlatformCapExceeded(tier)) return { status: "rate-limited", reason: "platform" };

  let heard: { text: string; seconds: number };
  try {
    heard = await transcribe(audio, locale);
  } catch (err) {
    console.error("sendVoiceMessage: transcription failed:", err);
    return { status: "voice-error", reason: "unavailable" };
  }
  await recordFlatCost("voice_stt", tier, TRANSCRIPTION_MODEL, (heard.seconds / 3600) * STT_USD_PER_HOUR);
  if (!heard.text) return { status: "voice-error", reason: "nothing-heard" };

  const sent = await sendChatMessage({
    supabase,
    userId,
    conversationId: input.conversationId,
    content: heard.text,
    locale,
    geoCountry: input.geoCountry,
    modality: "voice",
  });
  if (sent.status !== "ok") return sent;

  // The reply is already saved as text. If it can't be spoken, the person
  // still gets it, just written.
  const replyText = sent.assistantMessage.content;
  let audioBase64: string | null = null;
  let spokenSeconds = 0;
  try {
    const spoken = await synthesize(replyText, locale);
    audioBase64 = spoken.audio.toString("base64");
    spokenSeconds = spoken.seconds;
    await recordVoiceUse(userId, spoken.seconds, replyText.length);
    await recordFlatCost("voice_tts", tier, VOICE_MODEL, (replyText.length / 1000) * TTS_USD_PER_1000_CHARACTERS);
  } catch (err) {
    console.error("sendVoiceMessage: synthesis failed:", err);
  }

  return {
    status: "ok",
    userMessage: sent.userMessage,
    assistantMessage: sent.assistantMessage,
    audio: audioBase64,
    audioMime: VOICE_OUTPUT_MIME,
    remainingSeconds: Math.max(0, remaining - spokenSeconds),
  };
}
