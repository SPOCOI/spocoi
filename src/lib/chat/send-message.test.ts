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
let failInserts = false;
vi.mock("@/lib/supabase-admin", () => ({
  supabaseAdmin: () => ({
    from: () => ({
      insert: (row: Record<string, unknown>) => {
        if (failInserts) return { select: () => ({ single: async () => ({ data: null, error: { code: "XX000" } }) }) };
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
  failInserts = false;
  vi.clearAllMocks();
  checkRateLimit.mockResolvedValue({ limited: false });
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

  it("sends a flagged message to the AI and says it was flagged", async () => {
    generateAssistantReply.mockResolvedValue("Te aud. Dacă ești în pericol, sună la 112.");
    const result = await sendChatMessage({ ...base, supabase: userClient(), content: "vreau să mor" });
    expect(result.status).toBe("ok");
    expect(generateAssistantReply.mock.calls[0][5]).toBe(true);
    expect(String(inserted[1].content)).toContain("112");
  });

  it("answers a flagged message past the limit with the fixed emergency text, without calling the AI", async () => {
    checkRateLimit.mockResolvedValue({ limited: true, reason: "daily" } as never);
    const result = await sendChatMessage({ ...base, supabase: userClient(), content: "vreau să mor" });
    expect(result.status).toBe("ok");
    expect(generateAssistantReply).not.toHaveBeenCalled();
    expect(String(inserted[1].content)).toContain("112");
  });

  it("still shows the emergency text when a flagged message can't be saved", async () => {
    failInserts = true;
    const result = await sendChatMessage({ ...base, supabase: userClient(), content: "vreau să mor" });
    expect(result.status).toBe("ok");
    if (result.status === "ok") expect(result.assistantMessage.content).toContain("112");
    expect(generateAssistantReply).not.toHaveBeenCalled();
  });

  it("reports a plain error when an ordinary message can't be saved", async () => {
    failInserts = true;
    const result = await sendChatMessage({ ...base, supabase: userClient(), content: "salut" });
    expect(result).toEqual({ status: "error", reason: "db-error" });
  });

  it("does not flag an ordinary message", async () => {
    generateAssistantReply.mockResolvedValue("Te aud.");
    await sendChatMessage({ ...base, supabase: userClient(), content: "sunt obosit" });
    expect(generateAssistantReply.mock.calls[0][5]).toBe(false);
  });

  it("falls back to the fixed emergency text when the AI can't answer a flagged message", async () => {
    generateAssistantReply.mockRejectedValue(new Error("timeout"));
    const result = await sendChatMessage({ ...base, supabase: userClient(), content: "vreau să mor" });
    expect(result.status).toBe("ok");
    expect(String(inserted[1].content)).toContain("112");
    expect(deletedIds).toEqual([]);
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

  describe("a retried message", () => {
    const clientMessageId = "3f2b8c1e-5a47-4d09-9b6e-0c1d2e3f4a5b";
    const stored = { id: "m9", role: "user", modality: "text", content: "salut", created_at: "t1" };
    const storedReply = { id: "m10", role: "assistant", modality: "text", content: "Te aud.", created_at: "t2" };

    /** Like `userClient`, but the messages table answers lookups by client id. */
    function clientWithStored(found: { message: unknown; reply: unknown }) {
      const chain = (table: string) => {
        let wantsReply = false;
        const c: Record<string, unknown> = {};
        c.select = () => c;
        c.order = () => c;
        c.gte = () => c;
        c.eq = (column: string, value: unknown) => {
          if (column === "role" && value === "assistant") wantsReply = true;
          return c;
        };
        c.limit = () => (wantsReply ? c : Promise.resolve({ data: [], error: null }));
        c.single = async () => ({
          data: { tier: "free", region: "RO", personalization_enabled: false, adult_confirmed_at: "2026-12-05" },
          error: null,
        });
        c.maybeSingle = async () => {
          if (table !== "messages") return { data: { id: "c1" }, error: null };
          return { data: wantsReply ? found.reply : found.message, error: null };
        };
        return c;
      };
      return { from: (table: string) => chain(table) } as never;
    }

    it("is answered from what is stored, without a second save, reply or count", async () => {
      const supabase = clientWithStored({ message: stored, reply: storedReply });
      const result = await sendChatMessage({ ...base, supabase, content: "salut", clientMessageId });
      expect(result).toEqual({ status: "ok", userMessage: stored, assistantMessage: storedReply });
      expect(inserted).toHaveLength(0);
      expect(generateAssistantReply).not.toHaveBeenCalled();
      expect(recordMessageSend).not.toHaveBeenCalled();
    });

    it("is sent normally, with its id saved, when nothing is stored under it", async () => {
      generateAssistantReply.mockResolvedValue("Te aud.");
      const supabase = clientWithStored({ message: null, reply: null });
      const result = await sendChatMessage({ ...base, supabase, content: "salut", clientMessageId });
      expect(result.status).toBe("ok");
      expect(inserted[0].client_id).toBe(clientMessageId);
      expect(inserted[1].client_id).toBeUndefined();
    });

    it("ignores an id that isn't a real one", async () => {
      generateAssistantReply.mockResolvedValue("Te aud.");
      const supabase = clientWithStored({ message: stored, reply: storedReply });
      const result = await sendChatMessage({ ...base, supabase, content: "salut", clientMessageId: "abc" });
      expect(result.status).toBe("ok");
      expect(inserted[0].client_id).toBeNull();
    });

    it("says it's in progress while the first attempt has no reply yet", async () => {
      vi.useFakeTimers();
      const supabase = clientWithStored({ message: stored, reply: null });
      const pending = sendChatMessage({ ...base, supabase, content: "salut", clientMessageId });
      await vi.runAllTimersAsync();
      expect(await pending).toEqual({ status: "error", reason: "in-progress" });
      expect(inserted).toHaveLength(0);
      vi.useRealTimers();
    });
  });
});

describe("isAbandoned", () => {
  const now = Date.parse("2026-12-06T12:00:00Z");

  it("leaves a message alone while a reply could still be on its way", async () => {
    const { isAbandoned } = await import("./send-message");
    expect(isAbandoned("2026-12-06T11:59:30Z", now)).toBe(false);
    expect(isAbandoned("2026-12-06T11:58:45Z", now)).toBe(false);
  });

  it("gives up on a message that has waited longer than any reply takes", async () => {
    const { isAbandoned } = await import("./send-message");
    expect(isAbandoned("2026-12-06T11:58:00Z", now)).toBe(true);
  });

  it("does not take back a message whose time can't be read", async () => {
    const { isAbandoned } = await import("./send-message");
    expect(isAbandoned("now", now)).toBe(false);
  });
});
