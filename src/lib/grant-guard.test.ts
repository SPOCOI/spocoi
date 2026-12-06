import { describe, expect, it } from "vitest";
import { blocksGrant } from "./grant-guard";

describe("blocksGrant", () => {
  it("allows a grant when there is no row, an old grant, or an ended subscription", () => {
    expect(blocksGrant(null)).toBe(false);
    expect(blocksGrant({ source: "admin", status: "active" })).toBe(false);
    expect(blocksGrant({ source: "stripe", status: "canceled" })).toBe(false);
    expect(blocksGrant({ source: "apple", status: "canceled" })).toBe(false);
  });

  it("refuses a grant over a subscription that is still being charged", () => {
    expect(blocksGrant({ source: "stripe", status: "active" })).toBe(true);
    expect(blocksGrant({ source: "stripe", status: "trialing" })).toBe(true);
    expect(blocksGrant({ source: "stripe", status: "past_due" })).toBe(true);
    expect(blocksGrant({ source: "apple", status: "active" })).toBe(true);
    expect(blocksGrant({ source: "apple", status: "past_due" })).toBe(true);
  });
});
