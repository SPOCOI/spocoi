import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { planFromPriceId } from "./stripe";

describe("planFromPriceId", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("reads the plan and the region from the price being paid", () => {
    vi.stubEnv("STRIPE_PRICE_PLUS_RO", "price_plus_ro");
    vi.stubEnv("STRIPE_PRICE_AVANSAT_MD", "price_avansat_md");
    expect(planFromPriceId("price_plus_ro")).toEqual({ tier: "plus", region: "RO" });
    expect(planFromPriceId("price_avansat_md")).toEqual({ tier: "avansat", region: "MD" });
  });

  it("does not guess for a price it does not sell", () => {
    vi.stubEnv("STRIPE_PRICE_PLUS_RO", "price_plus_ro");
    expect(planFromPriceId("price_retired")).toBeNull();
    expect(planFromPriceId(null)).toBeNull();
    expect(planFromPriceId("")).toBeNull();
  });
});
