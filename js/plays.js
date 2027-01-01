// Programs that have an address of their own: bleedos/?play=super-star-trek
import { BASIC_DISKS } from "./basic-games.js";
import { LIBRARY } from "./library.js";

/** Disks with programs that are not in the book: name and command. */
const OTHERS = {
  zork1: [["Zork I", "ZORK1"]],
  zork2: [["Zork II", "ZORK2"]],
  zork3: [["Zork III", "ZORK3"]],
  kroz: [["Kingdom of Kroz", "KINGDOM"], ["Caverns of Kroz", "CAVERNS"], ["Dungeons of Kroz", "DUNGEONS"]],
  zzt: [["ZZT", "ZZT"]],
  rogue: [["bootRogue", "ROGUE"], ["ELIZA", "ELIZA"]],
  small: [["2048", "2048"], ["Zmiy", "ZMIY"], ["Lights", "LIGHTS"], ["Senet", "SENET"]],
  "7iles": [
    ["Sokoban", "SOKOBAN"], ["Space Jockey", "SPACEJOC"], ["Gomoku", "GOMOKU"], ["Pipe", "PIPE"], ["Flood", "FLOOD"], ["Towers of Hanoi", "HANOIS"],
    ["Patience", "PATIENCE"], ["7iles Bowling", "BOWLING"], ["Cyathzee", "CYATHZEE"], ["Peg Leap", "PEGLEAP"], ["7iles Life", "LIFE"],
  ],
  tales: [["Haunted House", "HAUNTED"], ["Madman", "MADMAN"], ["The Tic Tac Story", "TICTAC"]],
  trono: [["El Trono de Inglaterra", "TRONO"]],
  tanks: [["XT Battle City", "TANKS"]],
  arcade: [
    ["Frog Crossing", "FROGGER"], ["Brick Wall", "BREAKOUT"], ["Mille-pattes", "CENTIPED"], ["Tilt", "TILT"], ["Drain", "DRAIN"], 
    ["7iles Tic-Tac-Toe", "TTT"], ["Anagram", "ANAGRAM"],
  ],
  languages: [["volksFORTH", "V4TH"], ["bootBASIC", "BOOTBAS"], ["bootLogo", "BOOTLOGO"]],
  files: [["FreeDOS Edit", "EDIT FOX.TXT"], ["HEXED", "HEXED FOX.TXT"], ["ARJ", "ARJ A FOX FOX.TXT"], ["gzip", "GZIP -v FOX.TXT"]],
  unix: [["grep", "GREP -n o FOX.TXT"], ["xgrep", "XGREP -n the FOX.TXT"], ["less", "LESS FOX.TXT"], ["Tree", "TREE /F"], ["du", "DU"], ["FC", "FC FOX.TXT FOX.TXT"]],
  gwbasic: [["GW-BASIC", "GWBASIC"]],
  masm: [["Microsoft Macro Assembler", "BUILD HELLO"]],
  tools: [["TinyASM", "TINYASM"], ["uHex", "UHEX HELLO.ASM"], ["rcal", "RCAL"]],
};

const slugOf = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const PLAYS = LIBRARY.flatMap(({ id }) => {
  const own = OTHERS[id] ?? BASIC_DISKS[id].map(([file, name]) => [name, `GWBASIC ${file}`]);
  return own.map(([name, command]) => ({ slug: slugOf(name), name, command, disk: id }));
});

export const findPlay = (slug) => PLAYS.find((play) => play.slug === slug);
