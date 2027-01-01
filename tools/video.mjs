// Records the demo video with sound: node tools/video.mjs (needs ffmpeg)
// Time is ours: every frame waits until the page and the emulator are ready, so any machine makes the same
// smooth video. Several browsers play the same scene and each one photographs its share of the frames.
// Videos are always in English and with the red screen.
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { encodeCard, diskPath } from "../web/js/card.js";
import { ROOT, build } from "./build.mjs";
import { Browser } from "./browser.mjs";
import { serve } from "./serve.mjs";

const FPS = 60;
const STEP = 1000 / FPS;
const OUT = join(ROOT, "out");
const WORK = join(OUT, "frames");
const SHARES = Number(process.env.SHARES ?? 4);
const SITE = "felipebossolani.github.io/bleedos";
const HELLO = { label: "Open me!", message: "Hi!\n\nThis is a PC from 1985.\nReal MS-DOS, inside your browser.\n\nThere is a red folder on the desk.\nOpen it.", color: "red", phosphor: "blood" };
const REPLY = "I just saved the galaxy\nfrom 20 Klingons.\n\nYour turn.";

/** The clock of the emulator: it moves only when the page says so. */
const WORKER_CLOCK = `;(() => {
  let clock = 0, id = 0;
  const timers = new Map();
  performance.now = () => clock;
  self.setTimeout = (run, ms = 0) => (timers.set(++id, { run, at: clock + ms }), id);
  self.clearTimeout = (key) => timers.delete(key);
  self.addEventListener("message", (e) => {
    if (e.data.type !== "tick") return;
    e.stopImmediatePropagation();
    const end = clock + e.data.ms;
    for (;;) {
      const next = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      timers.delete(next[0]);
      clock = Math.max(clock, next[1].at);
      next[1].run();
    }
    clock = end;
    self.postMessage({ type: "ticked" });
  });
})();\n`;

/** The clock of the page, its pointer, its captions and the camera. */
const PAGE_CLOCK = `(() => {
  const real = { setTimeout: setTimeout.bind(window), fetch: fetch.bind(window), Worker, Date };
  let clock = 0, id = 0, loading = 0, ticked = null, worker = null;
  let frames = new Map();
  const timers = new Map();
  performance.now = () => clock;
  const START = new real.Date(2026, 11, 31, 20, 30).getTime();
  window.Date = class extends real.Date { constructor(...a) { a.length ? super(...a) : super(START + clock); } static now() { return START + clock; } };
  window.setTimeout = (run, ms = 0) => (timers.set(++id, { run, at: clock + ms }), id);
  window.clearTimeout = (key) => timers.delete(key);
  window.requestAnimationFrame = (run) => (frames.set(++id, run), id);
  window.cancelAnimationFrame = (key) => frames.delete(key);
  window.fetch = async (...a) => { loading++; try { const r = await real.fetch(...a); const b = await r.arrayBuffer(); return new Response(b, { status: r.status, headers: r.headers }); } finally { real.setTimeout(() => loading--, 30); } };
  window.Worker = class extends real.Worker {
    constructor(...a) { super(...a); worker = this; this.addEventListener("message", (e) => { if (e.data.type === "ticked") { e.stopImmediatePropagation(); ticked(); } }); }
  };
  Object.defineProperty(window, "devicePixelRatio", { get: () => 2 });
  delete Element.prototype.requestFullscreen; // The page's own way looks the same and keeps the size.
  const turn = () => new Promise((r) => real.setTimeout(r, 0));
  const seen = new WeakSet();
  window.heard = [];
  window.at = 0;
  window.tick = async (ms) => {
    const step = (time) => new Promise((r) => { if (!worker) return r(); ticked = r; worker.postMessage({ type: "tick", ms: time }); });
    await step(0);
    await turn();
    while (loading || [...document.images].some((i) => !i.complete)) await new Promise((r) => real.setTimeout(r, 5));
    await step(ms);
    clock += ms;
    for (const [key, t] of [...timers].sort((a, b) => a[1].at - b[1].at)) if (t.at <= clock && timers.delete(key)) t.run();
    const now = frames;
    frames = new Map();
    for (const run of now.values()) run(clock);
    for (const a of document.getAnimations()) {
      if (!seen.has(a)) { seen.add(a); a.pause(); a.currentTime = 0; }
      const next = (a.currentTime ?? 0) + ms;
      if (next >= a.effect.getComputedTiming().endTime) a.finish(); else a.currentTime = next;
    }
    await turn();
  };
  addEventListener("DOMContentLoaded", async () => {
    const top = document.createElement("div");
    top.id = "top";
    top.popover = "manual";
    top.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:none;overflow:hidden;pointer-events:none";
    top.innerHTML = '<canvas id="caption" style="position:absolute;left:50%;bottom:26px;translate:-50%;image-rendering:pixelated"></canvas><div id="pointer" style="position:absolute;left:0;top:0;transform:translate(1000px,650px)"><svg width="24" height="33" viewBox="0 0 22 30"><path d="M2 2v21l5-4.6 3.4 8 3.9-1.7-3.4-7.8H18z" fill="#111" stroke="#fff" stroke-width="1.7"/></svg></div>';
    document.body.append(top);
    top.showPopover();
    window.lift = () => { top.hidePopover(); top.showPopover(); };
    const style = document.createElement("style");
    style.textContent = "* { caret-color: transparent !important }";
    document.head.append(style);
    addEventListener("pointermove", (e) => (top.querySelector("#pointer").style.transform = "translate(" + e.clientX + "px," + e.clientY + "px)"), true);
    window.pointer = (on) => (top.querySelector("#pointer").style.opacity = on ? 1 : 0);
    const font = new Uint8Array(await (await real.fetch("/font.bin")).arrayBuffer());
    // Captions use the letters of the PC, in red.
    window.caption = (text, scale = 2) => {
      const c = top.querySelector("#caption"), g = c.getContext("2d");
      c.hidden = !text;
      if (!text) return;
      const rows = text.split("\\n"), wide = Math.max(...rows.map((r) => r.length)) + 4;
      c.width = wide * 8; c.height = rows.length * 20 + 12;
      c.style.width = c.width * scale + "px";
      g.fillStyle = "#0c0303"; g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = "#ff3b30"; g.fillRect(0, 0, 3, c.height);
      rows.forEach((row, y) => [...row].forEach((ch, x) => { for (let j = 0; j < 16; j++) for (let i = 0; i < 8; i++) if (font[ch.charCodeAt(0) * 16 + j] & (0x80 >> i)) g.fillRect((x + 2) * 8 + i, y * 20 + 8 + j, 1, 1); }));
    };
    // Which part of the desk fills the picture.
    window.camera = (scale, x, y, ms) => {
      document.body.style.transformOrigin = "0 0";
      document.body.style.transition = ms ? "transform " + ms + "ms cubic-bezier(.45,0,.2,1)" : "none";
      document.body.style.transform = "translate(" + -x * scale + "px," + -y * scale + "px) scale(" + scale + ")";
    };
    // Sounds are written down now and played later, all at once.
    const { Sound } = await import("/js/sound.js");
    for (const name of ["unlock", "click", "latch", "rustle", "fan", "play"]) {
      Sound.prototype[name] = (...a) => heard.push({ at: window.at, name, a: structuredClone(a) });
    }
    window.dressed = true;
  });
})()`;

/** Plays the whole scene. Photographs only the frames that belong to this share. */
async function play(share) {
  const server = await serve(0);
  const [answer] = server.listeners("request");
  server.removeAllListeners("request");
  server.on("request", (request, response) => {
    if (!request.url.endsWith("/js/worker.js")) return answer(request, response);
    response.writeHead(200, { "content-type": "text/javascript", "cache-control": "no-store" });
    response.end(WORKER_CLOCK + readFileSync(join(ROOT, "dist/js/worker.js"), "utf8"));
  });
  const browser = await Browser.launch(["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-gpu-compositing"]);
  const page = await browser.open("about:blank", { size: [1280, 720], language: "en" });
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1.5, mobile: false });
  await page.send("Page.addScriptToEvaluateOnNewDocument", { source: PAGE_CLOCK });
  await page.go(`http://localhost:${server.address().port}/${diskPath("en", "red")}?lang=en#${encodeCard(HELLO)}`);
  for (let i = 0; i < 400 && !(await page.run("window.dressed && document.documentElement.dataset.ready === 'true'")); i++) await page.run("window.tick(16)");

  let frame = 0;
  let speed = 1;
  /** Moves time by one picture of the video. */
  async function shoot() {
    await page.run(`at = ${frame / FPS}; tick(${STEP * speed})`);
    if (frame % SHARES === share) {
      const { data } = await page.send("Page.captureScreenshot", { format: "jpeg", quality: 94 });
      writeFileSync(join(WORK, `${String(frame).padStart(5, "0")}.jpg`), Buffer.from(data, "base64"));
    }
    frame++;
  }
  const wait = async (ms) => { for (let left = ms; left > 0; left -= STEP) await shoot(); };
  async function until(code, faster = 1, limit = 900) {
    speed = faster;
    for (let i = 0; !(await page.run(code)); i++) {
      if (i > limit) throw new Error(`never true: ${code}\n${await page.run(TEXT)}`);
      await shoot();
    }
    speed = 1;
  }
  const TEXT = "document.getElementById('screen-text').textContent";
  const caption = (text, scale) => page.run(`caption(${JSON.stringify(text)}, ${scale ?? 2})`);

  let at = [1010, 640];
  const mouse = (type, extra) => page.send("Input.dispatchMouseEvent", { type, x: at[0], y: at[1], ...extra });
  async function glide(to, ms, extra = {}) {
    const from = at;
    const count = Math.max(1, Math.round(ms / STEP));
    for (let i = 1; i <= count; i++) {
      const p = i / count;
      const ease = p * p * (3 - 2 * p);
      at = [from[0] + (to[0] - from[0]) * ease, from[1] + (to[1] - from[1]) * ease - Math.sin(p * Math.PI) * 14];
      await mouse("mouseMoved", extra);
      await shoot();
    }
  }
  const middle = (selector) => page.run(`(() => {
    const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height / 2];
  })()`);
  async function click(selector, ms = 600) {
    await glide(await middle(selector), ms);
    await wait(90);
    await mouse("mousePressed", { button: "left", clickCount: 1 });
    await wait(60);
    await mouse("mouseReleased", { button: "left", clickCount: 1 });
    await page.run("lift()");
  }
  async function lookAtMonitor(scale, ms) {
    await page.run("camera(1, 0, 0, 0)");
    const [x, y] = await middle("#glass");
    await page.run(`camera(${scale}, ${x - 640 / scale}, ${Math.max(0, y - 330 / scale)}, ${ms})`);
  }
  let beat = 0;
  async function type(text, pace = 55) {
    for (const c of text) {
      await page.press(c === "\n" ? "Enter" : c);
      await wait(pace + ((beat++ * 37) % 45));
    }
  }
  const settled = () => until("!document.querySelector('.leaf')");
  const turnTo = async (selector, ms, rest) => { await click(selector, ms); await settled(); await wait(rest); };
  const prompt = (seen, faster = 1.5) => until(`${TEXT}.trimEnd().endsWith(${JSON.stringify(seen)})`, faster);

  // 1. A disk arrives.
  await caption("Someone left you a floppy disk.");
  await wait(1500);
  await click("#note-button", 800);
  await wait(700);
  await caption("");
  await lookAtMonitor(1.6, 1300);
  await wait(600);
  await caption("A 1985 PC boots the real MS-DOS 2.0.");
  await until("document.getElementById('hint').textContent === ''", 3);
  await until(`${TEXT}.includes("Open it.")`, 2);
  await wait(900);

  // 2. The catalog.
  await page.run("camera(1, 0, 0, 800)");
  await caption("NEW: a folder full of old software.");
  await wait(850);
  await click("#library-open", 700);
  await settled();
  await caption("24 disks. 155 programs.");
  await wait(1500);
  await turnTo(".index [data-page='zork1']", 600, 500);
  for (const rest of [120, 120, 350, 350]) await turnTo("[data-turn='1']", rest === 120 ? 420 : 60, rest);
  await caption("All open source. All running for real.");
  await turnTo(".tab[data-page='space']", 600, 1300);
  for (const rest of [100, 100, 100, 100, 250]) { await page.press("ArrowRight"); await settled(); await wait(rest); }
  await caption("99 games from the 1978 book BASIC Computer Games.");
  await turnTo(".tab[data-page='space']", 500, 250);
  await glide(await middle(".crt"), 450);
  await wait(1200);
  await click("[data-shelf='space']", 600);
  await until("!document.getElementById('library').open");
  await wait(500);

  // 3. Star Trek, 1978.
  await lookAtMonitor(1.7, 900);
  await caption("");
  await wait(700);
  await type("B:\nGWBASIC MENU\n");
  await until(`${TEXT}.includes("Number of the game")`, 3);
  await caption("Pick one.");
  await wait(900);
  await type("1\n");
  await until(`${TEXT}.includes("ARCTURUS") || ${TEXT}.includes("GALACTIC QUADRANT")`, 16);
  await caption("Command the Enterprise, one line at a time.");
  await wait(900);
  await prompt("COMMAND?", 3);
  await type("SRS\n");
  await wait(300);
  await prompt("COMMAND?", 2);
  await wait(600);
  await caption("Alt+Enter: full screen.");
  await page.run("pointer(false); camera(1, 0, 0, 0)");
  await click("#full", 0);
  await wait(700);
  await type("LRS\n");
  await wait(300);
  await prompt("COMMAND?", 2);
  await wait(1500);
  await click("#leave-full", 0);
  await page.run("pointer(true)");
  await caption("");
  await wait(400);

  // 4. Another disk, another decade.
  await click("#library-open", 600);
  await settled();
  await turnTo(".tab[data-page='kroz']", 450, 150);
  for (let i = 0; i < 2; i++) { await page.press("ArrowRight"); await settled(); }
  await page.press("ArrowRight");
  await settled();
  await caption("Swap disks while the PC runs.");
  await wait(700);
  await click("[data-shelf='small']", 500);
  await until("!document.getElementById('library').open");
  await lookAtMonitor(1.7, 700);
  await wait(500);
  // Leaves Star Trek with Ctrl+C and GW-BASIC with F2, as the menu taught.
  await page.press("c", { modifiers: 2 });
  await wait(500);
  await page.press("F2");
  await prompt("B>", 2);
  await type("2048\n");
  // The game never stops to wait, so the text for screen readers does not change.
  speed = 3;
  await wait(1700);
  speed = 1;
  await page.press("Enter");
  await caption("2048 on an 8086? Sure.");
  await wait(700);
  for (const key of "awsdawdawsawdsaawdw") { await page.press(key); await wait(170); }
  await wait(700);

  // 5. Help.
  await page.run("camera(1, 0, 0, 700)");
  await caption("");
  await wait(750);
  await click("#help-open", 600);
  await caption("Lost? The ? has every command and shortcut.");
  await wait(3000);
  await click("#help .close", 500);
  await wait(300);

  // 6. The answer.
  await caption("Now write your own disk.");
  await click("#note-button", 700);
  await wait(400);
  await page.run("document.getElementById('message').spellcheck = false");
  for (const c of REPLY) {
    if (c === "\n") await page.run("document.execCommand('insertText', false, '\\n')");
    else await page.press(c);
    await wait(c === "\n" ? 90 : 34);
  }
  await click("#label", 500);
  await type("Your turn!", 30);
  await click("#label-colors label:nth-child(6)", 450);
  await wait(350);
  await caption("The whole message lives inside a link.");
  await click("#copy", 700);
  await wait(1900);
  await caption(`Turn it on:  ${SITE}\nby @felipebossolani`);
  await wait(3200);

  const heard = share === 0 ? await page.run("heard") : null;
  if (page.problems.length) throw new Error(page.problems.join("\n"));
  await browser.close();
  server.close();
  return { frames: frame, heard };
}

/** Plays the written sounds into a file, faster than real time. */
async function sound(heard, seconds) {
  const server = await serve(0);
  const browser = await Browser.launch();
  const page = await browser.open(`http://localhost:${server.address().port}/`);
  const wave = await page.run(`(async () => {
    const { Sound } = await import("/js/sound.js");
    const ctx = new OfflineAudioContext(1, ${Math.ceil(seconds * 48000)}, 48000);
    let now = 0;
    Object.defineProperty(ctx, "currentTime", { get: () => now });
    Object.defineProperty(ctx, "state", { get: () => "running" });
    window.AudioContext = function () { return ctx; };
    const s = new Sound({ volume: 70, muted: false });
    s.unlock();
    for (const { at, name, a } of ${JSON.stringify(heard)}) { now = at; s[name](...a); }
    const data = (await ctx.startRendering()).getChannelData(0);
    const pcm = new Int16Array(data.length);
    for (let i = 0; i < data.length; i++) pcm[i] = Math.max(-1, Math.min(1, data[i])) * 32767;
    const blob = new Blob([pcm]);
    return new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result.split(",")[1]); f.readAsDataURL(blob); });
  })()`);
  await browser.close();
  server.close();
  writeFileSync(join(WORK, "sound.pcm"), Buffer.from(wave, "base64"));
}

if (process.argv[2] === "--share") {
  const share = Number(process.argv[3]);
  const result = await play(share);
  writeFileSync(join(WORK, `share-${share}.json`), JSON.stringify(result));
} else {
  rmSync(WORK, { recursive: true, force: true });
  mkdirSync(WORK, { recursive: true });
  build();
  await Promise.all(Array.from({ length: SHARES }, (_, i) => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "--share", String(i)], { stdio: "inherit" });
    child.on("exit", (code) => (code ? reject(new Error(`share ${i} failed`)) : resolve()));
  })));
  const shares = Array.from({ length: SHARES }, (_, i) => JSON.parse(readFileSync(join(WORK, `share-${i}.json`), "utf8")));
  const count = shares[0].frames;
  // If the clocks were not exact, the frames of one share would not fit between those of the others.
  if (shares.some((s) => s.frames !== count)) throw new Error(`the shares differ: ${shares.map((s) => s.frames)}`);
  const seconds = count / FPS;
  await sound(shares[0].heard, seconds);
  const video = join(OUT, "bleedos-en-blood.mp4");
  execFileSync("ffmpeg", [
    "-y", "-v", "error", "-framerate", String(FPS), "-i", join(WORK, "%05d.jpg"), "-f", "s16le", "-ar", "48000", "-ac", "1", "-i", join(WORK, "sound.pcm"),
    "-filter_complex",
    `[0:v]scale=1920:1080:out_range=tv:out_color_matrix=bt709,format=yuv420p,fade=t=out:st=${(seconds - 0.4).toFixed(3)}:d=0.4[v];` +
    `[1:a]highpass=f=300,volume=12,alimiter=limit=0.4:level=0,afade=t=out:st=${(seconds - 0.8).toFixed(3)}:d=0.8[a]`,
    "-map", "[v]", "-map", "[a]", "-t", seconds.toFixed(3),
    "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "18", "-maxrate", "16M", "-bufsize", "24M",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
    "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", video,
  ], { stdio: "inherit" });
  console.log(`${video}: ${seconds.toFixed(1)} s, ${count} frames`);
}
