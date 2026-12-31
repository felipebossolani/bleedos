// The shelf: open source programs, each on a disk for drive B.
// The catalog shows them one per page: title, maker and year are the same in every language.
// Files come from third_party/library/, unmodified. See the README there.

const FROTZ = "frotz/FROTZ.EXE";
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
    { name: "Frotz", license: "GPL-2.0", text: "frotz/LICENSE", source: "frotz/SOURCES.ZIP" },
  ],
});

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

export const LIBRARY = [
  zork(1, "The Great Underground Empire", "1980", "library.zork_i"),
  zork(2, "The Wizard of Frobozz", "1981", "library.zork_ii"),
  zork(3, "The Dungeon Master", "1982", "library.zork_iii"),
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
    id: "gwbasic",
    label: "GW-BASIC",
    maker: "Microsoft",
    year: "1983",
    genre: "library.language",
    color: "blue",
    text: "library.gwbasic",
    files: ["gwbasic/GWBASIC.EXE"],
    commands: ["GWBASIC"],
    programs: [{ name: "GW-BASIC", license: "MIT", text: "gwbasic/LICENSE", source: "https://gitlab.com/tkchia/GW-BASIC" }],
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
];

/** The address of a file on the shelf, from the root of the site. */
export const shelfPath = (file) => `${SHELF}/${file}`;
