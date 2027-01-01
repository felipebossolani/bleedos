// The shelf: every disk is built and used on the real DOS, from drive B.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ROOT } from "../tools/build.mjs";
import { buildLibraryDisk } from "../web/js/disks.js";
import { BASIC_DISKS } from "../web/js/basic-games.js";
import { LIBRARY, SECTIONS } from "../web/js/library.js";
import { Core } from "../web/js/core.js";
import { keyFor } from "../web/js/keys.js";
import { isGraphics } from "../web/js/picture.js";
import { CLOCK, bootedPc } from "./pc.mjs";

const SHELF = join(ROOT, "third_party/library");
const wasm = readFileSync(join(ROOT, "dist/bleedos.wasm"));
const read = (file) => new Uint8Array(readFileSync(join(SHELF, file)));
const filesOf = (item) => Object.fromEntries(item.files.map((file) => [file.split("/").pop(), read(file)]));

async function buildDisk(id) {
  const item = LIBRARY.find((i) => i.id === id);
  return buildLibraryDisk(await Core.create(wasm), filesOf(item), item.batch, CLOCK);
}

/** A PC at B> with a shelf disk in drive B. */
async function withDisk(id) {
  const pc = await bootedPc({ speed: 4 });
  pc.core.insertDisk(1, await buildDisk(id));
  pc.type("B:\n");
  return pc;
}

/** Programs that never wait for a key: presses it and lets time pass. */
function tap(pc, keys, seconds = 1) {
  for (const key of keys) {
    assert.ok(pc.core.key(keyFor(key)), key);
    pc.runFor(seconds);
  }
  return pc;
}
const start = (pc, command, seconds) => tap(pc, [...command], 0.1) && tap(pc, ["Enter"], seconds);
const has = (pc, text) => assert.ok(pc.screen().includes(text), `"${text}" is not in:\n${pc.screen()}`);

for (const item of LIBRARY) {
  test(`Should_FitAndKeepFilesUnmodified_When_BuildingTheDisk_${item.id}`, async () => {
    const core = await Core.create(wasm);
    core.insertDisk(1, await buildDisk(item.id));
    for (const [name, data] of Object.entries(filesOf(item))) assert.deepEqual(Buffer.from(core.readFile(1, name)), Buffer.from(data), name);
    for (const file of item.programs.flatMap((p) => [p.text, p.source])) {
      if (!file.startsWith("https:")) assert.ok(existsSync(join(SHELF, file)), file);
    }
    for (const command of item.commands.map((c) => c.split(" ")[0])) {
      const made = item.batch?.[`${command}.ASM`];
      assert.ok(made || ["COM", "EXE", "BAT"].some((e) => core.readFile(1, `${command}.${e}`)), command);
    }
  });
}

test("Should_OfferTheSource_When_TheLicenseIsGpl", () => {
  const gpl = LIBRARY.flatMap((i) => i.programs).filter((p) => p.license.includes("GPL"));
  assert.ok(gpl.length > 0);
  for (const program of gpl) {
    assert.ok(program.source.endsWith("SOURCES.ZIP"), program.name);
  }
});

for (const [number, place] of [[1, "West of House"], [2, "Inside the Barrow"], [3, "Endless Stair"]]) {
  test(`Should_ObeyAndSave_When_PlayingZork_${number}`, async () => {
    const pc = start(await withDisk(`zork${number}`), `ZORK${number}`, 15);
    has(pc, place);
    start(pc, "inventory", 3);
    has(pc, "You are empty-handed.");
    start(pc, "save", 3);
    tap(pc, ["Enter"], 5);
    has(pc, "Ok.");
    assert.ok(pc.core.readFile(1, `ZORK${number}.SAV`));
  });
}

for (const name of ["KINGDOM", "CAVERNS", "DUNGEONS"]) {
  test(`Should_ReachTheFirstLevel_When_PlayingKroz_${name}`, async () => {
    const pc = start(await withDisk("kroz"), name, 5);
    tap(pc, ["c", "f", "n", "n", " ", " ", " ", " "], 4);
    has(pc, "Teleports");
    const player = () => pc.screen().indexOf("☺");
    const before = player();
    tap(pc, ["ArrowLeft", "ArrowLeft"], 0.2);
    assert.notEqual(player(), before);
  });
}

test("Should_PlayAWorld_When_RunningZzt", async () => {
  const pc = start(await withDisk("zzt"), "ZZT", 10);
  tap(pc, ["k", "c", "Escape"], 4);
  has(pc, "Play");
  tap(pc, ["p", " "], 4);
  has(pc, "Health");
});

test("Should_MoveAndLeave_When_PlayingRogue", async () => {
  const pc = start(await withDisk("rogue"), "ROGUE", 3);
  const player = () => pc.screen().indexOf("☺");
  const before = player();
  assert.ok(before > 0, pc.screen());
  tap(pc, ["ArrowLeft"]);
  assert.notEqual(player(), before);
  tap(pc, ["Escape"], 2);
  assert.match(pc.screen(), /^B>/m);
});

test("Should_AnswerWithAQuestion_When_TalkingToEliza", async () => {
  const pc = start(await withDisk("rogue"), "ELIZA", 4);
  start(pc, "I am sad", 3);
  assert.match(pc.screen(), /sad\?|you/);
});

test("Should_RunAndSaveAProgram_When_UsingGwBasic", async () => {
  const pc = start(await withDisk("gwbasic"), "GWBASIC", 4);
  start(pc, "10 PRINT 6*7", 1);
  start(pc, "RUN", 1);
  has(pc, " 42");
  start(pc, 'SAVE"T', 3);
  assert.ok(pc.core.readFile(1, "T.BAS"));
  start(pc, "SYSTEM", 3);
  assert.match(pc.screen(), /B>/);
});

test("Should_AssembleTheExample_When_UsingTheTools", async () => {
  const pc = start(await withDisk("tools"), "TINYASM -f bin HELLO.ASM -o HELLO.COM", 8);
  start(pc, "HELLO", 2);
  has(pc, "Hello from 1985!");
  start(pc, "UHEX HELLO.COM", 3);
  has(pc, "ALT+H: Help");
  tap(pc, ["Escape"], 2);
  start(pc, "RCAL", 2);
  has(pc, "'rolling' calculator");
  tap(pc, ["Escape"], 2);
  assert.match(pc.screen(), /B>$/);
});

test("Should_SeeNoMouse_When_AProgramAsksForOne", async () => {
  const pc = await bootedPc();
  pc.type("DEBUG\nA\nMOV AX,0\nINT 33\nINT 20\n\nG=100,105\n");
  assert.match(pc.screen(), /AX=0000/);
});

test("Should_CoverEveryDiskOnce_When_SplittingTheCatalogInParts", () => {
  const first = SECTIONS.map(([, id]) => LIBRARY.findIndex((i) => i.id === id));
  assert.equal(first[0], 0);
  assert.deepEqual(first, [...first].sort((a, b) => a - b));
  assert.equal(new Set(LIBRARY.map((i) => i.id)).size, LIBRARY.length);
});

const CONTROL_C = keyFor("c", { ctrl: true });

for (const [id, games] of Object.entries(BASIC_DISKS)) {
  test(`Should_StartEveryGameFromTheMenu_When_UsingTheBookDisk_${id}`, async () => {
    for (const [i, [file, name]] of games.entries()) {
      const pc = await withDisk(id);
      pc.core.setSpeed(20);
      pc.speed = 20;
      start(pc, "GWBASIC MENU", 6);
      has(pc, name);
      start(pc, String(i + 1), 6);
      const screen = pc.screen();
      assert.doesNotMatch(screen, /(error|mismatch|illegal|undefined|out of|not found|bad file|overflow|without|range).*( in \d+)?\nOk/i, `${file}:\n${screen}`);
      assert.ok(!screen.includes("Number of the game"), `${file} did not start:\n${screen}`);
      if (i) continue;
      // Ctrl+C, F1 and F2, as the menu says.
      pc.core.key(CONTROL_C);
      pc.runFor(1);
      tap(pc, ["F1"], 6);
      has(pc, "Number of the game");
      start(pc, "0", 3);
      assert.match(pc.screen(), /B>$/);
    }
  });
}

test("Should_RepeatTheLights_When_PlayingLights", async () => {
  const pc = start(await withDisk("small"), "LIGHTS", 3);
  assert.match(pc.screen(), /1 +2/);
  tap(pc, ["Escape"], 2);
  assert.match(pc.screen(), /B>$/m);
});

test("Should_CountTheMove_When_Playing2048", async () => {
  const pc = start(await withDisk("small"), "2048", 6);
  has(pc, "ENTER:START");
  tap(pc, ["Enter", "a", "w", "s", "d"], 2);
  assert.match(pc.screen(), /MOVES[^]*[1-4] │/);
});

test("Should_MoveAndLeave_When_PlayingZmiy", async () => {
  const pc = start(await withDisk("small"), "ZMIY", 1);
  has(pc, "SCORE: 0");
  const before = pc.screen();
  const cells = Buffer.from(pc.core.screen());
  pc.runFor(1);
  assert.notDeepEqual(Buffer.from(pc.core.screen()), cells, before);
  tap(pc, ["Escape"], 2);
  has(pc, "Mateusz Viste");
});

test("Should_PushABox_When_PlayingSokoban", async () => {
  const pc = start(await withDisk("7iles"), "SOKOBAN", 3);
  start(pc, "1", 3);
  const before = pc.screen();
  tap(pc, ["ArrowUp"]);
  assert.notEqual(pc.screen(), before);
  has(pc, "placement: 1");
  tap(pc, ["Escape"], 2);
  assert.match(pc.screen(), /B>$/m);
});

test("Should_BuildAProgramThatRuns_When_UsingMasm", async () => {
  const pc = start(await withDisk("masm"), "BUILD HELLO", 30);
  has(pc, "0       0");
  start(pc, "HELLO", 2);
  has(pc, "Built with the 1982 Macro Assembler!");
});

test("Should_AnswerAMove_When_PlayingAwari", async () => {
  const pc = start(await withDisk("board"), "GWBASIC AWARI", 6);
  start(pc, "3", 20);
  has(pc, "MY MOVE IS");
});

test("Should_StartTheGame_When_PlayingTanks", async () => {
  const pc = start(await withDisk("tanks"), "TANKS", 4);
  const card = pc.core.picture();
  assert.ok(isGraphics(card.card));
  const title = Buffer.from(card.cells);
  tap(pc, ["Enter"], 3);
  assert.notDeepEqual(Buffer.from(pc.core.picture().cells), title);
  tap(pc, ["Escape"], 2);
  assert.ok(!isGraphics(pc.core.picture().card));
  has(pc, "B>");
});

test("Should_CrossTheRoad_When_PlayingFrogger", async () => {
  const pc = start(await withDisk("arcade"), "FROGGER", 8);
  assert.ok(isGraphics(pc.core.picture().card));
});

for (const [name, answer] of [["HAUNTED", "Outside the house"], ["MADMAN", "Bedroom"], ["TICTAC", "round room"]]) {
  test(`Should_ObeyAndSave_When_Playing_${name}`, async () => {
    const pc = start(await withDisk("tales"), name, 15);
    has(pc, answer);
    tap(pc, ["Enter"], 2);
    start(pc, "save", 3);
    tap(pc, ["Enter"], 5);
    assert.ok(pc.core.readFile(1, `${name}.SAV`), pc.screen());
  });
}

test("Should_SpeakSpanish_When_PlayingElTrono", async () => {
  const pc = start(await withDisk("trono"), "TRONO", 30);
  tap(pc, ["Enter", "Enter", "Enter"], 4);
  has(pc, "Mi señor Ulfius");
});

test("Should_RunPrograms_When_UsingTheTinyLanguages", async () => {
  const pc = start(await withDisk("languages"), "V4TH", 3);
  start(pc, "2 3 + .", 1);
  has(pc, "5  ok");
  start(pc, "BYE", 2);
  start(pc, "BOOTBAS", 2);
  start(pc, "10 print 6*7", 1);
  start(pc, "run", 1);
  has(pc, "\n42");
});

test("Should_BringTheFileBack_When_PackingIt", async () => {
  const pc = start(await withDisk("files"), "ARJ A FOX FOX.TXT", 10);
  has(pc, "1 file(s)");
  const text = Buffer.from(pc.core.readFile(1, "FOX.TXT"));
  start(pc, "DEL FOX.TXT", 3);
  start(pc, "ARJ E FOX", 10);
  assert.deepEqual(Buffer.from(pc.core.readFile(1, "FOX.TXT")), text);
  start(pc, "GZIP -v FOX.TXT", 6);
  assert.ok(pc.core.readFile(1, "FOX.TXZ"), pc.screen());
});

test("Should_FindTheLine_When_UsingTheUnixCorner", async () => {
  const pc = start(await withDisk("unix"), "GREP -n lazy FOX.TXT", 5);
  has(pc, "3:the lazy dog.");
  start(pc, "XGREP -c the FOX.TXT", 3);
  start(pc, "TREE /F", 4);
  has(pc, "XGREP.COM");
  start(pc, "FC FOX.TXT FOX.TXT", 4);
  has(pc, "No differences");
});
