// Takes the screenshots of the catalog: node tools/catalog.mjs
// Each program runs on the real DOS in the emulator. The pictures are in git.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { bootedPc, CLOCK } from "../tests/pc.mjs";
import { Core } from "../web/js/core.js";
import { buildLibraryDisk } from "../web/js/disks.js";
import { keyFor } from "../web/js/keys.js";
import { LIBRARY } from "../web/js/library.js";
import { shades } from "../web/js/screen.js";
import { ROOT } from "./build.mjs";

/** What to do on each disk: a line to type, or keys to press one by one. */
const SCRIPTS = {
  zork1: [["ZORK1", 15], ["open mailbox", 3], ["read leaflet", 3]],
  zork2: [["ZORK2", 15], ["take lamp", 3], ["turn on lamp", 3], ["south", 3]],
  zork3: [["ZORK3", 15], ["take lamp", 3], ["turn on lamp", 3], ["south", 3]],
  kroz: [["KINGDOM", 5], [["c", "f", "n", "n", " ", " ", " ", " "], 4]],
  zzt: [["ZZT", 10], [["k", "c", "Escape"], 4], [["p", " "], 4]],
  rogue: [["ELIZA", 4], ["Hello", 3], ["I am stuck in 1985", 3], ["My computer has no mouse", 3]],
  small: [["2048", 6], [["Enter", ..."awsdawdawsaswaadswasawdswasdwasawsdwasda"], 1]],
  "7iles": [["SOKOBAN", 3], ["1", 3], [["ArrowUp", "ArrowUp"], 1]],
  space: [["GWBASIC MENU", 6], ["1", 25], ["", 3], ["SRS", 5], ["LRS", 4]],
  casino: [["GWBASIC MENU", 6], ["2", 6], ["10", 4]],
  sports: [["GWBASIC MENU", 6], ["1", 6], ["6", 3], ["YALE", 4], ["1", 4], ["2", 4]],
  board: [["GWBASIC MENU", 6], ["1", 6]],
  empires: [["GWBASIC MENU", 6], ["1", 8], ["0", 3], ["10", 3]],
  oddities: [["GWBASIC MENU", 6], ["1", 6], ["18,9", 12]],
  masm: [["BUILD HELLO", 30], ["HELLO", 2]],
  gwbasic: [["GWBASIC", 4], ["10 FOR I=1 TO 12", 1], ["20 PRINT TAB(20+15*SIN(I/2));\"BLEEDOS\"", 1], ["30 NEXT", 1], ["LIST", 1], ["RUN", 2]],
  tools: [["TINYASM -f bin HELLO.ASM -o HELLO.COM", 8], ["UHEX HELLO.ASM", 3]],
};

const font = readFileSync(join(ROOT, "dist/font.bin"));
const wasm = readFileSync(join(ROOT, "dist/bleedos.wasm"));
const [WIDTH, HEIGHT] = [640, 400];
const [GLASS, TEXT, BRIGHT] = [[11, 18, 13], [71, 215, 102], [168, 255, 184]];
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const PALETTE = Buffer.from(Array.from({ length: 256 }, (_, i) => (i < 208 ? mix(GLASS, TEXT, i / 208) : mix(TEXT, BRIGHT, (i - 208) / 47))).flat());

/** A PNG with 256 shades of green, from the glass to a full bright dot. */
function png(cells) {
  const rows = Buffer.alloc(HEIGHT * (1 + WIDTH));
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const cell = (((y / 16) | 0) * 80 + ((x / 8) | 0)) * 2;
      const [ink, paper] = shades(cells[cell + 1]);
      rows[y * (1 + WIDTH) + 1 + x] = font[cells[cell] * 16 + (y % 16)] & (0x80 >> (x % 8)) ? ink : paper;
    }
  }
  const chunk = (name, data) => {
    const body = Buffer.concat([Buffer.from(name), data]);
    const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
    size.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc(body));
    return Buffer.concat([size, body, sum]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(WIDTH, 0);
  head.writeUInt32BE(HEIGHT, 4);
  head.set([8, 3], 8);
  return Buffer.concat([
    Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), chunk("IHDR", head),
    chunk("PLTE", PALETTE), chunk("IDAT", deflateSync(rows, { level: 9 })), chunk("IEND", Buffer.alloc(0)),
  ]);
}

function crc(bytes) {
  let c = ~0;
  for (const byte of bytes) {
    c ^= byte;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return ~c >>> 0;
}

mkdirSync(join(ROOT, "web/img/catalog"), { recursive: true });
for (const item of LIBRARY) {
  const files = Object.fromEntries(item.files.map((f) => [f.split("/").pop(), new Uint8Array(readFileSync(join(ROOT, "third_party/library", f)))]));
  const pc = await bootedPc({ speed: 4 });
  pc.core.insertDisk(1, buildLibraryDisk(await Core.create(wasm), files, item.batch, CLOCK));
  pc.type("B:\nCLS\n");
  for (const [keys, seconds] of SCRIPTS[item.id]) {
    const line = typeof keys === "string";
    for (const key of keys) {
      if (!pc.core.key(keyFor(key))) throw new Error(`${item.id}: no key ${key}`);
      pc.runFor(line ? 0.1 : seconds);
    }
    if (line) pc.core.key(keyFor("Enter"));
    pc.runFor(seconds);
  }
  const picture = png(pc.core.screen());
  writeFileSync(join(ROOT, `web/img/catalog/${item.id}.png`), picture);
  console.log(`${item.id}: ${picture.length} bytes`);
}
