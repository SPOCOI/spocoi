import { describe, it, expect, vi } from "vitest";

// crisis-detection is server-only; the guard has nothing to protect in a test.
vi.mock("server-only", () => ({}));

import { getCrisisResources, resolveCrisisZone, resolveCrisisZoneHeader } from "./crisis";
import { buildCrisisReply } from "./crisis-detection";

describe("resolveCrisisZone", () => {
  it("keeps Romania and Moldova on their own numbers", () => {
    expect(resolveCrisisZone("RO")).toBe("RO");
    expect(resolveCrisisZone("MD")).toBe("MD");
    expect(resolveCrisisZone("ro")).toBe("RO");
  });

  it("gives the EU line only inside the EU/EEA", () => {
    expect(resolveCrisisZone("DE")).toBe("UE");
    expect(resolveCrisisZone("IT")).toBe("UE");
    expect(resolveCrisisZone("NO")).toBe("UE");
  });

  it("never hands an EU number to someone outside it", () => {
    for (const country of ["US", "GB", "UA", "CA", "CH", "TR"]) {
      expect(resolveCrisisZone(country)).toBe("INTL");
    }
  });

  it("falls back to the given region only when there is no geo signal", () => {
    expect(resolveCrisisZone(undefined)).toBe("MD");
    expect(resolveCrisisZone(null, "RO")).toBe("RO");
    expect(resolveCrisisZone("DE", "RO")).toBe("UE");
  });

  it("reads the proxy header defensively", () => {
    expect(resolveCrisisZoneHeader("INTL")).toBe("INTL");
    expect(resolveCrisisZoneHeader(null)).toBe("MD");
    expect(resolveCrisisZoneHeader("nonsense")).toBe("MD");
  });
});

describe("crisis resources", () => {
  const zones = ["RO", "MD", "UE", "INTL"] as const;
  const locales = ["ro", "en"] as const;

  it("has an emergency number in every zone and language", () => {
    for (const zone of zones) {
      for (const locale of locales) {
        expect(getCrisisResources(zone, locale).emergency).toBe("112");
      }
    }
  });

  it("lists the same numbers in both languages", () => {
    for (const zone of zones) {
      const ro = getCrisisResources(zone, "ro").lines.map((line) => line.number);
      const en = getCrisisResources(zone, "en").lines.map((line) => line.number);
      expect(en).toEqual(ro);
    }
  });

  it("explains itself wherever it has no support line to offer", () => {
    for (const zone of zones) {
      for (const locale of locales) {
        const resources = getCrisisResources(zone, locale);
        if (resources.lines.length === 0) expect(resources.note).toBeTruthy();
      }
    }
  });

  it("shows the EU line only in the EU zone", () => {
    expect(getCrisisResources("UE", "ro").lines.map((l) => l.number)).toContain("116 123");
    for (const zone of ["RO", "MD", "INTL"] as const) {
      expect(getCrisisResources(zone, "ro").lines.map((l) => l.number)).not.toContain("116 123");
    }
  });

  it("never shows internal notes to the person", () => {
    for (const zone of zones) {
      for (const locale of locales) {
        const reply = buildCrisisReply(zone, locale);
        expect(reply).not.toMatch(/de completat|to be filled|todo|înainte de lansare|before launch/i);
        expect(reply).toContain("112");
      }
    }
  });

  it("answers in the language asked for", () => {
    expect(buildCrisisReply("RO", "ro")).toContain("Te rog");
    expect(buildCrisisReply("RO", "en")).toContain("Please");
    expect(buildCrisisReply("RO", "en")).toContain("0800 801 200");
  });
});
