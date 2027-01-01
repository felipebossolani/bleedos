// Text pages that JavaScript draws on the CRT: the memory map and disk errors.
import { code850, decode850 } from "./codepage.js";
import { t } from "./i18n.js";
import { TEXT_CARD, columnsOf, isGraphics } from "./picture.js";

export const COLUMNS = 80;
const NORMAL = 7;
const BRIGHT = 15;
const INVERSE = 0x70;

export class Page {
  constructor() {
    this.cells = new Uint8Array(4000);
    for (let i = 0; i < 4000; i += 2) {
      this.cells[i] = 32;
      this.cells[i + 1] = NORMAL;
    }
  }

  put(x, y, code, attribute = NORMAL) {
    const at = (y * COLUMNS + x) * 2;
    this.cells[at] = code;
    this.cells[at + 1] = attribute;
  }

  write(x, y, text, attribute = NORMAL) {
    [...text].forEach((c, i) => {
      if (x + i < COLUMNS) this.put(x + i, y, code850(c) ?? 63, attribute);
    });
  }

  frame(x0, y0, x1, y1) {
    for (let x = x0 + 1; x < x1; x++) for (const y of [y0, y1]) this.put(x, y, 0xcd);
    for (let y = y0 + 1; y < y1; y++) for (const x of [x0, x1]) this.put(x, y, 0xba);
    this.put(x0, y0, 0xc9);
    this.put(x1, y0, 0xbb);
    this.put(x0, y1, 0xc8);
    this.put(x1, y1, 0xbc);
  }
}

const CHANGED = 0x80;
const KINDS = [
  ["map.free", 0xb0],
  ["map.vectors", 0x08],
  ["map.drivers", 0xb1],
  ["map.kernel", 0xdb],
  ["map.command", 0xb2],
  ["map.program", 0xfe],
];
const LEFT = 8;
const TOP = 3;

/** `live` is the DOS screen: its current line is shown at the bottom. */
export function memoryMapPage(blocks, free, { cells: live, card = TEXT_CARD, cursor }) {
  const page = new Page();
  page.frame(0, 0, 79, 24);
  const title = ` BleeDOS  ${t("map.title")} `;
  page.write((COLUMNS - title.length) >> 1, 0, title, INVERSE);
  for (let row = 0; row < 10; row++) {
    page.write(2, TOP + row, `${row}000h`);
    for (let i = 0; i < 64; i++) {
      const block = blocks[row * 64 + i];
      const [, glyph] = KINDS[block & 0x7f] ?? KINDS[0];
      page.put(LEFT + i, TOP + row, glyph, block & CHANGED ? INVERSE : (block & 0x7f) ? BRIGHT : NORMAL);
    }
    page.write(74, TOP + row, `${(row + 1) * 64}K`);
  }
  KINDS.forEach(([key, glyph], i) => {
    const x = LEFT + (i % 3) * 23;
    const y = 15 + Math.floor(i / 3);
    page.put(x, y, glyph, i ? BRIGHT : NORMAL);
    page.write(x + 2, y, t(key));
  });
  page.put(LEFT, 17, 0xb1, INVERSE);
  page.write(LEFT + 2, 17, t("map.changed"));
  page.write(LEFT + 23, 17, t("map.block"));
  page.write(LEFT, 19, t("map.largest", { size: Math.floor(free / 1024) }), BRIGHT);
  page.write(LEFT, 20, t("map.close"));
  for (let x = 1; x < 79; x++) page.put(x, 21, 0xc4);
  const wide = columnsOf(card);
  const row = Math.min(24, Math.floor(cursor.offset / wide));
  // The line being typed, if there is text to show.
  for (let x = 0; x < Math.min(76, wide) && !isGraphics(card); x++) {
    page.put(2 + x, 22, live[(row * wide + x) * 2] || 32, live[(row * wide + x) * 2 + 1] || NORMAL);
  }
  const column = Math.min(75, cursor.offset % wide);
  return { cells: page.cells, cursor: { offset: 22 * COLUMNS + 2 + column, start: 6, end: 7 } };
}

/** What a bad link shows, the way DOS would say it. */
export function errorPage(reason) {
  const page = new Page();
  page.write(0, 1, t("error.title"), BRIGHT);
  page.write(0, 3, t(`error.${reason}`));
  page.write(0, 5, t("error.next"));
  page.write(0, 7, "A>");
  return { cells: page.cells, cursor: { offset: 7 * COLUMNS + 2, start: 6, end: 7 } };
}

/** The text on the screen. In graphics there is none. */
export function rowsOf({ cells, card = TEXT_CARD }) {
  if (isGraphics(card)) return Array(25).fill("");
  const wide = columnsOf(card);
  const rows = [];
  for (let y = 0; y < 25; y++) {
    const codes = [];
    for (let x = 0; x < wide; x++) codes.push(cells[(y * wide + x) * 2] || 32);
    rows.push(decode850(codes).trimEnd());
  }
  return rows;
}
