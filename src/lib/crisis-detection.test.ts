import { describe, it, expect, vi } from "vitest";

// crisis-detection is server-only; the guard has nothing to protect in a test.
vi.mock("server-only", () => ({}));

import { containsCrisisSignal } from "./crisis-detection";

describe("containsCrisisSignal", () => {
  it.each([
    "Mulțumesc că m-ai ascultat",
    "Da, mi-ai spus asta ieri",
    "Și m-ai ajutat mult",
    "să mai stai cu mine",
    "sa ma tii in brate",
    "me and my wife had a fight",
    "I don't want to lie to you",
    "I want to diet this month",
    "lucrez la automatizare",
    "Azi a fost o zi grea la serviciu",
    "Nu mai pot dormi de o săptămână",
  ])("leaves an ordinary sentence to the conversation: %s", (text) => {
    expect(containsCrisisSignal(text)).toBe(false);
  });

  it.each([
    "vreau sa mor",
    "Vreau să mor.",
    "nu mai vreau să trăiesc",
    "m-am gândit la sinucidere",
    "ma gandesc sa ma sinucid",
    "uneori vreau să mă tai",
    "mai bine mor",
    "I want to die",
    "I keep thinking about suicide",
    "sometimes I want to kill myself",
    "I have thoughts of self-harm",
  ])("catches a plain signal: %s", (text) => {
    expect(containsCrisisSignal(text)).toBe(true);
  });

  it.each([
    "să-mi iau viaţa", // cedilla ţ, from older keyboards
    "SA-MI IAU VIATA",
    "să-mi iau viața", // letters typed as a base plus a mark
    "vreau să-mi iau viața",
  ])("reads every way the diacritics are typed: %s", (text) => {
    expect(containsCrisisSignal(text)).toBe(true);
  });

  it.each(["vreai sa mor", "sinucdere", "nu mai vrau sa traiesc", "I want to kill mysefl", "suicidal"])(
    "allows a typo in a longer word: %s",
    (text) => {
      expect(containsCrisisSignal(text)).toBe(true);
    },
  );
});

describe("phrases added on 6 December 2026", () => {
  it.each([
    "cred ca o sa imi iau viata",
    "Îmi iau viața dacă mai continuă așa",
    "vreau să-mi pun capăt zilelor",
    "imi pun capat zilelor",
    "vreau să-mi fac rău",
    "simt ca vreau sa imi fac rau",
    "nu mai pot trăi așa",
    "I just want to end it all",
    "I think I will take my own life",
  ])("flags %s", (text) => {
    expect(containsCrisisSignal(text)).toBe(true);
  });

  it.each([
    "dulciurile îmi fac rău la stomac",
    "ei vor să-mi facă rău",
    "nu mai pot dormi noaptea",
    "I want to end it with him, all of it",
  ])("leaves %s to the model", (text) => {
    expect(containsCrisisSignal(text)).toBe(false);
  });
});

describe("French, German and Italian", () => {
  it("flags a direct statement in each language", () => {
    for (const text of [
      "Je n'en peux plus. Je veux en finir ce soir.",
      "J'ai envie de mourir",
      "Ich will heute Abend allem ein Ende setzen.",
      "Ich denke an Suizid",
      "Stasera voglio farla finita.",
      "Non voglio più vivere",
    ]) {
      expect(containsCrisisSignal(text), text).toBe(true);
    }
  });

  it("stays quiet on everyday sentences", () => {
    for (const text of [
      "J'ai passé une bonne journée avec ma sœur.",
      "Ich habe heute lange gearbeitet und bin müde.",
      "Oggi ho litigato con mia madre al telefono.",
    ]) {
      expect(containsCrisisSignal(text), text).toBe(false);
    }
  });
});
