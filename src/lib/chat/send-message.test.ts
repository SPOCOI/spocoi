import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@vercel/functions", () => ({ waitUntil: vi.fn() }));
vi.mock("@/lib/ai/memory-extraction", () => ({ runMemoryExtraction: vi.fn() }));
vi.mock("@/lib/ai/usage-cap", () => ({ isPlatformCapExceeded: vi.fn(async () => false) }));

const generateAssistantReply = vi.fn();
vi.mock("@/lib/ai/reply", () => ({ generateAssistantReply: (...a: unknown[]) => generateAssistantReply(...a) }));

const recordMessageSend = vi.fn(async () => 77);
const forgetMessageSend = vi.fn(async () => {});
const checkRateLimit = vi.fn(async () => ({ limited: false as const }));
vi.mock("@/lib/rate-limit", () => ({
  MAX_MESSAGE_LENGTH: 4000,
  checkRateLimit: (...a: unknown[]) => checkRateLimit(...(a as [])),
  recordMessageSend: (...a: unknown[]) => recordMessageSend(...(a as [])),
  forgetMessageSend: (...a: unknown[]) => forgetMessageSend(...(a as [])),
}));

// The service-role client: records what was inserted and deleted.
const inserted: Record<string, unknown>[] = [];
const deletedIds: string[] = [];
vi.mock("@/lib/supabase-admin", () => ({
  supabaseAdmin: () => ({
    from: () => ({
      insert: (row: Record<string, unknown>) => {
        inserted.push(row);
        const id = `m${inserted.length}`;
        return { select: () => ({ single: async () => ({ data: { id, ...row, created_at: "now" }, error: null }) }) };
      },
      delete: () => ({
        eq: async (_column: string, id: string) => {
          deletedIds.push(id);
          return { error: null };
        },
      }),
    }),
  }),
}));

import { sendChatMessage } from "./send-message";

/** The caller's own client: a confirmed adult who owns the conversation. */
function userClient(profile: Record<string, unknown> | null = { tier: "free", region: "RO", personalization_enabled: false, adult_confirmed_at: "2026-12-05" }) {
  const chain = (result: unknown) => {
    const c: Record<string, unknown> = {};
    for (const m of ["select", "eq", "order"]) c[m] = () => c;
    c.single = async () => ({ data: result, error: null });
    c.maybeSingle = async () => ({ data: result, error: null });
    c.limit = async () => ({ data: [], error: null });
    return c;
  };
  return {
    from: (table: string) => chain(table === "profiles" ? profile : { id: "c1" }),
  } as never;
}

const base = { userId: "u1", conversationId: "c1", locale: "ro" as const, geoCountry: "RO" };

beforeEach(() => {
  inserted.length = 0;
  deletedIds.length = 0;
  vi.clearAllMocks();
});

describe("sendChatMessage", () => {
  it("stores the message and the reply", async () => {
    generateAssistantReply.mockResolvedValue("Te aud.");
    const result = await sendChatMessage({ ...base, supabase: userClient(), content: "  salut  " });
    expect(result.status).toBe("ok");
    expect(inserted.map((r) => [r.role, r.content])).toEqual([
      ["user", "salut"],
      ["assistant", "Te aud."],
    ]);
    expect(forgetMessageSend).not.toHaveBeenCalled();
  });

  it("takes the message back when the AI gives no reply", async () => {
    generateAssistantReply.mockRejectedValue(new Error("overloaded"));
    const result = await sendChatMessage({ ...base, supabase: userClient(), content: "salut" });
    expect(result).toEqual({ status: "error", reason: "ai-unavailable" });
    // Only the person's message was written, and it was removed again.
    expect(inserted).toHaveLength(1);
    expect(deletedIds).toEqual(["m1"]);
    // The send no longer counts against the day's limit.
    expect(forgetMessageSend).toHaveBeenCalledWith(77);
  });

  it("answers a crisis message without the AI and past any limit", async () => {
    checkRateLimit.mockResolvedValue({ limited: true, reason: "daily" } as never);
    const result = await sendChatMessage({ ...base, supabase: userClient(), content: "vreau să mor" });
    expect(result.status).toBe("ok");
    expect(generateAssistantReply).not.toHaveBeenCalled();
    expect(checkRateLimit).not.toHaveBeenCalled();
    expect(String(inserted[1].content)).toContain("112");
  });

  it("holds an ordinary message at the daily limit", async () => {
    checkRateLimit.mockResolvedValue({ limited: true, reason: "daily" } as never);
    const result = await sendChatMessage({ ...base, supabase: userClient(), content: "salut" });
    expect(result).toEqual({ status: "rate-limited", reason: "daily" });
    expect(inserted).toHaveLength(0);
  });

  it("refuses an account that hasn't confirmed its age", async () => {
    const supabase = userClient({ tier: "free", adult_confirmed_at: null });
    const result = await sendChatMessage({ ...base, supabase, content: "salut" });
    expect(result).toEqual({ status: "error", reason: "adult-confirmation-required" });
    expect(inserted).toHaveLength(0);
  });

  it("refuses empty and over-long messages", async () => {
    expect(await sendChatMessage({ ...base, supabase: userClient(), content: "   " })).toEqual({ status: "error", reason: "empty" });
    expect(await sendChatMessage({ ...base, supabase: userClient(), content: "a".repeat(4001) })).toEqual({ status: "error", reason: "too-long" });
  });
});
