// Runs the PC away from the page, so typing and drawing never wait for it.
import { Core } from "./core.js";
import { buildBlankDisk, buildCardDisk, buildLibraryDisk, buildSystemDisk } from "./disks.js";

const CYCLES_PER_MS = 4772.727;
const FRAME = 16;
const TICK = 55;
const MAX_CATCH_UP = 120;
const TURBO_MAX = 250;

let core;
/** A second machine, never turned on: disks are built there while the PC runs. */
let bench;
let dos;
let on = false;
let turbo = false;
let speed = 1;
let last = 0;
let timer = 0;
let mapOpen = false;
let mapAt = 0;
let sent = new Uint8Array(0);
let sentCard = -1;
let sentCursor = -1;
let sentWaiting = false;

const post = (type, data = {}, transfer = []) => self.postMessage({ type, ...data }, transfer);

function sendFrame() {
  const { cells, card } = core.picture();
  const cursor = core.cursor();
  const cursorKey = cursor.offset | (cursor.start << 16) | (cursor.end << 24);
  const waiting = core.waiting();
  let changed = cursorKey !== sentCursor || waiting !== sentWaiting || card !== sentCard;
  for (let i = 0; !changed && i < cells.length; i++) changed = cells[i] !== sent[i];
  if (!changed) return;
  sent = cells.slice();
  sentCard = card;
  sentCursor = cursorKey;
  sentWaiting = waiting;
  const copy = cells.slice();
  post("frame", { cells: copy, card, cursor, waiting }, [copy.buffer]);
}

/** Turbo goes as fast as this computer allows, with room to spare. */
function tuneTurbo(elapsed, spent, busyShare) {
  if (busyShare < 0.3) return;
  const load = spent / elapsed;
  let next = speed;
  if (load > 0.6) next = Math.max(8, Math.floor(speed * 0.7));
  else if (load < 0.3) next = Math.min(TURBO_MAX, Math.ceil(speed * 1.2));
  if (next !== speed) core.setSpeed((speed = next));
}

function step() {
  timer = 0;
  if (!on) return;
  const now = performance.now();
  const elapsed = Math.min(now - last, MAX_CATCH_UP);
  last = now;
  const budget = Math.floor(elapsed * CYCLES_PER_MS * speed);
  const busy = budget > 0 ? core.run(budget) : 0;
  if (turbo && elapsed > 4) tuneTurbo(elapsed, performance.now() - now, busy / budget);

  const events = core.events();
  if (events.length) post("events", { events, now: core.time() });
  sendFrame();
  if (mapOpen && now - mapAt > 100) {
    mapAt = now;
    const { blocks, free } = core.memoryMap();
    post("map", { blocks, free }, [blocks.buffer]);
  }
  schedule();
}

function schedule() {
  // At the prompt there is nothing to do between two timer ticks.
  const pause = core.waiting() ? TICK : FRAME;
  timer ||= setTimeout(step, Math.max(0, pause - (performance.now() - last)));
}

function wake() {
  clearTimeout(timer);
  timer = 0;
  if (on) step();
}

const handlers = {
  async init({ wasm, files }) {
    [core, bench] = await Promise.all([Core.create(wasm), Core.create(wasm)]);
    dos = files;
    post("ready");
  },
  build({ id, kind, card, about, help, command, files, batch, date }) {
    const image = kind === "card" ? buildCardDisk(bench, dos, card, date)
      : kind === "blank" ? buildBlankDisk(bench)
      : kind === "library" ? buildLibraryDisk(bench, files, batch, date)
      : buildSystemDisk(bench, dos, date, about, help, command);
    post("built", { id, image }, [image.buffer]);
  },
  power({ value, date, fast }) {
    clearTimeout(timer);
    timer = 0;
    on = value;
    if (on) {
      core.setSpeed(speed);
      core.powerOn(date, { fast });
      last = performance.now();
      schedule();
    } else {
      core.screen().fill(0);
    }
    sentCursor = -1;
    if (on) sendFrame();
  },
  key({ code }) {
    if (!on) return;
    core.key(code);
    if (core.waiting()) wake();
  },
  insert({ drive, image }) {
    core.insertDisk(drive, image);
  },
  eject({ id, drive }) {
    const image = core.ejectDisk(drive);
    post("ejected", { id, drive, image }, [image.buffer]);
  },
  copy({ id, drive }) {
    const image = core.disk(drive).slice();
    post("copied", { id, image }, [image.buffer]);
  },
  turbo({ value }) {
    turbo = value;
    speed = turbo ? 60 : 1;
    core.setSpeed(speed);
  },
  skip() {
    core.skipBoot();
    wake();
  },
  map({ value }) {
    mapOpen = value;
    mapAt = 0;
    if (mapOpen) core.memoryMap();
  },
};

self.onmessage = async ({ data }) => {
  try {
    await handlers[data.type](data);
  } catch (error) {
    post("error", { message: String(error?.stack ?? error) });
  }
};
