// The color card: programs draw through the BIOS, and the dots end where a real card keeps them.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { HEIGHT, WIDTH, columnsOf, isGraphics, paint } from "../web/js/picture.js";
import { rowsOf } from "../web/js/text-screen.js";
import { bootedPc } from "./pc.mjs";

const font = new Uint8Array(4096).fill(0xff);

function assemble(source) {
  const folder = mkdtempSync(join(tmpdir(), "bleedos-"));
  try {
    writeFileSync(join(folder, "a.asm"), `bits 16\norg 0x100\n${source}\nmov ah,0\nint 0x16\nint 0x20\n`);
    execFileSync("nasm", ["-f", "bin", "-o", join(folder, "a.com"), join(folder, "a.asm")]);
    return new Uint8Array(readFileSync(join(folder, "a.com")));
  } finally {
    rmSync(folder, { recursive: true });
  }
}

/** Runs a small program from drive B and stops when it waits for a key. */
async function run(source) {
  const pc = await bootedPc({ speed: 4 });
  pc.core.insertDisk(1);
  pc.core.formatDisk(1);
  pc.core.addFile(1, "A.COM", assemble(source));
  for (const c of "B:A") pc.press(c);
  pc.press("Enter");
  return pc;
}
const bios = (...registers) => registers.map(([r, v]) => `mov ${r},${v}`).join("\n") + "\nint 0x10\n";

test("Should_KeepEachDotInItsPlace_When_DrawingIn320x200", async () => {
  const pc = await run(bios(["ax", 4]) + bios(["ax", 0x0c02], ["cx", 5], ["dx", 3]) + bios(["ax", 0x0c03], ["cx", 319], ["dx", 199])
    + bios(["ax", 0x0d00], ["cx", 5], ["dx", 3]) + "mov [0x80],al");
  const { cells, card } = pc.core.picture();
  assert.ok(isGraphics(card));
  assert.equal(cells[0x2000 + 80 + 1], 0b00100000);
  assert.equal(cells[0x2000 + 99 * 80 + 79], 0b00000011);
  assert.equal(cells.reduce((n, b) => n + (b ? 1 : 0), 0), 2);
  const pixels = new Uint8Array(WIDTH * HEIGHT);
  paint(pixels, { cells, card }, font);
  assert.ok(pixels[6 * WIDTH + 10] > 0 && pixels[7 * WIDTH + 11] > 0);
  assert.equal(pixels.reduce((n, p) => n + (p ? 1 : 0), 0), 8);
});

test("Should_ReadBackTheLetter_When_ItWasDrawnWithDots", async () => {
  for (const mode of [4, 6]) {
    const pc = await run(bios(["ax", mode]) + bios(["ax", 0x0e00 + 65], ["bx", 3]) + bios(["ax", 0x0200], ["bx", 0], ["dx", 0]) + bios(["ax", 0x0800], ["bx", 0])
      + "push ax\n" + bios(["ax", 3]) + "pop dx\nmov ah,2\nint 0x21");
    assert.match(pc.screen(), /^A/, `mode ${mode}`);
  }
});

test("Should_ScrollTheDots_When_TextPassesTheLastLine", async () => {
  const pc = await run(bios(["ax", 6]) + bios(["ax", 0x0200], ["bx", 0], ["dx", 0x1800]) + bios(["ax", 0x0edb], ["bx", 1]) + bios(["ax", 0x0e0a], ["bx", 1]));
  const { cells } = pc.core.picture();
  assert.equal(cells[23 * 4 * 80], 0xff);
  assert.equal(cells[24 * 4 * 80], 0);
});

test("Should_ShowFortyColumns_When_AProgramAsksForThem", async () => {
  const pc = await run(bios(["ax", 1]) + "mov cx,45\nmore: mov ax,0x0e78\nint 0x10\nloop more\n");
  const page = pc.core.picture();
  assert.equal(columnsOf(page.card), 40);
  assert.deepEqual(rowsOf(page).slice(0, 2), ["x".repeat(40), "xxxxx"]);
});

test("Should_ComeBackToText_When_TheProgramSetsMode3", async () => {
  const pc = await run(bios(["ax", 4]) + bios(["ax", 3]) + "mov ax,0x0e41\nint 0x10");
  assert.equal(pc.screen(), "A");
  pc.press("Enter");
  assert.match(pc.screen(), /A>$/);
});
