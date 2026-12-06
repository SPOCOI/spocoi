import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase-admin", () => ({ supabaseAdmin: vi.fn() }));

import { decideAppleWrite } from "./app-store";

const NOW = Date.UTC(2026, 11, 6);
const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString();

const appleRow = (expiresAt: number, originalId = "1000") => ({
  source: "apple",
  status: "active",
  expires_at: iso(expiresAt),
  apple_original_transaction_id: originalId,
});

describe("decideAppleWrite", () => {
  it("applies a first purchase", () => {
    expect(decideAppleWrite({ originalTransactionId: "1000", expiresDate: NOW + 30 * DAY }, null, NOW)).toBe("apply");
  });

  it("applies a renewal that extends the stored period", () => {
    const tx = { originalTransactionId: "1000", expiresDate: NOW + 30 * DAY };
    expect(decideAppleWrite(tx, appleRow(NOW + DAY), NOW)).toBe("apply");
  });

  it("ignores an older period replayed after the renewal was recorded", () => {
    const tx = { originalTransactionId: "1000", expiresDate: NOW - DAY };
    expect(decideAppleWrite(tx, appleRow(NOW + 29 * DAY), NOW)).toBe("stale");
  });

  it("applies the expiry of the current period", () => {
    const tx = { originalTransactionId: "1000", expiresDate: NOW - DAY };
    expect(decideAppleWrite(tx, appleRow(NOW - DAY), NOW)).toBe("apply");
  });

  it("applies a refund of the current period", () => {
    const tx = { originalTransactionId: "1000", expiresDate: NOW + 10 * DAY, revocationDate: NOW - 1 };
    expect(decideAppleWrite(tx, appleRow(NOW + 10 * DAY), NOW)).toBe("apply");
  });

  it("does not let an ended Apple subscription take away a plan from elsewhere", () => {
    const ended = { originalTransactionId: "1000", expiresDate: NOW - 40 * DAY };
    const admin = { source: "admin", status: "active", expires_at: null, apple_original_transaction_id: "1000" };
    const stripe = { source: "stripe", status: "active", expires_at: null, apple_original_transaction_id: null };
    expect(decideAppleWrite(ended, admin, NOW)).toBe("stale");
    expect(decideAppleWrite(ended, stripe, NOW)).toBe("stale");
    expect(decideAppleWrite(ended, appleRow(NOW + 5 * DAY, "2000"), NOW)).toBe("stale");
    expect(decideAppleWrite(ended, null, NOW)).toBe("stale");
  });

  it("reports a live purchase next to a live Stripe subscription", () => {
    const tx = { originalTransactionId: "1000", expiresDate: NOW + 30 * DAY };
    const stripe = { source: "stripe", status: "active", expires_at: null, apple_original_transaction_id: null };
    expect(decideAppleWrite(tx, stripe, NOW)).toBe("conflict");
    expect(decideAppleWrite(tx, { ...stripe, status: "canceled" }, NOW)).toBe("apply");
  });
});
