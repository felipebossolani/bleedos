// The card format. Everything lives in the part of the link after "#", which
// browsers never send to a server.
//
//   #1.<base64url>
//   byte 0      phosphor (high half) and label color (low half)
//   byte 1      size of the label
//   ...         label, code page 850
//   ...         message, code page 850, lines end with 10
//   last two    CRC-16 of everything before
import { code850, decode850 } from "./codepage.js";

export const MAX_MESSAGE = 400;
export const MAX_LABEL = 24;
export const MAX_LINES = 18;
export const COLUMNS = 76;
export const PHOSPHOR_NAMES = ["green", "amber", "blood"];
export const LABEL_NAMES = ["cream", "yellow", "blue", "green", "orange", "red"];

/** Where the link of a disk points. Preview robots never see the part after "#",
 *  so each language and label color has its own page, with its own picture. */
export const diskPath = (language, color) => `disk/${language.toLowerCase()}/${color}/`;

const VERSION = "1";
const MAX_BYTES = 2 + MAX_LABEL + MAX_MESSAGE + 2;
const MAX_LINK = 2 + Math.ceil((MAX_BYTES * 4) / 3);
const NEW_LINE = 10;

export class CardError extends Error {
  /** @param {"empty"|"version"|"damaged"|"long"} reason */
  constructor(reason) {
    super(reason);
    this.reason = reason;
  }
}

const FRIENDLY = new Map(Object.entries({
  "“": '"', "”": '"', "„": '"', "‘": "'", "’": "'", "‚": ",", "–": "-", "—": "-", "―": "-", "…": "...",
  "•": "·", "\t": " ", "\u202f": " ", "\u2009": " ", "€": "EUR", "™": "(TM)", "❤": "<3", "♥": "<3", "−": "-",
  "Œ": "OE", "œ": "oe",
}));
const INVISIBLE = /[\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufe00-\ufe0f\ufeff\u00ad]/gu;
const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

/** Keeps what code page 850 can show and replaces the rest. */
export function clean(input, { lines = false } = {}) {
  const source = input.normalize("NFC").replace(/\r\n?/g, "\n");
  const parts = segmenter ? Array.from(segmenter.segment(source), (s) => s.segment) : [...source];
  let text = "";
  let replaced = false;
  for (const segment of parts) {
    const part = segment.replace(INVISIBLE, "");
    if (!part) continue;
    if (part === "\n") {
      text += lines ? "\n" : " ";
    } else if (FRIENDLY.has(part)) {
      text += FRIENDLY.get(part);
    } else if ([...part].every((c) => code850(c) !== undefined)) {
      text += part.replaceAll("\u00a0", " ");
    } else {
      text += "?";
      replaced = true;
    }
  }
  return { text, replaced };
}

/** Breaks the message in rows that fit the screen. */
export function wrap(message) {
  const rows = [];
  for (const line of message.split("\n")) {
    let row = "";
    for (let word of line.split(/(?<= )/)) {
      if ((row + word).trimEnd().length > COLUMNS && row) {
        rows.push(row.trimEnd());
        row = "";
      }
      while (word.trimEnd().length > COLUMNS) {
        rows.push(word.slice(0, COLUMNS));
        word = word.slice(COLUMNS);
      }
      row += word;
    }
    rows.push(row.trimEnd());
  }
  return rows;
}

const encode850 = (text) => Uint8Array.from([...text], (c) => (c === "\n" ? NEW_LINE : code850(c)));

/** The bytes of CARD.TXT. */
export function cardFile(message) {
  return Uint8Array.from(wrap(message).flatMap((row) => [...encode850(row), 13, 10]).concat(26));
}

function crc16(bytes) {
  let crc = 0xffff;
  for (const b of bytes) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
  }
  return crc;
}

const toBase64 = (bytes) =>
  btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");

/** `message` and `label` must come from clean(). */
export function checkCard({ message, label }) {
  if (!message.trim()) throw new CardError("empty");
  if (message.length > MAX_MESSAGE || label.length > MAX_LABEL || wrap(message).length > MAX_LINES) {
    throw new CardError("long");
  }
}

export function encodeCard({ message, label = "", color = LABEL_NAMES[0], phosphor = PHOSPHOR_NAMES[0] }) {
  checkCard({ message, label });
  const style = (Math.max(0, PHOSPHOR_NAMES.indexOf(phosphor)) << 4) | Math.max(0, LABEL_NAMES.indexOf(color));
  const body = [style, label.length, ...encode850(label), ...encode850(message)];
  const crc = crc16(body);
  return `${VERSION}.${toBase64([...body, crc >> 8, crc & 0xff])}`;
}

/** Reads a link. Returns null when it carries no card; throws CardError when it is bad. */
export function decodeCard(fragment) {
  const code = fragment.replace(/^#/, "");
  if (!code) return null;
  const match = /^(\d{1,4})\.(.*)$/s.exec(code);
  if (!match) throw new CardError("damaged");
  if (match[1] !== VERSION) throw new CardError("version");
  if (code.length > MAX_LINK) throw new CardError("long");
  if (!/^[A-Za-z0-9_-]+$/.test(match[2])) throw new CardError("damaged");

  let bytes;
  try {
    bytes = Uint8Array.from(atob(match[2].replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
  } catch {
    throw new CardError("damaged");
  }
  if (bytes.length < 5) throw new CardError("damaged");
  const body = bytes.subarray(0, -2);
  if (crc16(body) !== ((bytes.at(-2) << 8) | bytes.at(-1))) throw new CardError("damaged");

  const phosphor = PHOSPHOR_NAMES[body[0] >> 4];
  const color = LABEL_NAMES[body[0] & 15];
  const size = body[1];
  const label = body.subarray(2, 2 + size);
  const message = body.subarray(2 + size);
  // Anyone can write a link by hand, so a valid checksum proves nothing.
  const printable = (b) => b >= 32 && b !== 127 && b !== 255;
  if (!phosphor || !color || label.length !== size || !label.every(printable)) throw new CardError("damaged");
  if (!message.every((b) => b === NEW_LINE || printable(b))) throw new CardError("damaged");
  const card = {
    label: decode850(label),
    message: Array.from(message, (b) => (b === NEW_LINE ? "\n" : decode850([b]))).join(""),
    color,
    phosphor,
  };
  checkCard(card);
  return card;
}
