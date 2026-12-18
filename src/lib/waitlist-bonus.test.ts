import { describe, expect, it } from "vitest";
import { bonusMonthsForPosition } from "./waitlist-bonus";

describe("bonusMonthsForPosition", () => {
  it("gives 3, 2, 1 months by band of 50 and nothing past 150", () => {
    expect([1, 50, 51, 100, 101, 150, 151, 0].map(bonusMonthsForPosition)).toEqual([3, 3, 2, 2, 1, 1, 0, 0]);
  });
});
