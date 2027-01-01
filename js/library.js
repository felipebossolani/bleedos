// The shelf: open source programs, each on a disk for drive B.
// The catalog shows them one per page: title, maker and year are the same in every language.
// Files come from third_party/library/, unmodified. See the README there.

import { BASIC_DISKS, basicMenu } from "./basic-games.js";

const FROTZ = "frotz/FROTZ.EXE";
const FROTZ_PROGRAM = { name: "Frotz", license: "GPL-2.0", text: "frotz/LICENSE", source: "frotz/SOURCES.ZIP" };
const SHELF = "library";

const zork = (number, title, year, text) => ({
  id: `zork${number}`,
  label: `Zork ${"I".repeat(number)}`,
  title,
  maker: "Infocom",
  year,
  genre: "library.adventure",
  color: "green",
  text,
  files: [FROTZ, `zork/ZORK${number}.Z3`],
  batch: { [`ZORK${number}.BAT`]: [`FROTZ ZORK${number}.Z3`] },
  commands: [`ZORK${number}`],
  programs: [
    { name: "Zork", license: "MIT", text: "zork/LICENSE", source: `https://github.com/historicalsource/zork${number}` },
    FROTZ_PROGRAM,
  ],
});

const GWBASIC = { name: "GW-BASIC", license: "MIT", text: "gwbasic/LICENSE", source: "https://gitlab.com/tkchia/GW-BASIC" };

/** One disk of the book BASIC Computer Games. */
const book = (id, label, color) => ({
  id,
  label,
  title: "BASIC Computer Games",
  maker: "David H. Ahl",
  year: "1978",
  genre: `library.${id}_kind`,
  color,
  text: `library.${id}`,
  files: ["gwbasic/GWBASIC.EXE", ...BASIC_DISKS[id].map(([file]) => `basicgames/${file}.BAS`)],
  batch: { "MENU.BAS": basicMenu(label, BASIC_DISKS[id]) },
  // Not a batch file: DOS would ask for this disk again after a swap.
  commands: ["GWBASIC MENU"],
  programs: [
    { name: "BASIC Computer Games", license: "Unlicense", text: "basicgames/LICENSE", source: "https://github.com/coding-horror/basic-computer-games" },
    GWBASIC,
  ],
});

/** BUILD HELLO: assemble, link and turn into a .COM, as in the manual. */
const MASM_HELLO = [
  "; BUILD HELLO turns this file into HELLO.COM",
  "code    segment",
  "        assume  cs:code, ds:code",
  "        org     100h",
  "start:  mov     ah, 9",
  "        mov     dx, offset text",
  "        int     21h",
  "        int     20h",
  "text    db      'Built with the 1982 Macro Assembler!', 13, 10, '$'",
  "code    ends",
  "        end     start",
];
const MASM_BUILD = [
  "ECHO OFF",
  "MASM %1;",
  "IF ERRORLEVEL 1 GOTO END",
  "ECHO  ",
  "ECHO A .COM file has no stack segment: the warning of LINK is expected.",
  "LINK %1;",
  "EXE2BIN %1 %1.COM",
  "DEL %1.OBJ",
  "DEL %1.EXE",
  ":END",
];

/** What the assembler disk teaches: write, assemble, run. */
const HELLO = [
  "; TINYASM -f bin HELLO.ASM -o HELLO.COM",
  "        org 0x100",
  "        mov ah,9",
  "        mov dx,text",
  "        int 0x21",
  "        ret",
  'text:   db "Hello from 1985!",13,10,"$"',
];

/** Something to edit, search and pack. */
const FOX = ["The quick brown fox", "jumps over", "the lazy dog.", "", "Written on a floppy in 1985."];

export const LIBRARY = [
  zork(1, "The Great Underground Empire", "1980", "library.zork_i"),
  zork(2, "The Wizard of Frobozz", "1981", "library.zork_ii"),
  zork(3, "The Dungeon Master", "1982", "library.zork_iii"),
  {
    id: "tales",
    label: "Short Tales",
    title: "Haunted House, Madman, The Tic Tac Story",
    maker: "C. Schweda, F. Ramsberg, schef",
    year: "2021-2026",
    genre: "library.adventure",
    color: "cream",
    text: "library.tales",
    files: [FROTZ, "haunted/HAUNTED.Z5", "madman/MADMAN.Z3", "tictac/TICTAC.Z3"],
    batch: { "HAUNTED.BAT": ["FROTZ HAUNTED.Z5"], "MADMAN.BAT": ["FROTZ MADMAN.Z3"], "TICTAC.BAT": ["FROTZ TICTAC.Z3"] },
    commands: ["HAUNTED", "MADMAN", "TICTAC"],
    programs: [
      { name: "Haunted House", license: "MIT", text: "haunted/LICENSE", source: "https://github.com/cschweda/i6-haunted-house" },
      { name: "Madman", license: "MIT", text: "madman/LICENSE", source: "https://github.com/fredrikr/madman" },
      { name: "The Tic Tac Story", license: "Unlicense", text: "tictac/LICENSE", source: "https://github.com/schef/if_a_tic_tac_story" },
      FROTZ_PROGRAM,
    ],
  },
  {
    id: "trono",
    label: "El Trono",
    title: "El Trono de Inglaterra",
    maker: "Baltasar García Perez-Schofield",
    genre: "library.spanish",
    color: "red",
    text: "library.trono",
    files: [FROTZ, "trono/TRONO.Z5"],
    batch: { "TRONO.BAT": ["FROTZ TRONO.Z5"] },
    commands: ["TRONO"],
    programs: [{ name: "El Trono de Inglaterra", license: "MIT", text: "trono/LICENSE", source: "https://github.com/Baltasarq/Trono" }, FROTZ_PROGRAM],
  },
  {
    id: "kroz",
    label: "Kroz",
    title: "Kingdom, Caverns and Dungeons of Kroz",
    maker: "Scott Miller, Apogee",
    year: "1987",
    genre: "library.action",
    color: "red",
    text: "library.kroz",
    files: ["CAVERNS", "DUNGEONS", "KINGDOM"].flatMap((name) => ["COM", "000", "DAT"].map((e) => `kroz/${name}.${e}`)),
    commands: ["KINGDOM", "CAVERNS", "DUNGEONS"],
    programs: [{ name: "Kroz", license: "GPL", text: "kroz/LICENSE", source: "kroz/SOURCES.ZIP" }],
  },
  {
    id: "tanks",
    label: "Tanks",
    title: "XT Battle City",
    maker: "BurimBasic",
    year: "2026",
    genre: "library.cga",
    color: "green",
    text: "library.tanks",
    files: ["tanks/TANKS.COM"],
    commands: ["TANKS"],
    programs: [{ name: "XT Battle City", license: "MIT", text: "tanks/LICENSE", source: "https://github.com/BurimBasic/xt-battle-city" }],
  },
  {
    id: "zzt",
    label: "ZZT",
    maker: "Tim Sweeney",
    year: "1991",
    genre: "library.worlds",
    color: "yellow",
    text: "library.zzt",
    files: ["zzt/ZZT.EXE", "zzt/ZZT.DAT", "zzt/ZZT.CFG", "zzt/DEMO.ZZT"],
    commands: ["ZZT"],
    programs: [
      { name: "ZZT", license: "MIT", text: "zzt/LICENSE", source: "https://github.com/asiekierka/reconstruction-of-zzt" },
    ],
  },
  {
    id: "rogue",
    label: "Rogue + Eliza",
    maker: "Oscar Toledo G., Michael Day",
    year: "2019, 1988",
    genre: "library.small",
    color: "orange",
    text: "library.rogue",
    files: ["rogue/ROGUE.COM", "eliza/ELIZA.EXE", "eliza/RESPONSE.DAT", "eliza/ELIZA.DOC"],
    commands: ["ROGUE", "ELIZA"],
    programs: [
      { name: "bootRogue", license: "BSD-2-Clause", text: "rogue/LICENSE", source: "https://github.com/nanochess/bootRogue" },
      { name: "Eliza", license: "Public domain", text: "eliza/ELIZA.DOC", source: "eliza/ELIZA.PAS" },
    ],
  },
  {
    id: "small",
    label: "Small Games",
    title: "2048, Zmiy, Lights, Senet",
    maker: "Trinh Nguyen, M. Viste, Oscar Toledo G., James Hall",
    year: "2013-2020",
    genre: "library.puzzles",
    color: "cream",
    text: "library.small_games",
    files: ["2048/2048.EXE", "zmiy/ZMIY.EXE", "lights/LIGHTS.COM", "senet/SENET.EXE"],
    commands: ["2048", "ZMIY", "LIGHTS", "SENET"],
    programs: [
      { name: "2048", license: "MIT", text: "2048/LICENSE", source: "https://github.com/dzutrinh/2048" },
      { name: "Zmiy", license: "BSD-2-Clause", text: "zmiy/ZMIY.TXT", source: "https://zmiy.sourceforge.net" },
      { name: "Lights", license: "BSD-2-Clause", text: "lights/LICENSE", source: "https://github.com/nanochess/lights" },
      { name: "Senet", license: "GPL-2.0", text: "senet/LICENSE", source: "senet/SOURCES.ZIP" },
    ],
  },
  {
    id: "7iles",
    label: "7iles",
    title: "Onze jeux en français",
    maker: "Sylvain Maltais",
    year: "2021",
    genre: "library.french",
    color: "blue",
    text: "library.7iles",
    files: ["SOKOBAN", "GOMOKU", "BOWLING", "SPACEJOC", "FLOOD", "PIPE", "HANOIS", "PATIENCE", "CYATHZEE", "LIFE", "PEGLEAP"].map((f) => `7iles/${f}.EXE`),
    commands: ["SOKOBAN", "SPACEJOC", "GOMOKU", "PIPE", "FLOOD", "HANOIS", "PATIENCE", "BOWLING", "CYATHZEE", "PEGLEAP", "LIFE"],
    programs: [{ name: "7iles", license: "MIT", text: "7iles/LICENSE", source: "https://github.com/gladir/7iles" }],
  },
  {
    id: "arcade",
    label: "7iles Arcade",
    title: "Sept jeux de plus",
    maker: "Sylvain Maltais, Goupil Brother",
    year: "2021",
    genre: "library.french",
    color: "yellow",
    text: "library.arcade",
    files: ["FROGGER", "BREAKOUT", "CENTIPED", "TILT", "DRAIN", "TTT", "ANAGRAM"].map((f) => `7iles/${f}.EXE`),
    commands: ["FROGGER", "BREAKOUT", "CENTIPED", "TILT", "DRAIN", "TTT", "ANAGRAM"],
    programs: [{ name: "7iles", license: "MIT", text: "7iles/LICENSE", source: "https://github.com/gladir/7iles" }],
  },
  book("space", "Space & War", "blue"),
  book("casino", "Casino", "red"),
  book("sports", "Sports", "green"),
  book("board", "Board Games", "orange"),
  book("empires", "Empires", "yellow"),
  book("oddities", "Oddities", "cream"),
  {
    id: "gwbasic",
    label: "GW-BASIC",
    maker: "Microsoft",
    year: "1983",
    genre: "library.language",
    color: "blue",
    text: "library.gwbasic",
    files: ["gwbasic/GWBASIC.EXE"],
    commands: ["GWBASIC"],
    programs: [GWBASIC],
  },
  {
    id: "languages",
    label: "Forth & Tiny",
    title: "volksFORTH, bootBASIC, bootLogo",
    maker: "Forth Gesellschaft, Oscar Toledo G.",
    genre: "library.language",
    color: "orange",
    text: "library.languages",
    files: ["volksforth/V4TH.COM", "boottiny/BOOTBAS.COM", "boottiny/BOOTLOGO.COM"],
    commands: ["V4TH", "BOOTBAS", "BOOTLOGO"],
    programs: [
      { name: "volksFORTH", license: "BSD-2-Clause", text: "volksforth/LICENSE", source: "https://github.com/forth-ev/VolksForth" },
      { name: "bootBASIC", license: "BSD-2-Clause", text: "boottiny/LICENSE", source: "https://github.com/nanochess/bootBASIC" },
      { name: "bootLogo", license: "BSD-2-Clause", text: "boottiny/BOOTLOGO.TXT", source: "https://github.com/nanochess/bootLogo" },
    ],
  },
  {
    id: "masm",
    label: "MASM",
    title: "Macro Assembler and Linker",
    maker: "Microsoft",
    year: "1982",
    genre: "library.workshop",
    color: "green",
    text: "library.masm",
    files: ["masm/MASM.EXE", "masm/LINK.EXE", "masm/EXE2BIN.EXE"],
    batch: { "BUILD.BAT": MASM_BUILD, "HELLO.ASM": MASM_HELLO },
    commands: ["BUILD HELLO", "HELLO"],
    count: 3,
    programs: [{ name: "MASM, LINK, EXE2BIN", license: "MIT", text: "masm/LICENSE", source: "https://github.com/microsoft/MS-DOS" }],
  },
  {
    id: "tools",
    label: "Tools",
    title: "TinyASM, uHex, rcal",
    maker: "Oscar Toledo G., Mateusz Viste",
    genre: "library.workshop",
    color: "cream",
    text: "library.tools",
    files: ["tinyasm/TINYASM.EXE", "uhex/UHEX.COM", "rcal/RCAL.COM"],
    batch: { "HELLO.ASM": HELLO },
    commands: ["TINYASM", "UHEX", "RCAL"],
    programs: [
      { name: "TinyASM", license: "BSD-2-Clause", text: "tinyasm/LICENSE", source: "https://github.com/nanochess/tinyasm" },
      { name: "uHex", license: "BSD-2-Clause", text: "uhex/LICENSE", source: "https://uhex.sourceforge.net" },
      { name: "rcal", license: "MIT", text: "rcal/LICENSE", source: "https://rcal.sourceforge.net" },
    ],
  },
  {
    id: "files",
    label: "Files",
    title: "EDIT, HEXED, ARJ, GZIP",
    maker: "Shaun Raven, C. R. Evans, ARJ Software, J. Gailly",
    genre: "library.workshop",
    color: "blue",
    text: "library.files",
    files: ["edit/EDIT.EXE", "hexed/HEXED.EXE", "arj/ARJ.EXE", "gzip/GZIP.EXE"],
    batch: { "FOX.TXT": FOX },
    commands: ["EDIT", "HEXED", "ARJ", "GZIP"],
    programs: [
      { name: "FreeDOS Edit", license: "GPL-2.0", text: "edit/LICENSE", source: "edit/SOURCES.ZIP" },
      { name: "HEXED", license: "GPL-3.0", text: "hexed/LICENSE", source: "hexed/SOURCES.ZIP" },
      { name: "ARJ", license: "GPL-2.0", text: "arj/LICENSE", source: "arj/SOURCES.ZIP" },
      { name: "gzip", license: "GPL-2.0", text: "gzip/LICENSE", source: "gzip/SOURCES.ZIP" },
    ],
  },
  {
    id: "unix",
    label: "Unix Corner",
    title: "GREP, XGREP, LESS, TREE, DU, FC",
    maker: "GNU, R. Nordier, M. Nudelman, D. Dunfield",
    genre: "library.workshop",
    color: "red",
    text: "library.unix",
    files: ["grep/GREP.EXE", "xgrep/XGREP.COM", "less/LESS.EXE", "tree/TREE.COM", "du/DU.EXE", "fc/FC.EXE"],
    batch: { "FOX.TXT": FOX },
    commands: ["GREP", "XGREP", "LESS", "TREE", "DU", "FC"],
    programs: [
      { name: "grep", license: "GPL-2.0", text: "grep/LICENSE", source: "grep/SOURCES.ZIP" },
      { name: "xgrep", license: "BSD", text: "xgrep/XGREP.S", source: "xgrep/XGREP.S" },
      { name: "less", license: "BSD-2-Clause", text: "less/LICENSE", source: "less/SOURCES.ZIP" },
      { name: "Tree", license: "GPL-2.0", text: "tree/LICENSE", source: "tree/SOURCES.ZIP" },
      { name: "du", license: "GPL-2.0", text: "du/LICENSE", source: "du/SOURCES.ZIP" },
      { name: "FC", license: "GPL-2.0", text: "fc/LICENSE", source: "fc/SOURCES.ZIP" },
    ],
  },
];

/** How many programs are on these disks. A disk may have commands that are not one program each. */
export const countPrograms = (items) => items.reduce((sum, { id, count, commands }) => sum + (count ?? BASIC_DISKS[id]?.length ?? commands.length), 0);

/** The parts of the catalog, in the order of its pages: name and first disk. */
export const SECTIONS = [
  ["library.part_adventures", "zork1"],
  ["library.part_games", "kroz"],
  ["library.part_book", "space"],
  ["library.part_programming", "gwbasic"],
];

/** The address of a file on the shelf, from the root of the site. */
export const shelfPath = (file) => `${SHELF}/${file}`;
