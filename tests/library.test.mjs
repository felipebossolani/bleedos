// The shelf: every disk is built and used on the real DOS, from drive B.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ROOT } from "../tools/build.mjs";
import { buildLibraryDisk } from "../web/js/disks.js";
import { LIBRARY } from "../web/js/library.js";
import { Core } from "../web/js/core.js";
import { keyFor } from "../web/js/keys.js";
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
    for (const command of item.commands) {
      assert.ok(["COM", "EXE", "BAT"].some((e) => core.readFile(1, `${command}.${e}`)), command);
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
