// Takes one real screen of each program: node tools/pages/screens.mjs [address...]
// Writes web/img/play/<address>.png and the text of each screen in tools/pages/screens.json. Both are in git.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CLOCK, Pc, dosFiles } from "../../tests/pc.mjs";
import { Core } from "../../web/js/core.js";
import { buildLibraryDisk, buildSystemDisk } from "../../web/js/disks.js";
import { keyFor } from "../../web/js/keys.js";
import { LIBRARY } from "../../web/js/library.js";
import { PLAYS } from "../../web/js/plays.js";
import { ROOT } from "../build.mjs";
import { png } from "../png.mjs";

/** What to do after the program opens: a line to type, or keys to press one by one, or seconds to wait. */
const STEPS = {
  "zork-i": ["open mailbox", "read leaflet"], "zork-ii": ["take lamp", "turn on lamp", "south"], "zork-iii": ["take lamp", "turn on lamp", "south"],
  "kingdom-of-kroz": [["c", "f", "n", "n", ..."        "]], "caverns-of-kroz": [["c", "f", "n", "n", ..."        "]],
  "dungeons-of-kroz": [["c", "f", "n", "n", ..."        "]], zzt: [["k", "c", "Escape"], ["p", " "]],
  eliza: ["Hello", "I am stuck in 1985", "My computer has no mouse"], bootrogue: [["ArrowRight", "ArrowDown"]],
  2048: [["Enter", ..."awsdawdawsaswaadswasawdswasdwasawsdwasda"]], sokoban: ["1", ["ArrowUp", "ArrowUp"]], pipe: ["1"], flood: ["5"],
  "super-star-trek": ["", "SRS", "LRS"], "lunar-lander": ["0", "0", "0"], target: [], "amazing-mazes": ["18,9", 6], diamond: ["15"],
  "acey-ducey": ["10"], checkers: [], salvo: [], combat: ["30000", "20000", "22000"], "depth-charge": ["10", "5,5,5"], love: ["BLEEDOS"],
  hangman: ["E", "A", "S"], "tic-tac-toe-2": ["X", "5"], "tic-tac-toe-1": ["1"], tower: ["4"], "rock-scissors-paper": ["3", "1"],
  life: ["  *", "   *", " ***", "DONE"], train: ["100"], name: ["ADA LOVELACE"], hello: ["ADA", "YES", "MONEY"], dice: ["500"], slots: ["10", 3],
  mugwump: ["5,5"], hurkle: ["5,5"], "hi-lo": ["50"], letter: ["M"], number: ["3"], word: ["HEART"], guess: ["100", "50"], craps: ["7", "10"],
  basketball: ["6", "YALE", "1", "2"], "football-dartmouth": ["YALE", "1", "4"], "bombs-away": ["2", "1", "50"], bullseye: ["1", "ADA", "1"],
  hammurabi: ["0", "10"], awari: ["3"], "even-wins": [], batnum: ["21", "1", "1,3", "1"], "23-matches": ["2"], change: ["3.49", "10"],
  bounce: [".1", "30", ".8"], kinema: ["4"], "math-dice": ["5"], synonym: ["ALIKE"], "literature-quiz": ["3"], chemist: ["14"], poker: ["5"],
  banner: ["2", "3", "", "*", "PC"], weekday: ["7,4,1985", "7,20,1969"], slalom: ["10"], "gw-basic": ["10 FOR I=1 TO 12", '20 PRINT TAB(20+15*SIN(I/2));"BLEEDOS"', "30 NEXT", "LIST", "RUN"],
  "microsoft-macro-assembler": ["HELLO"], tinyasm: ["TINYASM -f bin HELLO.ASM -o HELLO.COM", "HELLO"], rcal: [[..."1985+42"]], gomoku: [], "7iles-bowling": ["1"],
  lights: [["ArrowUp"]], "haunted-house": [["Enter"], "take paper", "read paper"], madman: [], "the-tic-tac-story": [["Enter"], "examine panel"], "el-trono-de-inglaterra": [8, ["Enter"], 2, ["Enter"], 2, ["Enter"], 2],
  "xt-battle-city": [["Enter"], 4, ["Tab", "ArrowUp", " "], 1], "brick-wall": [["ArrowRight"]], "mille-pattes": [[" ", "ArrowRight", " "]], drain: ["1"], tilt: ["1"], "7iles-tic-tac-toe": ["5"],
  volksforth: ["2 3 + .", ": STAR 42 EMIT ;", ": STARS 0 DO STAR LOOP ;", "20 STARS"], bootbasic: ["10 a=1", "20 print a", "30 a=a+a", "40 if a-1024 goto 20", "run"],
  bootlogo: ["repeat 18 [repeat 4 [fd 40 rt 90] rt 20]", 2], less: [], gzip: [], tree: [], mastermind: ["6", "4", "3"], pizza: ["ADA", "NO"], battle: ["3,3"], gunner: ["40"], "3-d-tic-tac-toe": ["YES"], golf: ["10", "5"],
};
const ASKS = /(INSTRUCTIONS|RULES|DIRECTIONS)[^\n]*$/;

const wasm = readFileSync(join(ROOT, "dist/bleedos.wasm"));
const folder = join(ROOT, "web/img/play");
mkdirSync(folder, { recursive: true });
const only = process.argv.slice(2);
const before = JSON.parse(readFileSync(join(ROOT, "tools/pages/screens.json"), "utf8"));
const screens = {};
for (const { slug, command, disk } of PLAYS) {
  if (only.length && !only.includes(slug)) {
    screens[slug] = before[slug];
    continue;
  }
  const { files, batch } = LIBRARY.find((i) => i.id === disk);
  const data = Object.fromEntries(files.map((f) => [f.split("/").pop(), new Uint8Array(readFileSync(join(ROOT, "third_party/library", f)))]));
  const pc = await Pc.create();
  pc.core.insertDisk(0, buildSystemDisk(pc.core, dosFiles, CLOCK, [], [], command));
  pc.core.insertDisk(1, buildLibraryDisk(await Core.create(wasm), data, batch, CLOCK));
  pc.powerOn({ speed: 8 }).runFor(6);
  let steps = STEPS[slug];
  // Most games of the book offer their rules: the best thing to show.
  const asks = pc.screen().toUpperCase().match(ASKS)?.[0];
  if (!steps && asks) steps = [/1/.test(asks) ? "1" : /\(Y[-/]N\)/.test(asks) ? "Y" : "YES"];
  for (const step of steps ?? []) {
    if (typeof step === "number") {
      pc.runFor(step);
      continue;
    }
    for (const key of step) {
      if (!pc.core.key(keyFor(key))) throw new Error(`${slug}: no key ${key}`);
      pc.runFor(typeof step === "string" ? 0.05 : 0.4);
    }
    if (typeof step === "string") pc.core.key(keyFor("Enter"));
    pc.runFor(1.5);
  }
  writeFileSync(join(folder, `${slug}.png`), png(pc.core.picture()));
  screens[slug] = pc.screen().split("\n").map((l) => l.trimEnd()).join("\n").replace(/^\n+/, "");
}
writeFileSync(join(ROOT, "tools/pages/screens.json"), JSON.stringify(screens, null, 1) + "\n");
console.log(`${Object.keys(screens).length} screens`);
