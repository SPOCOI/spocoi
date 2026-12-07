import "server-only";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import type { Locale } from "@/i18n/config";
import {
  TRANSCRIPTION_MODEL,
  VOICE_ID,
  VOICE_MODEL,
  VOICE_OUTPUT_BYTES_PER_SECOND,
  VOICE_OUTPUT_FORMAT,
} from "./config";

let client: ElevenLabsClient | null = null;

function getClient(): ElevenLabsClient {
  if (!client) {
    client = new ElevenLabsClient({
      apiKey: process.env.ELEVENLABS_API_KEY,
      // Set to the EU residency address once the account has one.
      ...(process.env.ELEVENLABS_API_BASE ? { environment: process.env.ELEVENLABS_API_BASE } : {}),
    });
  }
  return client;
}

/** What the person said, and how long they spoke for. The audio is not kept. */
export async function transcribe(audio: File, locale: Locale): Promise<{ text: string; seconds: number }> {
  const result = await getClient().speechToText.convert({
    file: audio,
    modelId: TRANSCRIPTION_MODEL,
    languageCode: locale !== "ro" ? "eng" : "ron",
    tagAudioEvents: false,
  });
  // The single-channel response; multichannel isn't requested.
  const single = result as { text?: string; words?: { end?: number }[] };
  const words = single.words ?? [];
  const lastEnd = words.length ? (words[words.length - 1].end ?? 0) : 0;
  return { text: (single.text ?? "").trim(), seconds: lastEnd };
}

/** The reply, spoken. Returned to the caller and never stored. */
export async function synthesize(text: string, locale: Locale): Promise<{ audio: Buffer; seconds: number }> {
  const stream = await getClient().textToSpeech.convert(VOICE_ID, {
    text,
    modelId: VOICE_MODEL,
    outputFormat: VOICE_OUTPUT_FORMAT,
    languageCode: locale !== "ro" ? "en" : "ro",
  });
  const audio = Buffer.from(await new Response(stream).arrayBuffer());
  return { audio, seconds: audio.byteLength / VOICE_OUTPUT_BYTES_PER_SECOND };
}
