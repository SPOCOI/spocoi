// Shows the Android emulator's screen in a browser page and passes clicks
// and typing on to it, through adb. A development aid only: it listens on
// this computer alone and is slower than the emulator's own window.
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { homedir } from "node:os";

const ADB = process.env.ADB ?? `${homedir()}/Library/Android/sdk/platform-tools/adb`;
const PORT = Number(process.env.PORT ?? 3210);

const adb = (args, options = {}) =>
  new Promise((resolve, reject) =>
    execFile(ADB, args, { maxBuffer: 32 * 1024 * 1024, ...options }, (error, stdout) =>
      error ? reject(error) : resolve(stdout),
    ),
  );

// One input command at a time, so letters arrive in the order typed.
let queue = Promise.resolve();
const enqueue = (args) => (queue = queue.then(() => adb(args)).catch(() => {}));

const quote = (text) => `'${text.replaceAll("'", `'\\''`)}'`;

const PAGE = `<!doctype html>
<html lang="ro"><head><meta charset="utf-8"><title>spocoi Android</title>
<style>
  html,body{margin:0;height:100%;background:#10151f;color:#fafafc;font:14px system-ui}
  body{display:flex;flex-direction:column;align-items:center;gap:8px;padding:10px;box-sizing:border-box}
  img{height:calc(100% - 44px);border-radius:22px;outline:1px solid #ffffff22;cursor:pointer;user-select:none}
  div{display:flex;gap:8px;align-items:center}
  button{background:#1a2130;color:inherit;border:1px solid #ffffff22;border-radius:14px;padding:6px 14px;font:inherit}
  span{opacity:.6}
</style></head><body>
<img id="screen" alt="Ecranul emulatorului Android" draggable="false" tabindex="0">
<div><button data-key="4">Înapoi</button><button data-key="3">Acasă</button><span>Click pe ecran, apoi scrie de la tastatură.</span></div>
<script>
  const screen = document.getElementById("screen");
  const post = (path, body) => fetch(path, { method: "POST", body: JSON.stringify(body) });
  async function refresh() {
    try {
      const blob = await (await fetch("/frame?" + Date.now())).blob();
      const url = URL.createObjectURL(blob);
      const old = screen.src;
      screen.src = url;
      if (old) URL.revokeObjectURL(old);
    } catch {}
    setTimeout(refresh, 350);
  }
  refresh();
  let down = null;
  screen.addEventListener("pointerdown", (e) => { down = point(e); screen.focus(); });
  screen.addEventListener("pointerup", (e) => {
    if (!down) return;
    const up = point(e);
    const moved = Math.hypot(up.x - down.x, up.y - down.y) > 30;
    post(moved ? "/swipe" : "/tap", moved ? { from: down, to: up } : up);
    down = null;
  });
  function point(e) {
    const box = screen.getBoundingClientRect();
    return {
      x: Math.round(((e.clientX - box.left) / box.width) * screen.naturalWidth),
      y: Math.round(((e.clientY - box.top) / box.height) * screen.naturalHeight),
    };
  }
  const KEYS = { Enter: 66, Backspace: 67, Tab: 61, Escape: 4, ArrowLeft: 21, ArrowRight: 22, ArrowUp: 19, ArrowDown: 20 };
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey) return;
    if (KEYS[e.key]) { post("/key", { code: KEYS[e.key] }); e.preventDefault(); }
    else if (e.key.length === 1) { post("/text", { text: e.key }); e.preventDefault(); }
  });
  document.addEventListener("paste", (e) => post("/text", { text: e.clipboardData.getData("text") }));
  for (const b of document.querySelectorAll("button")) b.onclick = () => post("/key", { code: Number(b.dataset.key) });
</script></body></html>`;

const int = (value) => (Number.isFinite(Number(value)) ? String(Math.round(Number(value))) : "0");

createServer(async (request, response) => {
  const path = request.url.split("?")[0];
  if (request.method === "GET" && path === "/") {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(PAGE);
    return;
  }
  if (request.method === "GET" && path === "/frame") {
    try {
      const png = await adb(["exec-out", "screencap", "-p"], { encoding: "buffer" });
      response.writeHead(200, { "content-type": "image/png", "cache-control": "no-store" }).end(png);
    } catch {
      response.writeHead(503).end();
    }
    return;
  }
  if (request.method === "POST") {
    let raw = "";
    for await (const chunk of request) raw += chunk;
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      response.writeHead(400).end();
      return;
    }
    if (path === "/tap") enqueue(["shell", "input", "tap", int(body.x), int(body.y)]);
    else if (path === "/swipe")
      enqueue(["shell", "input", "swipe", int(body.from?.x), int(body.from?.y), int(body.to?.x), int(body.to?.y), "250"]);
    else if (path === "/key") enqueue(["shell", "input", "keyevent", int(body.code)]);
    else if (path === "/text" && typeof body.text === "string" && body.text) {
      // `input text` reads %s as a space.
      for (const part of body.text.split(" ").flatMap((word, i) => (i ? [" ", word] : [word]))) {
        if (part === " ") enqueue(["shell", "input", "keyevent", "62"]);
        else if (part) enqueue(["shell", "input", "text", quote(part)]);
      }
    }
    response.writeHead(204).end();
    return;
  }
  response.writeHead(404).end();
}).listen(PORT, "127.0.0.1", () => console.log(`Android mirror on http://localhost:${PORT}`));
