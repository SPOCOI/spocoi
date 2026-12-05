// Listening test for spocoi's voice: the same reply read by several
// voices, so the choice is made by ear. Not part of the app.
//
//   node --env-file=.env.local scripts/voice-test.mjs
//
// Always makes the free baseline (the Mac's built-in Romanian voice).
// With ELEVENLABS_API_KEY and/or OPENAI_API_KEY set it adds those voices.
// Output: voice-tests/*.{m4a,mp3} and voice-tests/index.html.
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const OUT = path.resolve("voice-tests");
mkdirSync(OUT, { recursive: true });

const TEXT =
  "Îmi pare rău că a fost o zi atât de grea. Sună ca și cum ai dus multe singură azi, fără să apuci să te oprești. " +
  "Ce te-a apăsat cel mai tare: discuția cu el, sau faptul că n-ai avut cui să-i spui?";

const made = [];
const skipped = [];

// 1. Free baseline: macOS "Ioana". Roughly what a no-cost voice sounds like.
try {
  const aiff = path.join(OUT, "tmp.aiff");
  execFileSync("say", ["-v", "Ioana", "-o", aiff, TEXT]);
  execFileSync("afconvert", ["-f", "m4af", "-d", "aac", aiff, path.join(OUT, "1-gratuit-macos-ioana.m4a")]);
  execFileSync("rm", [aiff]);
  made.push("1-gratuit-macos-ioana.m4a");
} catch (error) {
  skipped.push(`macOS Ioana: ${error.message}`);
}

// 2. ElevenLabs: two voices, on the fast model (Flash, the one priced in
// CLAUDE.md) and the slower, more natural multilingual one.
const eleven = process.env.ELEVENLABS_API_KEY;
if (eleven) {
  const headers = { "xi-api-key": eleven, "content-type": "application/json" };
  const list = await fetch("https://api.elevenlabs.io/v1/voices", { headers });
  if (!list.ok) {
    skipped.push(`ElevenLabs: listing voices failed (${list.status})`);
  } else {
    const { voices } = await list.json();
    const pick = (gender) => voices.find((v) => v.labels?.gender === gender) ?? null;
    const chosen = [pick("female"), pick("male")].filter(Boolean);
    for (const voice of chosen) {
      for (const model of ["eleven_flash_v2_5", "eleven_multilingual_v2"]) {
        const body = { text: TEXT, model_id: model };
        // Flash accepts a language hint; multilingual v2 detects it.
        if (model === "eleven_flash_v2_5") body.language_code = "ro";
        const res = await fetch(
          `https://api.elevenlabs.io/v1/text-to-speech/${voice.voice_id}?output_format=mp3_44100_128`,
          { method: "POST", headers, body: JSON.stringify(body) },
        );
        if (!res.ok) {
          skipped.push(`ElevenLabs ${voice.name} / ${model}: ${res.status} ${(await res.text()).slice(0, 200)}`);
          continue;
        }
        const short = model === "eleven_flash_v2_5" ? "flash" : "multilingual";
        const file = `2-elevenlabs-${voice.name.split(" ")[0].toLowerCase()}-${short}.mp3`;
        writeFileSync(path.join(OUT, file), Buffer.from(await res.arrayBuffer()));
        made.push(file);
      }
    }
  }
} else {
  skipped.push("ElevenLabs: ELEVENLABS_API_KEY is not set");
}

// 3. OpenAI speech, if a key is there: a cheaper point of comparison.
const openai = process.env.OPENAI_API_KEY;
if (openai) {
  for (const voice of ["sage", "ash"]) {
    const res = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: { authorization: `Bearer ${openai}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4o-mini-tts",
        voice,
        input: TEXT,
        instructions: "Speak Romanian, calmly and warmly, like a thoughtful adult listening to a friend. Unhurried.",
        response_format: "mp3",
      }),
    });
    if (!res.ok) {
      skipped.push(`OpenAI ${voice}: ${res.status} ${(await res.text()).slice(0, 200)}`);
      continue;
    }
    const file = `3-openai-${voice}.mp3`;
    writeFileSync(path.join(OUT, file), Buffer.from(await res.arrayBuffer()));
    made.push(file);
  }
} else {
  skipped.push("OpenAI: OPENAI_API_KEY is not set");
}

// A page to listen on: every sample in the folder, including earlier runs.
const files = readdirSync(OUT).filter((f) => /\.(mp3|m4a)$/.test(f)).sort();
const label = (f) => f.replace(/\.(mp3|m4a)$/, "").replace(/^\d-/, "").replaceAll("-", " ");
writeFileSync(
  path.join(OUT, "index.html"),
  `<!doctype html><html lang="ro"><meta charset="utf-8"><title>spocoi — test de voce</title>
<style>body{font-family:Poppins,system-ui,sans-serif;max-width:640px;margin:48px auto;padding:0 20px;color:#202836;background:#fafafc}
h1{font-weight:600;font-size:22px}blockquote{margin:16px 0 32px;padding:16px 20px;background:#fff1b0;border-radius:16px;line-height:1.6}
section{margin:0 0 22px}h2{font-size:15px;font-weight:600;margin:0 0 8px;text-transform:capitalize}audio{width:100%}</style>
<h1>Aceeași replică, voci diferite</h1><blockquote>${TEXT}</blockquote>
${files.map((f) => `<section><h2>${label(f)}</h2><audio controls preload="metadata" src="${f}"></audio></section>`).join("\n")}
</html>`,
);

console.log("Made:", made.length ? made.join(", ") : "nothing");
if (skipped.length) console.log("Skipped:\n - " + skipped.join("\n - "));
