import { describe, expect, it } from "vitest";
import { localePrefixOf, safeNext } from "./safe-next";

const SITE = "https://www.spocoi.com";

describe("safeNext", () => {
  it("keeps the paths the site itself puts in its emails", () => {
    for (const path of ["/home", "/en/home", "/reset-password", "/en/reset-password", "/chat"]) {
      expect(safeNext(path)).toBe(path);
    }
  });

  it("falls back to the home page when nothing usable is given", () => {
    expect(safeNext(null)).toBe("/home");
    expect(safeNext("")).toBe("/home");
    expect(safeNext("home")).toBe("/home");
  });

  it("never lets a link leave the site", () => {
    const attempts = [
      "//evil.example",
      "/\\evil.example",
      "/\t/evil.example/reset-password",
      "/\n/evil.example",
      "/\r/evil.example",
      "/ /evil.example",
      "https://evil.example",
      "/home//evil.example",
      "/home?next=//evil.example",
      "/home#@evil.example",
      "/@evil.example",
      "/%2F%2Fevil.example",
      "/home/../..//evil.example",
    ];
    for (const attempt of attempts) {
      const result = safeNext(attempt);
      expect(new URL(result, SITE).origin, JSON.stringify(attempt)).toBe(SITE);
      expect(result, JSON.stringify(attempt)).toBe("/home");
    }
  });

  it("refuses an absurdly long path", () => {
    expect(safeNext("/" + "a".repeat(300))).toBe("/home");
  });
});

describe("localePrefixOf", () => {
  it("tells English paths from the default language", () => {
    expect(localePrefixOf("/en/home")).toBe("/en");
    expect(localePrefixOf("/en")).toBe("/en");
    expect(localePrefixOf("/home")).toBe("");
    expect(localePrefixOf("/energy")).toBe("");
  });
});
