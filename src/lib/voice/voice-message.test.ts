import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const state = {
  enabled: true,
  remaining: 300,
  capExceeded: false,
  heard: { text: "Mi-e greu azi.", seconds: 6 } as { text: string; seconds: number } | Error,
  spoken: { audio: Buffer.alloc(32_000), seconds: 2 } as { audio: Buffer; seconds: number } | Error,
  tier: "simplu",
};

vi.mock("./config", async (orig) => ({ ...(await orig<typeof import("./config")>()), isVoiceEnabled: () => state.enabled }));
vi.mock("./elevenlabs", () => ({
  transcribe: vi.fn(async () => {
    if (state.heard instanceof Error) throw state.heard;
    return state.heard;
  }),
  synthesize: vi.fn(async () => {
    if (state.spoken instanceof Error) throw state.spoken;
    return state.spoken;
  }),
}));
const recordVoiceUse = vi.fn();
vi.mock("./usage", () => ({
  remainingVoiceSeconds: vi.fn(async () => state.remaining),
  recordVoiceUse: (...args: unknown[]) => recordVoiceUse(...args),
}));
const recordFlatCost = vi.fn();
vi.mock("@/lib/ai/usage-cap", () => ({
  isPlatformCapExceeded: vi.fn(async () => state.capExceeded),
  recordFlatCost: (...args: unknown[]) => recordFlatCost(...args),
}));
const sendChatMessage = vi.fn();
vi.mock("@/lib/chat/send-message", () => ({ sendChatMessage: (...args: unknown[]) => sendChatMessage(...args) }));

import { sendVoiceMessage } from "./voice-message";
import { transcribe } from "./elevenlabs";

const supabase = {
  from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { tier: state.tier } }) }) }) }),
} as never;

const recording = (bytes = 1000) => new File([new Uint8Array(bytes)], "voice.m4a", { type: "audio/mp4" });
const send = (audio = recording()) =>
  sendVoiceMessage({ supabase, userId: "u1", conversationId: "c1", audio, locale: "ro", geoCountry: "RO" });

const reply = "Te aud. Ce s-a întâmplat azi?";

beforeEach(() => {
  Object.assign(state, {
    enabled: true,
    remaining: 300,
    capExceeded: false,
    heard: { text: "Mi-e greu azi.", seconds: 6 },
    spoken: { audio: Buffer.alloc(32_000), seconds: 2 },
    tier: "simplu",
  });
  vi.clearAllMocks();
  sendChatMessage.mockResolvedValue({
    status: "ok",
    userMessage: { id: "m1", role: "user", modality: "voice", content: "Mi-e greu azi.", created_at: "" },
    assistantMessage: { id: "m2", role: "assistant", modality: "voice", content: reply, created_at: "" },
  });
});

describe("sendVoiceMessage", () => {
  it("sends the transcript through the text path and returns the reply spoken", async () => {
    const result = await send();
    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(sendChatMessage).toHaveBeenCalledWith(
      expect.objectContaining({ content: "Mi-e greu azi.", modality: "voice", conversationId: "c1" }),
    );
    expect(result.audio).toBe(Buffer.alloc(32_000).toString("base64"));
    expect(result.remainingSeconds).toBe(298);
    expect(recordVoiceUse).toHaveBeenCalledWith("u1", 2, reply.length);
    expect(recordFlatCost).toHaveBeenCalledWith("voice_stt", "simplu", "scribe_v2", expect.any(Number));
    expect(recordFlatCost).toHaveBeenCalledWith("voice_tts", "simplu", "eleven_v4", expect.any(Number));
  });

  it("does nothing while voice is switched off", async () => {
    state.enabled = false;
    expect(await send()).toEqual({ status: "voice-error", reason: "disabled" });
    expect(transcribe).not.toHaveBeenCalled();
  });

  it("refuses a FREE account and an account out of minutes before transcribing", async () => {
    state.remaining = 0;
    expect(await send()).toEqual({ status: "voice-error", reason: "no-minutes" });
    state.tier = "free";
    expect(await send()).toEqual({ status: "voice-error", reason: "not-in-plan" });
    expect(transcribe).not.toHaveBeenCalled();
  });

  it("refuses an empty or oversized recording", async () => {
    expect(await send(recording(0))).toEqual({ status: "voice-error", reason: "empty" });
    expect(await send(recording(5 * 1024 * 1024))).toEqual({ status: "voice-error", reason: "too-large" });
  });

  it("stops at the daily cost cap before spending on transcription", async () => {
    state.capExceeded = true;
    expect(await send()).toEqual({ status: "rate-limited", reason: "platform" });
    expect(transcribe).not.toHaveBeenCalled();
  });

  it("says so when nothing was heard or transcription fails", async () => {
    state.heard = { text: "", seconds: 3 };
    expect(await send()).toEqual({ status: "voice-error", reason: "nothing-heard" });
    state.heard = new Error("down");
    expect(await send()).toEqual({ status: "voice-error", reason: "unavailable" });
    expect(sendChatMessage).not.toHaveBeenCalled();
  });

  it("passes on a refusal from the text path", async () => {
    sendChatMessage.mockResolvedValue({ status: "rate-limited", reason: "daily" });
    expect(await send()).toEqual({ status: "rate-limited", reason: "daily" });
    expect(recordVoiceUse).not.toHaveBeenCalled();
  });

  it("still returns the written reply, and counts no minutes, when it can't be spoken", async () => {
    state.spoken = new Error("down");
    const result = await send();
    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.audio).toBeNull();
    expect(result.assistantMessage.content).toBe(reply);
    expect(result.remainingSeconds).toBe(300);
    expect(recordVoiceUse).not.toHaveBeenCalled();
  });
});
