// Turns browser keys into what a PC keyboard would send: scan code and character.
import { code850 } from "./codepage.js";

const NAMED = {
  Enter: [0x1c, 13],
  Escape: [0x01, 27],
  Backspace: [0x0e, 8],
  Tab: [0x0f, 9],
  Insert: [0x52, 0],
  Delete: [0x53, 0],
  Home: [0x47, 0],
  End: [0x4f, 0],
  PageUp: [0x49, 0],
  PageDown: [0x51, 0],
  ArrowUp: [0x48, 0],
  ArrowDown: [0x50, 0],
  ArrowLeft: [0x4b, 0],
  ArrowRight: [0x4d, 0],
  Control: [0x1d, 0],
  Shift: [0x2a, 0],
  Alt: [0x38, 0],
};
for (let i = 1; i <= 10; i++) NAMED[`F${i}`] = [0x3a + i, 0];

const ROWS = [
  [0x02, "1234567890-="],
  [0x02, "!@#$%^&*()_+"],
  [0x10, "qwertyuiop[]"],
  [0x10, "QWERTYUIOP{}"],
  [0x1e, "asdfghjkl;'`"],
  [0x1e, 'ASDFGHJKL:"~'],
  [0x2b, "\\zxcvbnm,./"],
  [0x2b, "|ZXCVBNM<>?"],
  [0x39, " "],
];
const SCAN = new Map();
for (const [first, characters] of ROWS) {
  [...characters].forEach((c, i) => SCAN.set(c, first + i));
}

const SHIFT = 0x02;
const CONTROL = 0x04;
const ALT = 0x08;

const pack = (scan, character, state) => (state << 16) | (scan << 8) | character;

/** Added to a packed key when the finger leaves it. */
export const RELEASED = 1 << 24;

/** Returns the packed key, or null when a PC of the time had no such key. */
export function keyFor(name, { ctrl = false, shift = false, alt = false } = {}) {
  const state = (shift ? SHIFT : 0) | (ctrl ? CONTROL : 0) | (alt ? ALT : 0);
  if (ctrl && !alt) {
    if (name === "Pause" || name === "Cancel") return pack(0x2e, 3, state);
    const letter = name.length === 1 ? name.toUpperCase().charCodeAt(0) : 0;
    if (letter >= 64 && letter <= 95) return pack(SCAN.get(name.toLowerCase()) ?? 0, letter - 64, state);
    if (name === "Enter") return pack(0x1c, 10, state);
  }
  if (NAMED[name]) return pack(NAMED[name][0], NAMED[name][1], state);
  if ([...name].length !== 1) return null;
  const character = code850(name);
  if (character === undefined) return null;
  // Accented letters come from Alt and the numeric pad on a US keyboard: no scan code.
  return pack(SCAN.get(name) ?? 0, character, state);
}
