import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/ai/usage-cap", () => ({ recordUsage: vi.fn() }));

import { endAtLastSentence } from "./reply";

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
