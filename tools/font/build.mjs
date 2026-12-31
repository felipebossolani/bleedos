// Turns glyphs.txt into 256 glyphs of 16 bytes, in code page 850 order.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { decode850 } from "../../web/js/codepage.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const FIRST_ROW = 2;

function readSheets() {
  const glyphs = new Map();
  let names = null;
  let row = 0;
  for (const line of readFileSync(join(HERE, "glyphs.txt"), "utf8").split("\n")) {
    if (line.startsWith("@ ")) {
      names = line.slice(2).split(" ");
      row = FIRST_ROW;
      for (const name of names) glyphs.set(name, new Uint8Array(16));
    } else if (names && /^[.#]/.test(line)) {
      line.split(" ").forEach((cell, i) => {
        if (cell.length !== 8) throw new Error(`bad cell in ${names[i]}: ${line}`);
        glyphs.get(names[i])[row] = Number.parseInt(cell.replaceAll(".", "0").replaceAll("#", "1"), 2);
      });
      row++;
    } else if (line === "") {
      names = null;
    }
  }
  return glyphs;
}

const bits = (...rows) => rows.map((r) => Number.parseInt(r.replaceAll(".", "0").replaceAll("#", "1"), 2));

const ACCENTS = {
  "\u0301": bits("....##..", "...##..."),
  "\u0300": bits("..##....", "...##..."),
  "\u0302": bits("..###...", ".##.##.."),
  "\u0303": bits(".###.##.", "##.###.."),
  "\u0308": bits(".##.##..", ".##.##.."),
  "\u030a": bits("..###...", "..#.#...", "..###..."),
};
const CEDILLA = bits("...##...", "....##..", "..###...");

/** Capitals lose two rows to make room for the accent. */
function shorten(glyph) {
  const rows = [...glyph.slice(2, 12)];
  const kept = rows.filter((_, i) => i !== 3 && i !== 7);
  const out = new Uint8Array(16);
  out.set(kept, 4);
  return out;
}

function compose(character, glyphs) {
  const [base, mark] = character.normalize("NFD");
  const capital = base >= "A" && base <= "Z";
  if (mark === "\u0327") {
    const out = glyphs.get(base).slice();
    CEDILLA.forEach((r, i) => (out[12 + i] = r));
    return out;
  }
  const accent = ACCENTS[mark];
  if (!accent) return null;
  const source = base === "i" ? glyphs.get("ı") : glyphs.get(base);
  const out = capital ? shorten(source) : source.slice();
  const last = capital ? 2 : 3;
  accent.forEach((r, i) => (out[last - accent.length + 1 + i] = r));
  return out;
}

const LINES = {
  // up, down, left, right
  "│": "1100", "┤": "1110", "┐": "0110", "└": "1001", "┴": "1011", "┬": "0111",
  "├": "1101", "─": "0011", "┼": "1111", "┘": "1010", "┌": "0101",
  "║": "1100", "╣": "1110", "╗": "0110", "╚": "1001", "╩": "1011", "╦": "0111",
  "╠": "1101", "═": "0011", "╬": "1111", "╝": "1010", "╔": "0101",
};

function line(character) {
  const arms = LINES[character];
  if (!arms) return null;
  const [up, down, left, right] = [...arms].map(Number);
  const double = "║╣╗╚╩╦╠═╬╝╔".includes(character);
  const on = (x, y) =>
    (x === 4 && y === 7) || (x === 4 && ((up && y < 7) || (down && y > 7))) || (y === 7 && ((left && x < 4) || (right && x > 4)));
  const out = new Uint8Array(16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 8; x++) {
      let lit = false;
      if (double) {
        // Walls around an empty path.
        for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) lit ||= on(clampArm(x + dx, 8), clampArm(y + dy, 16));
        lit &&= !on(x, y);
      } else {
        lit = on(x, y) || (x === 3 && on(4, y) && (y !== 7 || left || up || down));
      }
      if (lit) out[y] |= 0x80 >> x;
    }
  }
  return out;
}

const clampArm = (v, size) => Math.max(0, Math.min(size - 1, v));

function block(character) {
  const fill = (f) => Uint8Array.from({ length: 16 }, (_, y) => f(y));
  switch (character) {
    case "█": return fill(() => 0xff);
    case "▄": return fill((y) => (y >= 8 ? 0xff : 0));
    case "▀": return fill((y) => (y < 8 ? 0xff : 0));
    case "░": return fill((y) => (y % 2 ? 0x22 : 0x88));
    case "▒": return fill((y) => (y % 2 ? 0x55 : 0xaa));
    case "▓": return fill((y) => (y % 2 ? 0xdd : 0x77));
    case "■": return fill((y) => (y >= 5 && y <= 11 ? 0x7e : 0));
    case "\0": case " ": case "\u00a0": return fill(() => 0);
    default: return null;
  }
}

export function buildFont() {
  const glyphs = readSheets();
  glyphs.set("\u00ad", glyphs.get("-"));
  const font = new Uint8Array(256 * 16);
  const missing = [];
  [...decode850(Array.from({ length: 256 }, (_, i) => i))].forEach((c, code) => {
    const glyph = glyphs.get(c) ?? block(c) ?? line(c) ?? compose(c, glyphs);
    if (glyph) font.set(glyph, code * 16);
    else missing.push(c);
  });
  if (missing.length) throw new Error(`no glyph for: ${missing.join(" ")}`);
  return font;
}

/** For the terminal: node tools/font/build.mjs "text" */
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const font = buildFont();
  const wanted = process.argv[2];
  const all = decode850(Array.from({ length: 256 }, (_, i) => i));
  for (let y = 0; y < 16; y++) {
    console.log([...wanted].map((c) => font[all.indexOf(c) * 16 + y].toString(2).padStart(8, "0")).join("")
      .replaceAll("0", " ").replaceAll("1", "█"));
  }
}
