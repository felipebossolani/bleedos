// Builds the floppies out of plain files.
import { cardFile } from "./card.js";
import { code850 } from "./codepage.js";
import { ATTRIBUTE_ARCHIVE, ATTRIBUTE_HIDDEN, ATTRIBUTE_SYSTEM } from "./core.js";

/** Files from Microsoft, unmodified. */
export const DOS_FILES = [
  "MSDOS.SYS", "COMMAND.COM", "CHKDSK.COM", "DEBUG.COM", "EDLIN.COM", "FIND.EXE", "MORE.COM", "SORT.EXE",
];

/** Our own 8086 program; its source is boot/card.asm. */
export const CARD_PROGRAM = "CARD.COM";

const HIDDEN = { attribute: ATTRIBUTE_HIDDEN | ATTRIBUTE_SYSTEM | ATTRIBUTE_ARCHIVE };

export const text = (lines) => new TextEncoder().encode(lines.join("\r\n") + "\r\n\x1a");

const CREDITS = [
  "BleeDOS",
  "",
  "Created by Felipe Bossolani",
  "X:      https://x.com/felipebossolani",
  "GitHub: https://github.com/felipebossolani",
  "",
  "Made with Blood: https://github.com/anomalyco/blood",
  "",
  "MS-DOS is a trademark of Microsoft. This project is not",
  "affiliated with or endorsed by Microsoft.",
];

const LOGO = [
  "###. #... #### #### ###. .##. .###",
  "#..# #... #... #... #..# #..# #...",
  "###. #... ###. ###. #..# #..# .##.",
  "#..# #... #... #... #..# #..# ...#",
  "###. #### #### #### ###. .##. ###.",
].map((row) => row.replace(/./g, (c) => (c === "#" ? "██" : "  ")).trimEnd());

/** A batch file that shows text. An empty line in DOS 2.0 is ECHO and two spaces. */
function sayFile(lines) {
  const said = lines.map((line) => `ECHO ${line ? `     ${line}` : " "}`);
  const source = ["ECHO OFF", "CLS", ...said].join("\r\n") + "\r\n";
  return Uint8Array.from([...source], (c) => (c < " " ? c.charCodeAt(0) : code850(c)));
}

/** BLEEDOS.BAT: the project, told by DOS itself. */
export const batchFile = (lines) => sayFile(["", "", "", "", ...LOGO, "", ...lines]);

/** Writes a disk in a drive and returns a copy of its bytes. */
function writeDisk(core, drive, files) {
  core.formatDisk(drive);
  for (const { name, data, options } of files) core.addFile(drive, name, data, options);
  return core.disk(drive).slice();
}

function systemFiles(dos, names) {
  return names.map((name) => ({ name, data: dos[name], options: name === "MSDOS.SYS" ? HIDDEN : undefined }));
}

/** With `command`, DOS goes straight to a program on drive B, without asking for date and time. */
export function buildSystemDisk(core, dos, date, about, help, command) {
  return writeDisk(core, 0, [
    ...systemFiles(dos, DOS_FILES),
    { name: "CREDITS.TXT", data: text(CREDITS), options: { date } },
    { name: "BLEEDOS.BAT", data: batchFile(about), options: { date } },
    { name: "HELP.BAT", data: sayFile(help), options: { date } },
    ...(command ? [{ name: "AUTOEXEC.BAT", data: new TextEncoder().encode(["ECHO OFF", "CLS", "B:", command].join("\r\n")), options: { date } }] : []),
  ]);
}

export function buildBlankDisk(core) {
  return writeDisk(core, 0, []);
}

/** A disk for drive B: programs as they came, plus our own small text files. */
export function buildLibraryDisk(core, files, batch = {}, date) {
  return writeDisk(core, 0, [
    ...Object.entries(files).map(([name, data]) => ({ name, data })),
    ...Object.entries(batch).map(([name, lines]) => ({ name, data: text(lines), options: { date } })),
  ]);
}

/** The message is a file and nothing else: never a command, never a file name. */
export function buildCardDisk(core, dos, card, date) {
  return writeDisk(core, 0, [
    ...systemFiles(dos, ["MSDOS.SYS", "COMMAND.COM", CARD_PROGRAM]),
    { name: "AUTOEXEC.BAT", data: new TextEncoder().encode("CARD"), options: { date } },
    { name: "CARD.TXT", data: cardFile(card.message), options: { date } },
  ]);
}
