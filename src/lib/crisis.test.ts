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
    expect(resolveCrisisZone("ES")).toBe("UE");
    expect(resolveCrisisZone("PL")).toBe("UE");
    expect(resolveCrisisZone("NO")).toBe("UE");
  });

  it("never hands an EU number to someone outside it", () => {
    for (const country of ["US", "GB", "UA", "CA", "TR"]) {
      expect(resolveCrisisZone(country)).toBe("INTL");
    }
  });

  it("falls back to the given region only when there is no geo signal", () => {
    expect(resolveCrisisZone(undefined)).toBe("MD");
    expect(resolveCrisisZone(null, "RO")).toBe("RO");
    expect(resolveCrisisZone("ES", "RO")).toBe("UE");
    expect(resolveCrisisZone("de")).toBe("DE");
    expect(resolveCrisisZone("CH")).toBe("CH");
  });

  it("reads the proxy header defensively", () => {
    expect(resolveCrisisZoneHeader("INTL")).toBe("INTL");
    expect(resolveCrisisZoneHeader(null)).toBe("MD");
    expect(resolveCrisisZoneHeader("nonsense")).toBe("MD");
  });
});

describe("crisis resources", () => {
  const zones = ["RO", "MD", "FR", "DE", "AT", "CH", "BE", "LU", "IT", "UE", "INTL"] as const;
  const locales = ["ro", "en", "fr", "de", "it"] as const;

  it("has an emergency number in every zone and language", () => {
    for (const zone of zones) {
      for (const locale of locales) {
        expect(getCrisisResources(zone, locale).emergency).toBe(zone === "CH" ? "144" : "112");
      }
    }
  });

  it("lists the same numbers in every language", () => {
    for (const zone of zones) {
      const ro = getCrisisResources(zone, "ro").lines.map((line) => line.number);
      for (const locale of locales) {
        expect(getCrisisResources(zone, locale).lines.map((line) => line.number)).toEqual(ro);
      }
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

  it("shows 116 123 only in Germany, where it is the same line around the clock", () => {
    for (const zone of zones) {
      const numbers = getCrisisResources(zone, "ro").lines.map((l) => l.number).join(" ");
      if (zone === "DE") expect(numbers).toContain("116 123");
      else expect(numbers).not.toContain("116 123");
    }
  });

  it("gives a line outside Romania and Moldova only where one was verified", () => {
    expect(getCrisisResources("UE", "fr").lines).toEqual([]);
    expect(getCrisisResources("FR", "fr").lines[0].number).toBe("3114");
    expect(getCrisisResources("AT", "de").lines[0].number).toBe("142");
  });

  it("does not claim hours for a line whose hours are unconfirmed", () => {
    expect(getCrisisResources("IT", "it").lines[0].hours).not.toMatch(/24/);
  });

  it("never shows internal notes to the person", () => {
    for (const zone of zones) {
      for (const locale of locales) {
        const reply = buildCrisisReply(zone, locale);
        expect(reply).not.toMatch(/de completat|to be filled|todo|înainte de lansare|before launch/i);
        expect(reply).toContain(zone === "CH" ? "144" : "112");
      }
    }
  });

  it("answers in the language asked for", () => {
    expect(buildCrisisReply("RO", "ro")).toContain("Te rog");
    expect(buildCrisisReply("RO", "en")).toContain("Please");
    expect(buildCrisisReply("RO", "en")).toContain("0800 801 200");
  });
});
