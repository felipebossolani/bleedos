// Turns the memory of the color card into 640x400 dots of light, for a screen of one color.

export const WIDTH = 640;
export const HEIGHT = 400;
/** The card as it is after turning on: text, 80 columns. */
export const TEXT_CARD = 0x3029;

/** How bright each of the 16 colors of the card looks on a screen of one color. */
const INK = [0, 120, 170, 185, 140, 155, 175, 208, 110, 190, 225, 235, 205, 215, 245, 255];
const PAPER = [0, 34, 72, 86, 46, 58, 80, 208];
/** The three colors that a graphics mode gives at once must never look the same. */
const DOTS = [0, 150, 90, 225];

const [WIDE, GRAPHICS, LIGHTED, FINE] = [1, 2, 8, 16];

export const isGraphics = (card) => (card & GRAPHICS) !== 0;
export const columnsOf = (card) => (card & WIDE ? 80 : 40);

/** The light of the text and of what is behind it, for one attribute of the card. */
export function shades(attribute) {
  const [ink, paper] = [INK[attribute & 15], PAPER[(attribute >> 4) & 7]];
  // Two colors can look the same here: the text must still be read, unless it hides on purpose.
  if (Math.abs(ink - paper) >= 60 || (attribute & 7) === ((attribute >> 4) & 7)) return [ink, paper];
  return [paper > 100 ? 40 : paper + 110, paper];
}

/** `cursor` only when it is lit. */
export function paint(pixels, { cells, card = TEXT_CARD }, font, cursor) {
  if (!(card & LIGHTED)) pixels.fill(0);
  else if (isGraphics(card)) paintDots(pixels, cells, card);
  else paintText(pixels, cells, columnsOf(card), font, cursor);
}

function paintText(pixels, cells, columns, font, cursor) {
  const scale = 80 / columns;
  for (let cell = 0; cell < columns * 25; cell++) {
    const code = cells[cell * 2] * 16;
    const [ink, paper] = shades(cells[cell * 2 + 1]);
    const at = ((cell / columns) | 0) * 16 * WIDTH + (cell % columns) * 8 * scale;
    const underCursor = cursor && cell === cursor.offset && cursor.start < 32;
    for (let y = 0; y < 16; y++) {
      let row = font[code + y];
      let light = ink;
      // The cursor shape counts 8 lines per character.
      if (underCursor && y >= cursor.start * 2 && y <= cursor.end * 2 + 1) {
        row = 0xff;
        light = Math.max(ink, 208);
      }
      const from = at + y * WIDTH;
      for (let x = 0; x < 8 * scale; x++) pixels[from + x] = row & (0x80 >> (x / scale)) ? light : paper;
    }
  }
}

function paintDots(pixels, memory, card) {
  const colors = card >> 8;
  const fine = card & FINE;
  const bright = colors & 16 ? 30 : 0;
  const lights = fine ? [0, INK[colors & 15]] : DOTS.map((v, i) => (i ? v + bright : PAPER[colors & 7]));
  const [bits, width] = fine ? [1, 1] : [2, 2];
  for (let y = 0; y < 200; y++) {
    const line = (y & 1) * 0x2000 + (y >> 1) * 80;
    const from = y * 2 * WIDTH;
    for (let x = 0; x < WIDTH; x += width) {
      const dot = x / width;
      const shift = 8 - bits - (dot * bits) % 8;
      const light = lights[(memory[line + ((dot * bits) >> 3)] >> shift) & (fine ? 1 : 3)];
      for (let i = 0; i < width; i++) pixels[from + x + i] = light;
    }
    pixels.copyWithin(from + WIDTH, from, from + WIDTH);
  }
}
