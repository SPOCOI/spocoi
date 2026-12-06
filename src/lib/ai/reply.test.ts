import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/ai/usage-cap", () => ({ recordUsage: vi.fn() }));

import { endAtLastSentence, withEmergencyNumber, withoutDashes } from "./reply";

describe("endAtLastSentence", () => {
  it("drops a sentence that was cut off", () => {
    expect(endAtLastSentence("Te aud. Pare că a fost mult. Ce te-a apăsat cel mai")).toBe(
      "Te aud. Pare că a fost mult.",
    );
  });

  it("keeps a question mark as an ending", () => {
    expect(endAtLastSentence("Înțeleg. Ce s-a întâmplat? Poate că")).toBe("Înțeleg. Ce s-a întâmplat?");
  });

  it("leaves the text alone when trimming would lose most of it", () => {
    const text = "Da. Mi se pare că ai dus foarte multe în ultima vreme și că nimeni nu a";
    expect(endAtLastSentence(text)).toBe(text);
  });

  it("leaves the text alone when there is no full sentence", () => {
    expect(endAtLastSentence("Mi se pare că ai dus")).toBe("Mi se pare că ai dus");
  });
});

describe("withoutDashes", () => {
  it("turns a dash between clauses into a comma", () => {
    expect(withoutDashes("Te aud — și contează.")).toBe("Te aud, și contează.");
    expect(withoutDashes("Despre un psiholog –cred că da.")).toBe("Despre un psiholog, cred că da.");
  });

  it("leaves hyphens alone", () => {
    expect(withoutDashes("să-ți spun, 2-5 zile")).toBe("să-ți spun, 2-5 zile");
  });
});

describe("withEmergencyNumber", () => {
  it("adds the number when the reply lacks it", () => {
    expect(withEmergencyNumber("Te aud.", "112", "ro")).toBe("Te aud.\n\nDacă ești în pericol, sună la 112.");
    expect(withEmergencyNumber("I hear you.", "112", "en")).toContain("call 112");
  });

  it("leaves a reply that already has it", () => {
    expect(withEmergencyNumber("Sună la 112 dacă se schimbă ceva.", "112", "ro")).toBe("Sună la 112 dacă se schimbă ceva.");
  });

  it("does not take a longer number for the emergency one", () => {
    expect(withEmergencyNumber("Ai 1120 de lei.", "112", "ro")).toContain("sună la 112");
  });
});
