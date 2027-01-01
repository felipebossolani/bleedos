// Takes the screenshots of the catalog: node tools/catalog.mjs [disk...]
// Each program runs on the real DOS in the emulator. The pictures are in git.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bootedPc, CLOCK } from "../tests/pc.mjs";
import { Core } from "../web/js/core.js";
import { buildLibraryDisk } from "../web/js/disks.js";
import { keyFor } from "../web/js/keys.js";
import { LIBRARY } from "../web/js/library.js";
import { ROOT } from "./build.mjs";
import { png } from "./png.mjs";

/** What to do on each disk: a line to type, or keys to press one by one. */
const SCRIPTS = {
  zork1: [["ZORK1", 15], ["open mailbox", 3], ["read leaflet", 3]],
  zork2: [["ZORK2", 15], ["take lamp", 3], ["turn on lamp", 3], ["south", 3]],
  zork3: [["ZORK3", 15], ["take lamp", 3], ["turn on lamp", 3], ["south", 3]],
  kroz: [["KINGDOM", 5], [["c", "f", "n", "n", " ", " ", " ", " "], 4]],
  tales: [["HAUNTED", 15], [["Enter"], 3], ["take paper", 3], ["read paper", 3]],
  trono: [["TRONO", 18], [["Enter", "Enter", "Enter"], 4]],
  tanks: [["TANKS", 4], [["Enter"], 5], [["Tab", "ArrowUp", " "], 1]],
  arcade: [["FROGGER", 8]],
  languages: [["BOOTLOGO", 2], ["repeat 18 [repeat 4 [fd 40 rt 90] rt 20]", 20]],
  files: [["EDIT FOX.TXT", 10]],
  unix: [["TREE /F", 5], ["GREP -n o FOX.TXT", 5], ["DU", 5]],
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

const wasm = readFileSync(join(ROOT, "dist/bleedos.wasm"));

mkdirSync(join(ROOT, "web/img/catalog"), { recursive: true });
const only = process.argv.slice(2);
for (const item of LIBRARY.filter(({ id }) => !only.length || only.includes(id))) {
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
  const picture = png(pc.core.picture());
  writeFileSync(join(ROOT, `web/img/catalog/${item.id}.png`), picture);
  console.log(`${item.id}: ${picture.length} bytes`);
}
