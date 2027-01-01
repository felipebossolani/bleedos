// Boots the real MS-DOS 2.0 and uses it as a person would.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CLOCK, Pc, bootedPc, dosFiles } from "./pc.mjs";
import { buildBlankDisk } from "../web/js/disks.js";
import { keyFor } from "../web/js/keys.js";
import { shades } from "../web/js/picture.js";

const BOOT_SCREEN = `BleeDOS PC  ROM BIOS 1.0

640 KB OK


MS-DOS version 2.00
Copyright 1981,82,83 Microsoft Corp.

Command v. 2.02
Current date is Sat  7-13-1985
Enter new date:
Current time is 12:00:00.21
Enter new time:

A>`;

const has = (lines, expected) =>
  assert.ok(lines.some((l) => l.includes(expected)), `"${expected}" is not in:\n${lines.join("\n").trimEnd()}`);
const hasNot = (lines, text) =>
  assert.ok(!lines.some((l) => l.includes(text)), `"${text}" is in:\n${lines.join("\n").trimEnd()}`);

/** Creates a text file with COPY CON, as people did. */
function writeFile(pc, name, lines) {
  pc.type(`COPY CON ${name}\n`);
  for (const line of lines) pc.type(`${line}\n`);
  pc.press("F6").press("Enter");
}

test("Should_ShowTheWholeBootScreen_When_StartingFromTheSystemDisk", async () => {
  const pc = await bootedPc();
  assert.equal(pc.screen(), BOOT_SCREEN);
});

test("Should_TakeAboutFiveSeconds_When_TheBootIsNotSkipped", async () => {
  const pc = await Pc.create();
  const seconds = pc.powerOn({ fast: false }).settle();
  assert.ok(seconds > 3.5 && seconds < 7, `${seconds} s`);
});

test("Should_GiveTheSameScreen_When_DiskClockAndKeysAreTheSame", async () => {
  const play = async () => (await bootedPc()).type("DIR\nCHKDSK\n").core.ram().slice();
  const [a, b] = await Promise.all([play(), play()]);
  assert.deepEqual(Buffer.from(a), Buffer.from(b));
});

test("Should_AskForASystemDisk_When_TheDriveIsEmptyOrTheDiskIsBlank", async () => {
  const pc = await Pc.create();
  pc.core.ejectDisk(0);
  pc.powerOn().runFor(2);
  has(pc.lines(), "Non-System disk or disk error");
  pc.core.insertDisk(0, buildBlankDisk(pc.core));
  pc.core.key(0x1c0d);
  pc.runFor(2);
  has(pc.lines(), "Non-System disk or disk error");
});

test("Should_ListEveryFileButTheHiddenOne_When_RunningDir", async () => {
  const out = (await bootedPc()).command("DIR");
  for (const name of ["COMMAND  COM    15480", "CHKDSK   COM", "DEBUG    COM", "SORT     EXE", "CREDITS  TXT", "BLEEDOS  BAT"]) has(out, name);
  has(out, "10 File(s)");
  hasNot(out, "MSDOS");
});

test("Should_ShowTheVersion_When_RunningVer", async () => {
  has((await bootedPc()).command("VER"), "MS-DOS Version  2.00");
});

test("Should_ClearTheScreen_When_RunningCls", async () => {
  const rows = (await bootedPc()).command("CLS");
  assert.deepEqual(rows.filter(Boolean), ["A>"]);
});

test("Should_TellAboutTheProject_When_RunningTheBatchFile", async () => {
  const rows = (await bootedPc()).command("BLEEDOS");
  assert.deepEqual(rows.slice(3, 15), [
    "",
    "     ██████    ██        ████████  ████████  ██████      ████      ██████",
    "     ██    ██  ██        ██        ██        ██    ██  ██    ██  ██",
    "     ██████    ██        ██████    ██████    ██    ██  ██    ██    ████",
    "     ██    ██  ██        ██        ██        ██    ██  ██    ██        ██",
    "     ██████    ████████  ████████  ████████  ██████      ████    ██████",
    "",
    "     Até já, coração!",
    "",
    "     https://example.com/x",
    "",
    "A>",
  ]);
});

test("Should_ShowTheAuthor_When_TypingTheCreditsFile", async () => {
  const out = (await bootedPc()).command("TYPE CREDITS.TXT");
  has(out, "Created by Felipe Bossolani");
  has(out, "https://github.com/felipebossolani");
});

test("Should_CopyRenameAndDelete_When_UsingFileCommands", async () => {
  const pc = await bootedPc();
  has(pc.command("COPY CREDITS.TXT ONE.TXT"), "1 File(s) copied");
  pc.command("REN ONE.TXT TWO.TXT");
  const listed = pc.command("DIR *.TXT");
  has(listed, "TWO      TXT");
  hasNot(listed, "ONE      TXT");
  has(pc.command("TYPE TWO.TXT"), "Felipe Bossolani");
  pc.command("DEL TWO.TXT");
  hasNot(pc.command("DIR *.TXT"), "TWO      TXT");
  has(pc.command("TYPE TWO.TXT"), "File not found");
});

test("Should_FindNoErrors_When_RunningChkdskAfterWrites", async () => {
  const pc = await bootedPc();
  pc.command("COPY COMMAND.COM BIG.COM");
  const out = pc.command("CHKDSK");
  has(out, "362496 bytes total disk space");
  has(out, "655360 bytes total memory");
  hasNot(out, "lost");
  hasNot(out, "Errors");
});

test("Should_OrderLines_When_PipingToSort", async () => {
  const pc = await bootedPc();
  writeFile(pc, "FRUIT.TXT", ["pear", "apple", "mango"]);
  const direct = pc.command("SORT < FRUIT.TXT").map((l) => l.trim());
  assert.deepEqual(direct.filter((l) => /^(apple|mango|pear)$/.test(l)), ["apple", "mango", "pear"]);
  const piped = pc.command("TYPE FRUIT.TXT | SORT").map((l) => l.trim());
  assert.deepEqual(piped.filter((l) => /^(apple|mango|pear)$/.test(l)), ["apple", "mango", "pear"]);
});

test("Should_ShowOnlyMatchingLines_When_RunningFind", async () => {
  const pc = await bootedPc();
  const out = pc.command('FIND "Felipe" CREDITS.TXT');
  has(out, "Created by Felipe Bossolani");
  hasNot(out, "Made with Blood");
});

test("Should_AssembleAndRunAProgram_When_UsingDebug", async () => {
  const pc = await bootedPc();
  pc.type("DEBUG\nA\nMOV DL,41\nMOV AH,2\nINT 21\nINT 20\n\nG\n");
  const lines = pc.lines();
  has(lines, "Program terminated normally");
  assert.ok(lines.some((l) => /^A$/.test(l.trim())), pc.screen());
  pc.type("Q\n");
  assert.match(pc.screen(), /A>$/);
});

test("Should_StepOneInstruction_When_TracingInDebug", async () => {
  const pc = await bootedPc();
  pc.type("DEBUG\nA\nMOV AX,1234\nNOP\n\nT\n");
  has(pc.lines(), "AX=1234");
});

test("Should_SaveAFile_When_UsingEdlin", async () => {
  const pc = await bootedPc();
  pc.type("EDLIN NOTE.TXT\nI\nfirst line\nsecond line\n");
  pc.press("F6").press("Enter");
  pc.type("E\n");
  const out = pc.command("TYPE NOTE.TXT");
  has(out, "first line");
  has(out, "second line");
});

test("Should_BringBackTheLastCommand_When_PressingF3", async () => {
  const pc = await bootedPc();
  pc.command("VER");
  pc.press("F3");
  assert.match(pc.screen(), /A>VER$/);
});

test("Should_KeepAccents_When_TypingCodePage850", async () => {
  const pc = await bootedPc();
  has(pc.command("ECHO á ã ç ñ ¿ ¡ É"), "á ã ç ñ ¿ ¡ É");
});

test("Should_UseDriveB_When_ASecondDiskIsInserted", async () => {
  const pc = await bootedPc();
  const system = pc.core.disk(0).slice();
  const blank = buildBlankDisk(pc.core);
  pc.core.insertDisk(0, system);
  pc.core.insertDisk(1, blank);
  pc.command("COPY CREDITS.TXT B:");
  has(pc.command("DIR B:"), "1 File(s)");
  assert.ok(pc.core.readFile(1, "CREDITS.TXT"));
});

test("Should_ReportNotReady_When_DriveBIsEmpty", async () => {
  const pc = await bootedPc();
  pc.type("DIR B:\n");
  has(pc.lines(), "Not ready error reading drive B");
  has(pc.lines(), "Abort, Retry, Ignore?");
  pc.press("A");
  assert.match(pc.screen(), /A>$/);
});

test("Should_NotUseMoreMemory_When_TurningOffAndOn100Times", async () => {
  const pc = await bootedPc();
  const before = pc.core.x.memory.buffer.byteLength;
  const first = pc.screen();
  for (let i = 0; i < 100; i++) {
    pc.powerOn();
    pc.settle();
    pc.press("Enter").press("Enter");
  }
  assert.equal(pc.core.x.memory.buffer.byteLength, before);
  assert.equal(pc.screen(), first);
});

test("Should_CostAlmostNothing_When_WaitingAtThePrompt", async () => {
  const pc = await bootedPc();
  let busy = 0;
  for (let i = 0; i < 100; i++) busy += pc.core.run(47727);
  assert.ok(busy / (100 * 47727) < 0.02, `${busy} busy cycles in one second`);
});

test("Should_KeepMicrosoftFilesUnmodified_When_BuildingTheDisk", async () => {
  const pc = await Pc.create();
  for (const [name, data] of Object.entries(dosFiles)) {
    assert.deepEqual(Buffer.from(pc.core.readFile(0, name)), Buffer.from(data), name);
  }
  assert.equal(CLOCK.getFullYear(), 1985);
});

test("Should_ShowWhoOwnsTheMemory_When_LookingAtTheMemoryMap", async () => {
  const pc = await bootedPc();
  const kinds = () => Array.from(pc.core.memoryMap().blocks, (b) => b & 0x7f);
  const [FREE, VECTORS, COMMAND, PROGRAM] = [0, 1, 4, 5];
  const atPrompt = kinds();
  assert.equal(atPrompt[0], VECTORS);
  assert.equal(atPrompt[300], FREE);
  assert.equal(atPrompt[639], COMMAND);
  assert.ok(!atPrompt.includes(PROGRAM));
  assert.ok(pc.core.memoryMap().free > 500 * 1024);
  assert.ok(pc.core.memoryMap().blocks.every((b) => b < 0x80), "nothing changes while the PC is stopped");
  pc.type("DEBUG\n");
  assert.ok(kinds().includes(PROGRAM));
});

/** Assembles a program in DEBUG, runs it and returns the PC while it waits. */
async function debugProgram(lines) {
  const pc = await bootedPc();
  pc.type(`DEBUG\nA\n${lines.join("\n")}\n\nG\n`);
  return pc;
}

test("Should_ReceiveTheKey_When_AProgramWaitsInTheBios", async () => {
  const pc = await debugProgram(["MOV AH,0", "INT 16", "MOV DL,AL", "MOV AH,2", "INT 21", "INT 20"]);
  pc.press("Z");
  has(pc.lines(), "Program terminated normally");
  has(pc.lines(), "Z");
});

test("Should_GiveEscAndScanCodes_When_AProgramReadsKeysFromDos", async () => {
  // Reads three times without echo and keeps the answers in BX, CX and DX.
  const pc = await debugProgram([
    "MOV AH,8", "INT 21", "MOV BL,AL", "MOV AH,8", "INT 21", "MOV CL,AL", "MOV AH,8", "INT 21", "MOV DL,AL", "INT 3",
  ]);
  pc.press("Escape").press("ArrowUp");
  assert.match(pc.screen(), /BX=001B +CX=0000 +DX=0048/);
});

test("Should_ShowTheHelp_When_TypingHelp", async () => {
  has((await bootedPc()).command("HELP"), "DIR    Lists the files");
});

test("Should_StopTheProgram_When_ItHooksTheBreakKey", async () => {
  // INT 1Bh gets a handler that puts INT 20h over an endless loop.
  const pc = await bootedPc();
  const program = [
    "MOV AX,251B", "MOV DX,010C", "INT 21", "STI", "JMP 0109", "NOP", "CS:", "MOV WORD PTR [0109],20CD", "IRET",
  ];
  pc.type(`DEBUG\nA\n${program.join("\n")}\n\nG`);
  pc.core.key(keyFor("Enter"));
  pc.runFor(1);
  assert.ok(!pc.screen().includes("terminated"));
  pc.core.key(keyFor("c", { ctrl: true }));
  pc.runFor(1);
  // Back in DEBUG: the loop is over.
  assert.match(pc.screen(), /-G\n\^C\n\n-$/);
});

test("Should_KeepEveryTextReadable_When_ColorsBecomeShades", () => {
  assert.deepEqual(shades(0x07), [208, 0]);
  assert.deepEqual(shades(0x70), [0, 208]);
  assert.deepEqual(shades(0x00), [0, 0]);
  for (let attribute = 0; attribute < 128; attribute++) {
    const [ink, paper] = shades(attribute);
    if ((attribute & 7) !== attribute >> 4) assert.ok(Math.abs(ink - paper) >= 60, attribute.toString(16));
  }
});
