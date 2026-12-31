// Code page 850, the one DOS used in Western Europe and Latin America.

const LOW =
  "\0☺☻♥♦♣♠•◘○◙♂♀♪♫☼►◄↕‼¶§▬↨↑↓→←∟↔▲▼";
const HIGH =
  "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»" +
  "░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀" +
  "ÓßÔÒõÕµþÞÚÛÙýÝ¯´\u00ad±‗¾¶§÷¸°¨·¹³²■\u00a0";

const table = [];
for (let i = 0; i < 256; i++) {
  if (i < 32) table.push(LOW[i]);
  else if (i < 127) table.push(String.fromCharCode(i));
  else if (i === 127) table.push("⌂");
  else table.push(HIGH[i - 128]);
}

const codes = new Map();
// Printable codes win: ¶ and § exist twice, once as control codes.
for (let i = 0; i < 256; i++) if (i >= 32 || !HIGH.includes(table[i])) codes.set(table[i], i);

export const decode850 = (bytes) => Array.from(bytes, (b) => table[b]).join("");

/** The code of a printable character, or undefined. Control codes do not count. */
export function code850(character) {
  const code = codes.get(character);
  return code === undefined || code < 32 || code === 127 ? undefined : code;
}

/** Every printable character of the code page. */
export const PRINTABLE_850 = table.filter((c, i) => i >= 32 && i !== 127);
