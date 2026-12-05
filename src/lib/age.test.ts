import { describe, it, expect } from "vitest";
import { ageOn, checkAgeAndConsent, isAdult, parseBirthDate } from "./age";

const now = new Date(Date.UTC(2026, 11, 5)); // 5 December 2026

describe("parseBirthDate", () => {
  it("accepts a real date", () => {
    expect(parseBirthDate("1988-03-14", now)).toEqual({ year: 1988, month: 3, day: 14 });
  });

  it("rejects impossible, malformed, future and implausibly old dates", () => {
    expect(parseBirthDate("2001-02-30", now)).toBeNull();
    expect(parseBirthDate("14.03.1988", now)).toBeNull();
    expect(parseBirthDate("2027-01-01", now)).toBeNull();
    expect(parseBirthDate("1850-01-01", now)).toBeNull();
  });
});

describe("isAdult", () => {
  it("is true on the 18th birthday", () => {
    expect(isAdult({ year: 2008, month: 12, day: 5 }, now)).toBe(true);
  });

  it("is false the day before the 18th birthday", () => {
    expect(isAdult({ year: 2008, month: 12, day: 6 }, now)).toBe(false);
    expect(ageOn({ year: 2008, month: 12, day: 6 }, now)).toBe(17);
  });
});

describe("checkAgeAndConsent", () => {
  const adult = { birthDate: "1988-03-14", birthDateConfirmed: true, specialCategoryConsent: true };

  it("passes an adult who ticked both boxes and keeps only the year", () => {
    expect(checkAgeAndConsent(adult, now)).toEqual({ status: "ok", birthYear: 1988 });
  });

  it("asks again when a box is unticked or the date is unusable", () => {
    expect(checkAgeAndConsent({ ...adult, birthDateConfirmed: false }, now).status).toBe("consent-required");
    expect(checkAgeAndConsent({ ...adult, specialCategoryConsent: "yes" }, now).status).toBe("consent-required");
    expect(checkAgeAndConsent({ ...adult, birthDate: 19880314 }, now).status).toBe("consent-required");
  });

  it("refuses anyone under 18", () => {
    expect(checkAgeAndConsent({ ...adult, birthDate: "2010-06-01" }, now).status).toBe("adults-only");
  });
});
