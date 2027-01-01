import { decodeCard, CardError } from "./card.js";
import { Catalog, folderTitle } from "./catalog.js";
import { EVENT } from "./core.js";
import { LABELS, paintDisk } from "./disk-art.js";
import { Editor } from "./editor.js";
import { fillHelp, helpLines } from "./help.js";
import { LANGUAGES, initialLanguage, language, loadCopy, setLanguage, store, t } from "./i18n.js";
import { forget, forgetAll, isKept, keep, kept, openKept } from "./keep.js";
import { Keyboard } from "./keyboard.js";
import { LIBRARY } from "./library.js";
import { Pc } from "./pc.js";
import { findPlay } from "./plays.js";
import { PHOSPHORS, Screen } from "./screen.js";
import { Sound } from "./sound.js";
import { RELEASED } from "./keys.js";
import { isGraphics } from "./picture.js";
import { errorPage, memoryMapPage, rowsOf } from "./text-screen.js";

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const scene = $("scene");
const glass = $("glass");
const field = $("keyboard");
const coarse = matchMedia("(pointer: coarse)");
const NAMES = Object.keys(PHOSPHORS);

// What the link carries
let card = null;
let badDisk = null;
try {
  card = decodeCard(location.hash);
} catch (error) {
  if (!(error instanceof CardError)) throw error;
  badDisk = error.reason;
}

/** ?play=zork-i opens the PC with that program running. */
const play = card || badDisk ? undefined : findPlay(new URLSearchParams(location.search).get("play"));

await loadCopy();
setLanguage(initialLanguage());

const sound = new Sound({ volume: Number(store.get("bleedos.volume") ?? 70), muted: store.get("bleedos.muted") === "1" });
const editor = new Editor();
const screen = new Screen($("screen"), new Uint8Array(await (await fetch(new URL("../font.bin", import.meta.url))).arrayBuffer()));

let pc = null;
let booting = false;
let turbo = false;
let phosphor = card?.phosphor ?? "green";
let mapOpen = false;
let mapData = null;
let cardRead = false;
let helpTold = false;
let live = { cells: new Uint8Array(4000), cursor: { offset: 0, start: 6, end: 7 } };

// Screen

function showLive() {
  const page = mapOpen && mapData ? memoryMapPage(mapData.blocks, mapData.free, live) : live;
  let lit = 0;
  const step = isGraphics(page.card) ? 8 : 2;
  for (let i = 0; i < page.cells.length; i += step) if (page.cells[i] > (step === 2 ? 32 : 0)) lit++;
  // The more text, the more light in the room.
  scene.style.setProperty("--light", (0.2 + Math.min(0.32, lit / 2600)).toFixed(2));
  screen.show(page);
}

function setPhosphor(name) {
  phosphor = name;
  screen.setPhosphor(name);
  root.style.setProperty("--phosphor", `rgb(${PHOSPHORS[name].map((v) => Math.round(v * 255)).join(" ")})`);
  $("phosphor").style.setProperty("--turn", `${(NAMES.indexOf(name) - 1) * 55}deg`);
  describe();
}

// Screen readers get the text when the PC stops to wait, never key by key.
let readTimer = 0;
let readBefore = [];
function readScreen(waiting) {
  clearTimeout(readTimer);
  if (!waiting) return;
  readTimer = setTimeout(() => {
    const rows = rowsOf(live);
    $("screen-text").textContent = rows.join("\n").trimEnd();
    const last = rows.findLastIndex((r) => r);
    const old = new Set(readBefore);
    const fresh = rows.slice(0, last).filter((r) => r && !old.has(r));
    if (fresh.length) $("announcer").textContent = fresh.join("\n");
    readBefore = rows;
  }, 600);
}

// Hints

let hintTimer = 0;
function hint(key, ms = 4000, values) {
  clearTimeout(hintTimer);
  $("hint").textContent = key ? t(key, values) : "";
  if (key && ms) hintTimer = setTimeout(() => hint(null), ms);
}

// Disks

const disks = [];
const drives = [null, null];
const diskName = (disk) => (disk.key ? t(disk.key) : disk.label || t("disks.untitled"));

function drawBox() {
  const boxed = disks.filter((d) => !drives.includes(d));
  $("disks").style.setProperty("--n", boxed.length);
  $("disks").replaceChildren(...boxed.map((disk, i) => {
    disk.element.style.setProperty("--i", i);
    return disk.element;
  }));
  for (const disk of disks) {
    const name = diskName(disk);
    disk.element.setAttribute("aria-label", t("disks.insert", { disk: name }));
    if (disk.element.isConnected) paintDisk(disk.canvas, { label: name, color: disk.color, printed: disk.printed });
  }
  for (const button of document.querySelectorAll("[data-drive]")) {
    const drive = Number(button.dataset.drive);
    const disk = drives[drive];
    const letter = "AB"[drive];
    const edge = $(`edge-${letter.toLowerCase()}`);
    edge.classList.toggle("in", Boolean(disk));
    if (disk) edge.style.setProperty("--label", LABELS[disk.color][0]);
    const text = t(disk ? "machine.drive_eject" : "machine.drive_empty", { drive: letter, disk: disk && diskName(disk) });
    button.setAttribute("aria-label", text);
    button.title = text;
  }
}

function addDisk(disk) {
  disk.canvas = document.createElement("canvas");
  disk.element = document.createElement("button");
  disk.element.type = "button";
  disk.element.className = "disk";
  disk.element.append(disk.canvas);
  allowDrag(disk);
  disks.push(disk);
}

function insert(disk, drive = drives[0] ? 1 : 0) {
  if (drives[drive]) return hint("hint.drives_full");
  drives[drive] = disk;
  pc.insert(drive, disk.image);
  sound.unlock();
  sound.latch();
  drawBox();
  if (!pc.on && !card) hint("hint.power");
  tellCommand();
}

async function eject(drive) {
  const disk = drives[drive];
  if (!disk || disk.leaving) return;
  disk.leaving = true;
  sound.latch();
  const unsaved = writing[drive];
  clearTimeout(unsaved);
  writing[drive] = 0;
  disk.image = await pc.eject(drive);
  if (unsaved) await keep(disk.id, disk.image);
  disk.leaving = false;
  drives[drive] = null;
  drawBox();
}

/** Keeps a disk a moment after the last write, when the file system is whole again. */
const writing = [0, 0];
const KEEPS = (disk) => disk && disk.kind !== "card" && !disk.passing;
function keepSoon(drive) {
  const disk = drives[drive];
  if (!KEEPS(disk)) return;
  clearTimeout(writing[drive]);
  writing[drive] = setTimeout(async () => {
    writing[drive] = 0;
    const image = await pc.copy(drive);
    if (drives[drive] === disk) await keep(disk.id, image);
  }, 700);
}

// The catalog of programs

const atPrompt = () => /^[A-Z]>$/.test(rowsOf(live).findLast((r) => r) ?? "");

/** At the DOS prompt, says once how to start what is in drive B. */
function tellCommand() {
  const disk = drives[1];
  if (!disk?.commands || disk.told || !pc.on || !atPrompt()) return;
  disk.told = true;
  hint("hint.run", 20000, { command: disk.commands[0] });
}

const shelf = LIBRARY.map((item) => ({ ...item, printed: true }));

async function takeFromShelf(disk) {
  if (!pc) return;
  $("library-status").textContent = "";
  try {
    disk.image ??= (await kept(disk.id)) ?? (await pc.buildLibrary(disk));
  } catch (error) {
    console.error(error);
    $("library-status").textContent = t("library.failed");
    return;
  }
  $("library").close();
  // Closing gives the focus back to the button, and Enter would open the shelf again.
  if (!pc.on) $("power").focus({ preventScroll: true });
  else if (!coarse.matches) focusPc();
  if (drives[1] === disk) return;
  await eject(1);
  disk.told = false;
  insert(disk, 1);
}

const catalog = new Catalog($("library"), shelf, {
  take: takeFromShelf,
  inDrive: (disk) => drives[1] === disk,
  rustle: () => sound.rustle(),
  isKept: (disk) => isKept(disk.id),
  async restore(disk) {
    if (drives[1] === disk) await eject(1);
    disk.image = undefined;
    await forget(disk.id);
    $("library-status").textContent = t("library.restored");
  },
});

const LISTS = { en: "programs/", "pt-BR": "pt-br/", es: "es/" };
function nameFolder() {
  $("library-open").firstElementChild.textContent = folderTitle(LIBRARY);
  for (const link of document.querySelectorAll(".words")) link.href = new URL(`../${LISTS[language()]}`, import.meta.url);
}

$("library-open").addEventListener("click", () => {
  sound.unlock();
  sound.rustle();
  $("library-status").textContent = "";
  catalog.open();
});

function allowDrag(disk) {
  const { element } = disk;
  let start = null;
  let moved = false;
  const targets = [...document.querySelectorAll("[data-drive]")];
  const under = (x, y) => targets.find((button) => {
    const r = button.getBoundingClientRect();
    return x > r.left - 20 && x < r.right + 20 && y > r.top - 6 && y < r.bottom + 6;
  });
  element.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    const r = element.getBoundingClientRect();
    start = { x: e.clientX, y: e.clientY, left: r.left, top: r.top, size: element.offsetWidth };
    moved = false;
    element.setPointerCapture(e.pointerId);
  });
  element.addEventListener("pointermove", (e) => {
    if (!start) return;
    const [dx, dy] = [e.clientX - start.x, e.clientY - start.y];
    if (!moved && Math.hypot(dx, dy) < 7) return;
    moved = true;
    element.classList.add("dragged");
    Object.assign(element.style, { left: `${start.left + dx}px`, top: `${start.top + dy}px`, width: `${start.size}px`, height: `${start.size}px` });
    const target = under(e.clientX, e.clientY);
    for (const button of targets) button.classList.toggle("target", button === target && !drives[button.dataset.drive]);
  });
  const end = (e) => {
    if (!start) return;
    start = null;
    if (!moved) return; // the click event follows
    element.classList.remove("dragged");
    element.style.cssText = "";
    for (const button of targets) button.classList.remove("target");
    const target = e.type === "pointerup" ? under(e.clientX, e.clientY) : null;
    if (target) insert(disk, Number(target.dataset.drive));
    drawBox();
  };
  element.addEventListener("pointerup", end);
  element.addEventListener("pointercancel", end);
  element.addEventListener("click", (e) => {
    if (moved) moved = false;
    else insert(disk);
    e.preventDefault();
  });
}

/** Moves the disk from the box to the slot before it goes in. */
async function fly(disk) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const from = disk.element.getBoundingClientRect();
  const slot = $("edge-a").getBoundingClientRect();
  const { style } = disk.element;
  Object.assign(style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.width}px`, bottom: "auto" });
  disk.element.classList.add("flying");
  disk.element.getBoundingClientRect();
  Object.assign(style, { left: `${slot.left}px`, top: `${slot.top}px`, width: `${slot.width}px`, height: `${slot.width}px`, rotate: "0deg", scale: "1 .04", transformOrigin: "50% 0" });
  await new Promise((resolve) => setTimeout(resolve, 560));
  disk.element.classList.remove("flying");
  style.cssText = "";
}

// The PC

function power(value, { fast = false } = {}) {
  sound.unlock();
  sound.click();
  sound.fan(value);
  closeMap();
  booting = value && !fast;
  scene.classList.toggle("on", value);
  pc.power(value, { fast });
  screen.setPower(value);
  readBefore = [];
  if (value) {
    badDisk = null;
    if (!fast) hint(coarse.matches ? "hint.skip_touch" : "hint.skip", 0);
    // On a phone, focus would open the keyboard over the PC.
    if (coarse.matches) root.classList.add("reading");
    else focusPc();
  } else {
    hint(null);
    root.classList.remove("reading");
    for (const id of ["light-a", "light-b"]) $(id).classList.remove("lit");
    $("screen-text").textContent = "";
  }
  describe();
}

function skipBoot() {
  if (!booting) return false;
  booting = false;
  hint(null);
  pc.skip();
  return true;
}

const lamps = [0, 0];
function lightDrive(drive, ms) {
  const lamp = $(drive ? "light-b" : "light-a");
  lamp.classList.add("lit");
  clearTimeout(lamps[drive]);
  lamps[drive] = setTimeout(() => lamp.classList.remove("lit"), Math.max(90, ms + 60));
}

function describe() {
  $("power").setAttribute("aria-label", t(pc?.on ? "machine.power_off" : "machine.power_on"));
  $("power").title = $("power").getAttribute("aria-label");
  $("power").setAttribute("aria-pressed", String(Boolean(pc?.on)));
  $("power-light").classList.toggle("lit", Boolean(pc?.on));
  $("turbo").setAttribute("aria-pressed", String(turbo));
  $("turbo").title = t("machine.turbo");
  $("turbo-light").classList.toggle("lit", turbo && Boolean(pc?.on));
  const color = t("machine.color", { color: t(`color.${phosphor}`) });
  $("phosphor").setAttribute("aria-label", color);
  $("phosphor").title = color;
  $("mute").setAttribute("aria-pressed", String(sound.muted));
  $("mute").setAttribute("aria-label", t(sound.muted ? "sound.unmute" : "sound.mute"));
  for (const button of document.querySelectorAll("[data-language]")) {
    button.setAttribute("aria-pressed", String(button.dataset.language === language()));
  }
}

function drawNote() {
  const received = Boolean(card);
  $("note-title").textContent = received ? (cardRead || pc?.on ? "" : t("note.received")) : t("note.write");
  $("note-text").textContent = received ? t("note.visitor") : t("note.write_more");
  const waiting = received && !cardRead;
  $("note-button").textContent = t(!received ? "note.write" : waiting ? "note.insert" : "note.reply");
  $("note-title").hidden = !received;
  $("note-button").hidden = waiting && Boolean(pc?.on);
  $("note-button").disabled = received && !pc;
  $("note").classList.toggle("received", received);
  $("note").classList.toggle("quiet", received && cardRead);
}

$("note-button").addEventListener("click", async () => {
  if (!card || cardRead) return editor.open(card ? { color: card.color, phosphor } : { phosphor });
  sound.unlock();
  $("note-button").disabled = true;
  const disk = disks.find((d) => d.id === "card");
  if (!drives.includes(disk)) {
    if (drives[0]) await eject(0);
    await fly(disk);
    insert(disk, 0);
  }
  if (!pc.on) power(true);
  drawNote();
});

// Memory map

function closeMap() {
  if (mapOpen) toggleMap();
}

function toggleMap() {
  if (!pc?.on && !mapOpen) return;
  mapOpen = !mapOpen;
  mapData = null;
  pc.map(mapOpen);
  showLive();
}

// Full screen

let waysTimer = 0;
function showWaysOut() {
  $("ways-out").classList.add("shown");
  clearTimeout(waysTimer);
  waysTimer = setTimeout(() => $("ways-out").classList.remove("shown"), 3000);
}

const isFull = () => root.classList.contains("full");

async function setFull(value) {
  root.classList.toggle("full", value);
  if (value) {
    showWaysOut();
    if (glass.requestFullscreen) {
      try {
        await glass.requestFullscreen({ navigationUI: "hide" });
        await navigator.keyboard?.lock?.(["Escape"]);
      } catch { /* The page itself is already filled. */ }
    }
  } else {
    navigator.keyboard?.unlock?.();
    if (document.fullscreenElement) await document.exitFullscreen();
  }
  if (!coarse.matches) focusPc();
}

document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && isFull()) setFull(false);
});
$("full").addEventListener("click", () => setFull(true));
$("leave-full").addEventListener("click", () => setFull(false));
$("send-escape").addEventListener("click", () => {
  keyboard.press("Escape");
  focusPc();
});
glass.addEventListener("pointermove", (e) => isFull() && e.pointerType === "mouse" && showWaysOut());

// Keyboard

const focusPc = () => field.focus({ preventScroll: true });

/** What was typed since the last Enter. */
let typed = "";

const keyboard = new Keyboard(field, $("extra-keys"), {
  active: () => Boolean(pc?.on),
  send(code) {
    if (!pc?.on) return;
    const letter = code & 0xff;
    if (code & RELEASED) return pc.key(code);
    if (letter === 8) typed = typed.slice(0, -1);
    else if (letter !== 13) typed += letter > 31 ? String.fromCharCode(letter) : "";
    else {
      // After a command the hint has done its job. Going to drive B is only half of it.
      if (typed.trim() && !/^\s*[a-z]:\s*$/i.test(typed)) hint(null);
      typed = "";
    }
    pc.key(code);
  },
  special(name, { ctrl, alt }) {
    if (name === "Enter" && alt) setFull(!isFull());
    else if (name === "F12") toggleMap();
    else if (name === "Escape" && mapOpen) toggleMap();
    else if (name === "Delete" && ctrl && alt && pc?.on) power(true);
    else return skipBoot();
    return true;
  },
});

let lastTap = 0;
glass.addEventListener("pointerup", (e) => {
  if (e.target.closest("button")) return;
  const now = performance.now();
  if (now - lastTap < 350) {
    lastTap = 0;
    setFull(!isFull());
    return;
  }
  lastTap = now;
  if (isFull()) showWaysOut();
  skipBoot();
});
// The phone keyboard only opens from a click.
glass.addEventListener("click", (e) => e.target.closest("button") || focusPc());
glass.addEventListener("mousedown", (e) => e.target.closest("button") || e.preventDefault());

const setTyping = () => {
  const typing = document.activeElement === field && coarse.matches && Boolean(pc?.on);
  root.classList.toggle("typing", typing);
  if (typing) root.classList.add("reading");
};
field.addEventListener("focus", setTyping);
field.addEventListener("blur", setTyping);
const fitKeyboard = () => {
  const { height, offsetTop } = visualViewport;
  root.style.setProperty("--keyboard", `${Math.max(0, Math.round(innerHeight - height - offsetTop))}px`);
};
globalThis.visualViewport?.addEventListener("resize", fitKeyboard);
globalThis.visualViewport?.addEventListener("scroll", fitKeyboard);
// Typing anywhere on the desk goes to the PC.
addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.altKey && e.target !== field && !document.querySelector("dialog[open]")) {
    e.preventDefault();
    setFull(!isFull());
  } else if (document.activeElement === document.body && pc?.on && !e.metaKey && e.key !== "Tab") focusPc();
}, true);
// After a click with the mouse, the keys go back to the PC.
document.addEventListener("click", (e) => {
  if (e.detail && pc?.on && !coarse.matches && e.target.closest(".part, .bar button, .disk") && !document.querySelector("dialog[open]")) focusPc();
});

// Buttons

$("power").addEventListener("click", () => {
  if (!pc) return;
  power(!pc.on);
  drawNote();
});
$("turbo").addEventListener("click", () => {
  turbo = !turbo;
  sound.unlock();
  sound.click(0.25);
  pc?.turbo(turbo);
  describe();
});
$("phosphor").addEventListener("click", () => {
  sound.unlock();
  sound.click(0.15);
  setPhosphor(NAMES[(NAMES.indexOf(phosphor) + 1) % NAMES.length]);
});
for (const button of document.querySelectorAll("[data-drive]")) {
  button.addEventListener("click", () => eject(Number(button.dataset.drive)));
}
$("volume").value = sound.volume;
$("volume").addEventListener("input", (e) => {
  sound.unlock();
  sound.set({ volume: Number(e.target.value), muted: false });
  store.set("bleedos.volume", e.target.value);
  store.set("bleedos.muted", "0");
  describe();
});
$("mute").addEventListener("click", () => {
  sound.unlock();
  sound.set({ muted: !sound.muted });
  store.set("bleedos.muted", sound.muted ? "1" : "0");
  describe();
});
for (const button of document.querySelectorAll("[data-language]")) {
  if (!LANGUAGES.includes(button.dataset.language)) throw new Error("unknown language");
  button.addEventListener("click", () => setLanguage(button.dataset.language, { save: true }));
}
$("help-open").addEventListener("click", () => {
  fillHelp($("help-list"));
  $("help").showModal();
});
let erasing = 0;
$("erase").addEventListener("click", async () => {
  clearTimeout(erasing);
  if ($("erase").dataset.t === "help.erase") {
    $("erase").textContent = t(($("erase").dataset.t = "help.erase_sure"));
    erasing = setTimeout(() => ($("erase").textContent = t(($("erase").dataset.t = "help.erase"))), 5000);
    return;
  }
  await forgetAll();
  location.reload();
});
$("about-open").addEventListener("click", () => $("about").showModal());
$("about-credits").append(...[...document.querySelector(".credits").children].map((e) => e.cloneNode(true)));
for (const dialog of document.querySelectorAll("dialog")) {
  // A click outside closes it.
  dialog.addEventListener("mousedown", (e) => e.target === dialog && dialog.close());
}
addEventListener("languagechanged", () => {
  drawBox();
  drawNote();
  nameFolder();
  describe();
  if (badDisk) showBadDisk();
  else if (mapOpen) showLive();
});
addEventListener("hashchange", () => location.reload());
new ResizeObserver(drawBox).observe(scene);

function showBadDisk() {
  const page = errorPage(badDisk);
  live = page;
  showLive();
  screen.setPower(true);
  scene.classList.add("on");
  $("announcer").textContent = rowsOf(page).filter(Boolean).slice(0, 3).join("\n");
}

/** Turns the PC on with the program of the link, in a hurry until the disk has been read. */
let loading = 0;
async function startPlay() {
  const disk = shelf.find((item) => item.id === play.disk);
  disk.image = (await kept(disk.id)) ?? (await pc.buildLibrary(disk));
  disk.told = true;
  helpTold = true;
  drives[1] = disk;
  pc.insert(1, disk.image);
  document.title = `${play.name} · BleeDOS`;
  loading = performance.now();
  pc.turbo(true);
  power(true, { fast: true });
  hint("hint.play", 0, { program: play.name });
  const watch = setInterval(() => {
    if (performance.now() - loading < 900) return;
    clearInterval(watch);
    loading = 0;
    pc.turbo(turbo);
    hint(null);
  }, 100);
  // The browser gives sound only after a key or a click.
  const wake = () => {
    sound.unlock();
    if (pc.on) sound.fan(true);
  };
  addEventListener("pointerdown", wake, { once: true });
  addEventListener("keydown", wake, { once: true });
}

// Start

setPhosphor(phosphor);
drawNote();
nameFolder();
if (badDisk) showBadDisk();

try {
  [pc] = await Promise.all([Pc.load(), openKept()]);
  const plan = [
    { id: "system", key: "disks.system", color: "cream", printed: true, kind: "system" },
    { id: "blank", key: "disks.blank", color: "blue", kind: "blank" },
  ];
  if (card) plan.unshift({ id: "card", label: card.label.trim(), color: card.color, kind: "card" });
  const about = [
    t("batch.where"), t("batch.dos"), t("batch.blood"), "",
    t("batch.send"), "https://felipebossolani.github.io/bleedos", "",
    `${t("credits.author")}   @felipebossolani`,
  ];
  for (const disk of plan) {
    // With a program in the link, DOS starts it: that disk is made for the occasion.
    if (play && disk.kind === "system") Object.assign(disk, { passing: true, command: play.command });
    disk.image = (!disk.passing && (await kept(disk.id))) || (await pc.build(disk.kind, { card, about, help: helpLines(), command: disk.command }));
    addDisk(disk);
  }
  pc.listen("frame", ({ cells, card: registers, cursor, waiting }) => {
    live = { cells, card: registers, cursor };
    showLive();
    readScreen(waiting);
    if (waiting) tellCommand();
    if (waiting && !card && !helpTold && !drives[1] && atPrompt()) {
      helpTold = true;
      hint("hint.help", 9000);
    }
    if (card && !cardRead && waiting && drives[0]?.id === "card" && /^A>$/.test(rowsOf(live).findLast((r) => r) ?? "")) {
      cardRead = true;
      drawNote();
    }
  });
  pc.listen("map", (data) => {
    mapData = data;
    if (mapOpen) showLive();
  });
  pc.listen("events", ({ events, now }) => {
    sound.play(events, now);
    for (const { kind, a, b } of events) {
      if (kind === EVENT.DISK) {
        lightDrive(a & 1, b);
        if (a & 0x100) keepSoon(a & 1);
        if (loading) loading = performance.now();
      }
      if (kind === EVENT.BOOT && a === 3 && booting) {
        booting = false;
        hint(null);
      }
    }
  });
  if (!card) {
    drives[0] = disks[0];
    pc.insert(0, disks[0].image);
    if (!badDisk && !play) hint("hint.power", 0);
  }
  if (play) await startPlay();
  drawBox();
  drawNote();
  describe();
  root.dataset.ready = "true";
} catch (error) {
  console.error(error);
  hint("machine.failed", 0);
}
