import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const summarize = vi.fn();
vi.mock("@/lib/ai/recap", () => ({ summarizeConversation: (...args: unknown[]) => summarize(...args) }));
vi.mock("@/lib/ai/usage-cap", () => ({ isPlatformCapExceeded: async () => false }));

import { loadOrCreateDailyRecap } from "./daily";

type Row = { id: string; topic: string; summary: string; dismissed_at: string | null };

/** Just enough of the Supabase query builder for the calls daily.ts makes. */
function fakeSupabase(state: { recap: Row | null; insertError?: { code: string }; onInsert?: () => void }) {
  const inserts: Record<string, unknown>[] = [];
  const builder = (table: string) => {
    let inserted: Row | null = null;
    const chain: Record<string, unknown> = {};
    for (const method of ["select", "eq", "gte", "lt", "order"]) chain[method] = () => chain;
    chain.limit = async () => ({ data: [{ role: "user", content: "a fost o zi grea" }] });
    chain.maybeSingle = async () => ({ data: state.recap });
    chain.insert = (values: Record<string, unknown>) => {
      inserts.push(values);
      state.onInsert?.();
      if (!state.insertError) {
        inserted = { id: "new", ...(values as Omit<Row, "id">) };
        state.recap = inserted;
      }
      return chain;
    };
    chain.single = async () =>
      table === "profiles"
        ? { data: { tier: "free" } }
        : { data: inserted, error: state.insertError ?? null };
    return chain;
  };
  return { client: { from: builder } as never, inserts };
}

describe("loadOrCreateDailyRecap", () => {
  beforeEach(() => {
    // Braces matter: a returned function would be run as the test's cleanup.
    summarize.mockReset();
  });

  it("stores and returns the summary", async () => {
    summarize.mockResolvedValue({ summary: "Ieri a fost greu.", topic: "stress" });
    const { client, inserts } = fakeSupabase({ recap: null });
    expect(await loadOrCreateDailyRecap(client, "u1", "ro")).toEqual({
      id: "new",
      topic: "stress",
      summary: "Ieri a fost greu.",
    });
    expect(inserts).toHaveLength(1);
  });

  it("pays for one attempt per day even when the summary fails", async () => {
    summarize.mockImplementation(async () => {
      throw new Error("overloaded");
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const state = { recap: null as Row | null };
    const { client, inserts } = fakeSupabase(state);

    expect(await loadOrCreateDailyRecap(client, "u1", "ro")).toBeNull();
    expect(await loadOrCreateDailyRecap(client, "u1", "ro")).toBeNull();

    expect(summarize).toHaveBeenCalledTimes(1);
    expect(inserts[0]).toMatchObject({ summary: "", topic: "altele" });
    expect(inserts[0].dismissed_at).not.toBeNull();
  });

  it("shows the row another request wrote first", async () => {
    summarize.mockResolvedValue({ summary: "A mea.", topic: "mood" });
    const state: Parameters<typeof fakeSupabase>[0] = { recap: null, insertError: { code: "23505" } };
    state.onInsert = () => {
      state.recap = { id: "other", topic: "support", summary: "A celuilalt.", dismissed_at: null };
    };
    const { client } = fakeSupabase(state);
    expect(await loadOrCreateDailyRecap(client, "u1", "ro")).toEqual({
      id: "other",
      topic: "support",
      summary: "A celuilalt.",
    });
  });
});
