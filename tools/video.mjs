// Records the demo video with sound: node tools/video.mjs [language] [phosphor] (needs ffmpeg)
// The page runs in real time; the dull parts are sped up or cut afterwards.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { encodeCard, diskPath } from "../web/js/card.js";
import { ROOT, build } from "./build.mjs";
import { Browser, sleep } from "./browser.mjs";
import { serve } from "./serve.mjs";

const language = process.argv[2] ?? "pt-BR";
const phosphor = process.argv[3] ?? "green";
const SCRIPT = {
  "pt-BR": { label: "Me abra!", message: "Oi!\n\nVocê acabou de ligar um PC de 1985.\nIsto é MS-DOS de verdade, no seu navegador.\n\nPode digitar. Ele está vivo." },
  en: { label: "Open me!", message: "Hi!\n\nYou just turned on a PC from 1985.\nThis is real MS-DOS, in your browser.\n\nGo ahead and type. It is alive." },
  es: { label: "¡Ábreme!", message: "¡Hola!\n\nAcabas de encender un PC de 1985.\nEsto es MS-DOS de verdad, en tu navegador.\n\nEscribe algo. Está vivo." },
}[language];
const FPS = 60;
const OUT = join(ROOT, "out");
const WORK = join(OUT, "frames");
const TEXT = "document.getElementById('screen-text').textContent";

rmSync(WORK, { recursive: true, force: true });
mkdirSync(WORK, { recursive: true });
build();
const server = await serve(0);
const browser = await Browser.launch();
const page = await browser.open("about:blank", { size: [1280, 720], language });
await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1.5, mobile: false });

// A copy of everything the page plays, and a mouse pointer: headless Chrome draws none.
await page.send("Page.addScriptToEvaluateOnNewDocument", { source: `(() => {
  // Headless Chrome changes the window size in real full screen; the page's own way looks the same.
  delete Element.prototype.requestFullscreen;
  // The screen is drawn with more detail, for when the camera gets closer.
  Object.defineProperty(globalThis, "devicePixelRatio", { get: () => 3 });
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to === this.context.destination && !globalThis.tape) {
      const copy = this.context.createMediaStreamDestination();
      connect.call(this, copy);
      const chunks = [];
      const recorder = new MediaRecorder(copy.stream, { audioBitsPerSecond: 256000 });
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstart = () => (globalThis.tape.start = Date.now() / 1000);
      globalThis.tape = { stop: () => new Promise((resolve) => {
        recorder.onstop = () => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(",")[1]);
          reader.readAsDataURL(new Blob(chunks));
        };
        recorder.stop();
      }) };
      recorder.start();
    }
    return connect.call(this, to, ...rest);
  };
  addEventListener("DOMContentLoaded", () => {
    const pointer = document.createElement("div");
    pointer.id = "pointer";
    pointer.innerHTML = '<svg width="22" height="30" viewBox="0 0 22 30"><path d="M2 2v21l5-4.6 3.4 8 3.9-1.7-3.4-7.8H18z" fill="#111" stroke="#fff" stroke-width="1.7"/></svg>';
    pointer.style.cssText = "position:fixed;z-index:99;left:0;top:0;pointer-events:none;transform:translate(1000px,650px)";
    document.documentElement.append(pointer);
    // The camera: which part of the desk fills the picture.
    globalThis.camera = (scale, x, y, ms) => {
      document.body.style.transformOrigin = "0 0";
      document.body.style.transition = ms ? "transform " + ms + "ms cubic-bezier(.45,0,.2,1)" : "none";
      document.body.style.transform = scale === 1 ? "translate(0px,0px) scale(1)" : "translate(" + -x * scale + "px," + -y * scale + "px) scale(" + scale + ")";
    };
    document.getElementById("full").addEventListener("click", () => {
      document.body.style.transition = "none";
      document.body.style.transform = "none";
      pointer.style.display = "none";
    }, true);
    addEventListener("pointermove", (e) => (pointer.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px)"), true);
  });
})()` });

await page.go(`http://localhost:${server.address().port}/${diskPath(language, "red")}?lang=${language}#${encodeCard({ ...SCRIPT, color: "red", phosphor })}`);
await page.until("document.documentElement.dataset.ready === 'true'");
await sleep(500);

const frames = [];
page.event = ((before) => (message) => {
  if (message.method === "Page.screencastFrame") {
    const { data, metadata, sessionId } = message.params;
    page.send("Page.screencastFrameAck", { sessionId });
    const file = join(WORK, `${String(frames.length).padStart(5, "0")}.jpg`);
    writeFileSync(file, Buffer.from(data, "base64"));
    frames.push({ file, time: metadata.timestamp });
  }
  before.call(page, message);
})(page.event);
await page.send("Page.startScreencast", { format: "jpeg", quality: 95, maxWidth: 1920, maxHeight: 1080 });

/** From now on the video plays at this speed; zero cuts. */
const marks = [];
const speed = (value) => marks.push({ time: Date.now() / 1000, value });

let at = [1000, 650];
const mouse = (type, extra) => page.send("Input.dispatchMouseEvent", { type, x: at[0], y: at[1], ...extra });
async function glide(to, ms, extra = {}) {
  const from = at;
  const start = Date.now();
  for (let p = 0; p < 1;) {
    p = Math.min(1, (Date.now() - start) / ms);
    const ease = p * p * (3 - 2 * p);
    at = [from[0] + (to[0] - from[0]) * ease, from[1] + (to[1] - from[1]) * ease - Math.sin(p * Math.PI) * 14];
    await mouse("mouseMoved", extra);
    await sleep(12);
  }
}
const middle = (selector) => page.run(`(() => {
  const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
  return [r.x + r.width / 2, r.y + r.height / 2];
})()`);
async function click(selector, ms = 700) {
  await glide(await middle(selector), ms);
  await sleep(120);
  await mouse("mousePressed", { button: "left", clickCount: 1 });
  await sleep(70);
  await mouse("mouseReleased", { button: "left", clickCount: 1 });
}
/** Centers the glass, a little below its middle so the drives stay in the picture. */
async function lookAtMonitor(scale, ms) {
  const [x] = await middle("#glass");
  await page.run(`camera(${scale}, ${x - 640 / scale}, ${scale > 1.7 ? 58 : 52}, ${ms})`);
}
/** Types with the uneven rhythm of a person, always the same one. */
let beat = 0;
async function command(text) {
  for (const c of text) {
    await page.press(c);
    await sleep(65 + ((beat++ * 37) % 60));
  }
  await sleep(180);
  await page.press("Enter");
}
const prompt = (drive, seen = "") => page.until(`${TEXT}.endsWith("${drive}>") && ${TEXT}.includes(${JSON.stringify(seen)})`, 60000);

// The disk arrives, goes in and the PC boots.
speed(1);
await sleep(900);
await click("#note-button", 800);
await sleep(900);
await lookAtMonitor(1.55, 1400);
await sleep(1100);
speed(2);
await page.until("document.getElementById('hint').textContent === ''", 30000);
speed(1.5);
await prompt("A", SCRIPT.message.split("\n").at(-1));
speed(1);
await sleep(700);

// The second disk goes in drive B.
await page.run("camera(1, 0, 0, 700)");
await sleep(750);
const box = '.disk[aria-label*="MS-DOS"]';
await glide(await middle(box), 500);
await mouse("mousePressed", { button: "left", clickCount: 1, buttons: 1 });
await sleep(100);
await glide(await middle("[data-drive='1']"), 800, { button: "left", buttons: 1 });
await sleep(100);
await mouse("mouseReleased", { button: "left", clickCount: 1 });
await sleep(250);
await lookAtMonitor(1.85, 800);
await sleep(500);
await command("B:");
await prompt("B");
await command("DIR");
speed(1.5);
await prompt("B", "File(s)");
speed(1);
await sleep(500);
await command("CHKDSK");
speed(2);
await prompt("B", "bytes total memory");
speed(1);
await sleep(700);

// Full screen, and DOS tells the rest.
await click("#full", 800);
await page.until("document.documentElement.classList.contains('full')");
await sleep(900);
await command("BLEEDOS");
await prompt("B", "@felipebossolani");
await sleep(5000);
const end = Date.now() / 1000;

await page.send("Page.stopScreencast");
const { start } = await page.run("({ start: tape.start })");
writeFileSync(join(WORK, "sound.webm"), Buffer.from(await page.run("tape.stop()"), "base64"));
if (page.problems.length) throw new Error(page.problems.join("\n"));
await browser.close();
server.close();

// Edit
const parts = marks.map((m, i) => ({ from: m.time, to: marks[i + 1]?.time ?? end, value: m.value })).filter((p) => p.value);
let length = 0;
for (const part of parts) {
  part.at = length;
  length += (part.to - part.from) / part.value;
}
const list = [];
for (const [i, frame] of frames.entries()) {
  const from = Math.max(frame.time, parts[0].from);
  const to = Math.min(frames[i + 1]?.time ?? end, end);
  let shown = 0;
  for (const p of parts) shown += Math.max(0, Math.min(to, p.to) - Math.max(from, p.from)) / p.value;
  if (shown > 0) list.push(`file '${frame.file}'\nduration ${shown.toFixed(6)}`);
}
list.push(list.at(-1).split("\n")[0]);
writeFileSync(join(WORK, "list.txt"), list.join("\n"));
// Sound starts at the first click; the parts before it are silent.
const delay = Math.round((start - parts[0].from) * 1000);
const cuts = parts.map((p, i) =>
  `[s${i}]atrim=${(p.from - parts[0].from).toFixed(4)}:${(p.to - parts[0].from).toFixed(4)},asetpts=PTS-STARTPTS${p.value === 1 ? "" : `,atempo=${p.value}`}[a${i}]`);
const filter = [
  `[0:v]fps=${FPS},scale=1920:1080:flags=lanczos:out_range=tv:out_color_matrix=bt709,format=yuv420p,fade=t=out:st=${(length - 0.5).toFixed(3)}:d=0.5[v]`,
  `[1:a]aresample=48000:async=1,adelay=${delay}:all=1,apad,asplit=${parts.length}${parts.map((_, i) => `[s${i}]`).join("")}`,
  ...cuts,
  `${parts.map((_, i) => `[a${i}]`).join("")}concat=n=${parts.length}:v=0:a=1,highpass=f=300,volume=12,alimiter=limit=0.4:level=0,afade=t=out:st=${(length - 0.8).toFixed(3)}:d=0.8[a]`,
].join(";");
// The gain is fixed: automatic levels raise the fan (also cut below 300 Hz) until it covers the keys and the drives.
const video = join(OUT, `bleedos-${language}-${phosphor}.mp4`);
execFileSync("ffmpeg", [
  "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", join(WORK, "list.txt"), "-i", join(WORK, "sound.webm"),
  "-filter_complex", filter, "-map", "[v]", "-map", "[a]", "-t", length.toFixed(3),
  "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "17", "-maxrate", "16M", "-bufsize", "24M",
  "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
  "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", video,
], { stdio: "inherit" });
for (const p of parts) console.log(`${p.at.toFixed(1)} s: ${(p.to - p.from).toFixed(1)} s at ${p.value}x`);
console.log(`${video}: ${length.toFixed(1)} s, ${frames.length} frames recorded`);
