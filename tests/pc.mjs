// A PC for the tests: same disk, same clock and same keys give the same screen.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../tools/build.mjs";
import { Core } from "../web/js/core.js";
import { CARD_PROGRAM, DOS_FILES, buildCardDisk, buildSystemDisk } from "../web/js/disks.js";
import { decode850 } from "../web/js/codepage.js";
import { keyFor } from "../web/js/keys.js";

export const CLOCK = new Date(1985, 6, 13, 12, 0, 0);
export const ABOUT = ["Até já, coração!", "", "https://example.com/x"];
export const HELP = ["COMMANDS", "", "DIR    Lists the files"];
const SLICE = 47727; // 10 ms at 4.77 MHz

const wasm = readFileSync(join(ROOT, "dist/bleedos.wasm"));
export const dosFiles = Object.fromEntries(
  DOS_FILES.map((name) => [name, new Uint8Array(readFileSync(join(ROOT, "third_party/msdos", name)))]),
);

const programs = { ...dosFiles, [CARD_PROGRAM]: new Uint8Array(readFileSync(join(ROOT, "dist", CARD_PROGRAM))) };

export class Pc {
  static async create() {
    const pc = new Pc();
    pc.core = await Core.create(wasm);
    pc.core.insertDisk(0, buildSystemDisk(pc.core, dosFiles, CLOCK, ABOUT, HELP));
    return pc;
  }

  static async withCard(card) {
    const pc = await Pc.create();
    pc.core.insertDisk(0, buildCardDisk(pc.core, programs, card, CLOCK));
    return pc;
  }

  powerOn({ fast = true, speed = 1 } = {}) {
    this.core.setSpeed(speed);
    this.speed = speed;
    this.core.powerOn(CLOCK, { fast });
    return this;
  }

  /** Runs until the PC waits for a key. Returns emulated seconds. */
  settle(limit = 60) {
    const start = this.core.time();
    const waits = this.core.keyWaits();
    for (let i = 0; i < limit * 100; i++) {
      this.core.run(SLICE * this.speed);
      if (this.core.waiting() && this.core.keyWaits() > waits) return (this.core.time() - start) / 1193182;
    }
    throw new Error(`the PC never stopped:\n${this.screen()}`);
  }

  /** Runs for some emulated seconds. */
  runFor(seconds) {
    for (let i = 0; i < seconds * 100; i++) this.core.run(SLICE * this.speed);
    return this;
  }

  press(name) {
    if (!this.core.key(keyFor(name))) throw new Error("keyboard queue is full");
    this.settle();
    return this;
  }

  type(text) {
    for (const c of text) this.press(c === "\n" ? "Enter" : c);
    return this;
  }

  /** Types a command, runs it and returns only what it printed. */
  command(line) {
    this.press("Enter");
    this.core.screen().fill(0);
    this.type(`${line}\n`);
    return this.lines();
  }

  lines() {
    const cells = this.core.screen();
    const rows = [];
    for (let y = 0; y < 25; y++) {
      const row = [];
      for (let x = 0; x < 80; x++) row.push(cells[(y * 80 + x) * 2]);
      rows.push(decode850(row).replace(/\0/g, " ").trimEnd());
    }
    return rows;
  }

  screen() {
    return this.lines().join("\n").trimEnd();
  }
}

/** Boots the system disk and answers the date and time questions. */
export async function bootedPc(options) {
  const pc = await Pc.create();
  pc.powerOn(options);
  pc.settle();
  pc.press("Enter").press("Enter");
  return pc;
}
