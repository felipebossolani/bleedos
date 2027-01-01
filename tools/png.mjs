// A picture of the 80x25 text screen, as a PNG with 256 shades of green.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { shades } from "../web/js/screen.js";
import { ROOT } from "./build.mjs";

const font = readFileSync(join(ROOT, "dist/font.bin"));
const [WIDTH, HEIGHT] = [640, 400];
const [GLASS, TEXT, BRIGHT] = [[11, 18, 13], [71, 215, 102], [168, 255, 184]];
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const PALETTE = Buffer.from(Array.from({ length: 256 }, (_, i) => (i < 208 ? mix(GLASS, TEXT, i / 208) : mix(TEXT, BRIGHT, (i - 208) / 47))).flat());

/** From the glass to a full bright dot. */
export function png(cells) {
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
