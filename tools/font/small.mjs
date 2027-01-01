// The 8x8 letters that the card draws in graphics modes, in code page 850 order: 256 glyphs of 8 bytes.
// From third_party/font8x8, in the public domain. What it lacks is squeezed from our own 8x16 font.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { decode850 } from "../../web/js/codepage.js";
import { buildFont } from "./build.mjs";

const SHEETS = join(dirname(fileURLToPath(import.meta.url)), "../../third_party/font8x8");
const FIRST = { basic: 0x0, ext_latin: 0xa0, box: 0x2500, block: 0x2580 };
const mirror = (byte) => Number.parseInt(byte.toString(2).padStart(8, "0").split("").reverse().join(""), 2);

export function buildSmallFont() {
  const glyphs = new Map();
  for (const [name, first] of Object.entries(FIRST)) {
    const rows = [...readFileSync(join(SHEETS, `font8x8_${name}.h`), "utf8").matchAll(/\{((?:\s*0x[0-9A-Fa-f]{2},?){8})\s*\}/g)];
    rows.forEach(([, bytes], i) => glyphs.set(first + i, bytes.match(/0x../g).map((b) => mirror(Number(b)))));
  }
  const big = buildFont();
  const out = new Uint8Array(2048);
  [...decode850(Uint8Array.from({ length: 256 }, (_, i) => i))].forEach((character, code) => {
    const point = character.codePointAt(0);
    const known = code >= 32 && point !== 127 && glyphs.get(point);
    for (let y = 0; y < 8; y++) out[code * 8 + y] = known ? known[y] : big[code * 16 + y * 2] | big[code * 16 + y * 2 + 1];
  });
  return out;
}
