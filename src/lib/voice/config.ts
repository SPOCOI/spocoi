/** "Clara – Reassuring Care Coordinator", chosen by ear on 5 December 2026. */
const CLARA_VOICE_ID = "cuTixVvCOWFxeH3oGE9m";
/**
 * Clara unless another voice is named for local testing: on ElevenLabs'
 * free plan the API refuses library voices such as Clara, so the flow can
 * be tried there only with one of their pre-made voices.
 */
export const VOICE_ID = process.env.ELEVENLABS_VOICE_ID || CLARA_VOICE_ID;
export const VOICE_MODEL = "eleven_v4";
export const TRANSCRIPTION_MODEL = "scribe_v2";

/** 128 kbps MP3: a known bitrate lets the seconds be worked out from the size. */
export const VOICE_OUTPUT_FORMAT = "mp3_44100_128";
export const VOICE_OUTPUT_BYTES_PER_SECOND = 128_000 / 8;
export const VOICE_OUTPUT_MIME = "audio/mpeg";

/** About two minutes of phone-quality recording; anything larger is refused unheard. */
export const MAX_RECORDING_BYTES = 4 * 1024 * 1024;

/**
 * Voice minutes per calendar month (UTC), counted as seconds of spoken
 * reply. FREE has none.
 */
export const MONTHLY_VOICE_SECONDS: Record<string, number> = {
  free: 0,
  simplu: 1 * 5 * 60,
  plus: 5 * 5 * 60,
  avansat: 15 * 5 * 60,
};

/**
 * Estimates, not checked against ElevenLabs' own price page: they feed the
 * daily AI cost cap, which is a safety net, not an invoice.
 */
export const TTS_USD_PER_1000_CHARACTERS = 0.08;
export const STT_USD_PER_HOUR = 0.4;

/**
 * Voice stays off unless it is switched on by hand and a key is present.
 * Production keeps it off until EU hosting for the audio is settled.
 */
export function isVoiceEnabled(): boolean {
  return process.env.VOICE_ENABLED === "true" && Boolean(process.env.ELEVENLABS_API_KEY);
}
