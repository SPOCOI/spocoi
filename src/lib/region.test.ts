import { describe, it, expect } from "vitest";
import { GEO_COUNTRY_HEADER, REGION_HEADER, resolvePricingRegion, resolveRegion } from "./region";

describe("resolveRegion", () => {
  it("maps RO to RO", () => {
    expect(resolveRegion("RO")).toBe("RO");
  });

  it("maps MD to MD", () => {
    expect(resolveRegion("MD")).toBe("MD");
  });

  it("falls back to MD when no country signal is present (local dev)", () => {
    expect(resolveRegion(undefined)).toBe("MD");
  });

  it("buys at the rest-of-EU price for any other country", () => {
    expect(resolveRegion("DE")).toBe("UE");
    expect(resolveRegion("US")).toBe("UE");
    expect(resolveRegion("FR")).toBe("UE");
  });
});

describe("resolvePricingRegion", () => {
  const headersOf = (values: Record<string, string>) => new Headers(values);

  it("follows the country the edge saw", () => {
    expect(resolvePricingRegion(headersOf({ [GEO_COUNTRY_HEADER]: "MD" }), true)).toBe("MD");
    expect(resolvePricingRegion(headersOf({ [GEO_COUNTRY_HEADER]: "ro" }), true)).toBe("RO");
    expect(resolvePricingRegion(headersOf({ [GEO_COUNTRY_HEADER]: "DE" }), true)).toBe("UE");
  });

  it("ignores a region the browser wrote for itself", () => {
    const spoofed = headersOf({ [REGION_HEADER]: "MD", [GEO_COUNTRY_HEADER]: "DE" });
    expect(resolvePricingRegion(spoofed, true)).toBe("UE");
    expect(resolvePricingRegion(headersOf({ [REGION_HEADER]: "MD" }), true)).toBe("UE");
  });

  it("charges the standard price on the live site when the country is unknown", () => {
    expect(resolvePricingRegion(headersOf({}), true)).toBe("UE");
  });

  it("falls back to the home market only in local development", () => {
    expect(resolvePricingRegion(headersOf({}), false)).toBe("MD");
  });
});
