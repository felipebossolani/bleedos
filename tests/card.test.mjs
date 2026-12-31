// The floppy card: format, limits, untrusted input, and the real thing on DOS.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CardError, MAX_LABEL, MAX_MESSAGE, clean, decodeCard, encodeCard, wrap } from "../web/js/card.js";
import { PRINTABLE_850 } from "../web/js/codepage.js";
import { EVENT } from "../web/js/core.js";
import { Pc } from "./pc.mjs";

const reasonOf = (fragment) => {
  try {
    decodeCard(fragment);
    return "accepted";
  } catch (error) {
    assert.ok(error instanceof CardError, String(error));
    return error.reason;
  }
};

/** Builds a link with a correct checksum around any bytes, as an attacker would. */
function forge(body) {
  let crc = 0xffff;
  for (const b of body) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
  }
  return `#1.${Buffer.from([...body, crc >> 8, crc & 255]).toString("base64url")}`;
}
const forgeText = (text) => forge([0, 0, ...Buffer.from(text, "latin1")]);

async function read(card) {
  const pc = await Pc.withCard(card);
  pc.powerOn();
  pc.settle(120);
  return pc;
}

test("Should_ReturnTheSameCard_When_EncodingAndDecoding", () => {
  const card = { message: "Olá!\nTudo bem?", label: "Para você", color: "blue", phosphor: "amber" };
  assert.deepEqual(decodeCard(`#${encodeCard(card)}`), card);
});

test("Should_KeepEveryLetter_When_UsingTheWholeCodePage", () => {
  const all = PRINTABLE_850.filter((c) => c !== "\u00a0" && c !== "\u00ad" && c !== " ").join("");
  for (let i = 0; i < all.length; i += 60) {
    const message = all.slice(i, i + 60);
    assert.equal(clean(message).text, message);
    assert.equal(decodeCard(encodeCard({ message })).message, message);
  }
});

test("Should_ReturnNothing_When_ThereIsNoCard", () => {
  assert.equal(decodeCard(""), null);
  assert.equal(decodeCard("#"), null);
});

test("Should_AcceptTheLimit_And_RejectOneMore", () => {
  const full = { message: "x".repeat(MAX_MESSAGE), label: "y".repeat(MAX_LABEL) };
  assert.deepEqual(decodeCard(encodeCard(full)).message, full.message);
  assert.throws(() => encodeCard({ ...full, message: full.message + "x" }), { reason: "long" });
  assert.throws(() => encodeCard({ ...full, label: full.label + "y" }), { reason: "long" });
  assert.throws(() => encodeCard({ message: "a\n".repeat(30) }), { reason: "long" });
  assert.throws(() => encodeCard({ message: "  \n " }), { reason: "empty" });
  assert.equal(reasonOf(forgeText("x".repeat(MAX_MESSAGE + 1))), "long");
  assert.equal(reasonOf(`#1.${"A".repeat(100000)}`), "long");
});

test("Should_ExplainTheProblem_When_TheLinkIsCorrupted", () => {
  const good = encodeCard({ message: "hello there", label: "hi" });
  for (let i = 2; i < good.length; i++) {
    const bad = good.slice(0, i) + (good[i] === "A" ? "B" : "A") + good.slice(i + 1);
    const result = reasonOf(bad);
    // The very last character may carry unused bits.
    if (i < good.length - 1) assert.equal(result, "damaged", `position ${i}`);
  }
  for (let i = 3; i < good.length; i++) assert.equal(reasonOf(good.slice(0, i)), "damaged");
  assert.equal(reasonOf("#2.AAAA"), "version");
  for (const junk of ["#about", "#1.", "#1.%%%", "#1.<b>", "#.", "#1", "#1.A", "#__proto__"]) {
    assert.equal(reasonOf(junk), "damaged", junk);
  }
});

test("Should_RejectControlCodes_When_TheLinkIsForged", () => {
  for (const evil of ["\x1b[2J", "a\x07", "a\x08b", "a\x1ab", "a\rb", "a\0b", "a\x7f"]) {
    assert.equal(reasonOf(forgeText(evil)), "damaged", JSON.stringify(evil));
  }
  assert.equal(reasonOf(forge([0, 1, 10, 65])), "damaged");
  assert.equal(reasonOf(forge([0, 200, 65])), "damaged");
  assert.equal(reasonOf(forge([0x0f, 0, 65])), "damaged");
  assert.equal(reasonOf(forge([0xf0, 0, 65])), "damaged");
});

test("Should_ReplaceAndWarn_When_ACharacterDoesNotExistInDos", () => {
  assert.deepEqual(clean("oi 👋🏽!"), { text: "oi ?!", replaced: true });
  assert.deepEqual(clean("👨‍👩‍👧"), { text: "?", replaced: true });
  assert.deepEqual(clean("日本"), { text: "??", replaced: true });
  assert.deepEqual(clean("“sim” – não…"), { text: '"sim" - não...', replaced: false });
  assert.equal(clean("a\u0303").text, "ã");
  assert.equal(clean("\x1b[2J").text, "?[2J");
  assert.equal(clean("a\nb").text, "a b");
  assert.equal(clean("a\r\nb", { lines: true }).text, "a\nb");
});

test("Should_FitTheScreen_When_WrappingLongText", () => {
  const rows = wrap(`${"word ".repeat(40)}${"z".repeat(180)}`);
  assert.ok(rows.every((r) => r.length <= 76));
  assert.equal(rows.join("").replaceAll(" ", ""), "word".repeat(40) + "z".repeat(180));
});

test("Should_ShowTheMessageAndReachThePrompt_When_TheCardDiskBoots", async () => {
  const pc = await read({ message: "Olá, São João!\n¿Qué tal, señor? ¡Bien!", label: "x" });
  const lines = pc.lines();
  assert.equal(lines[1], "  Olá, São João!");
  assert.equal(lines[2], "  ¿Qué tal, señor? ¡Bien!");
  assert.match(pc.screen(), /\n\nA>$/);
  assert.ok(pc.command("DIR").some((l) => l.includes("CARD     TXT")));
  assert.ok(pc.command("TYPE CARD.TXT").some((l) => l.includes("¿Qué tal, señor? ¡Bien!")));
});

test("Should_FitOnOneScreen_When_TheMessageIsAsLongAsAllowed", async () => {
  const words = "lorem ipsum dolor sit amet ".repeat(20).slice(0, MAX_MESSAGE).trim();
  const pc = await read({ message: words });
  assert.equal(pc.lines().join(" ").replace(/\s+/g, " ").replace(" A>", "").trim(), words);
});

test("Should_WriteOneLetterAtATime_When_TheProgramRuns", async () => {
  const pc = await Pc.withCard({ message: "abcdefghijklmnopqrst" });
  pc.powerOn();
  const seen = new Set();
  let ticks = 0;
  for (let i = 0; i < 400; i++) {
    pc.runFor(0.01);
    const row = pc.lines()[1].trim();
    if (/^a?b?c?/.test(row) && "abcdefghijklmnopqrst".startsWith(row)) seen.add(row.length);
    ticks += pc.core.events().filter((e) => e.kind === EVENT.SPEAKER && e.a === 2).length;
  }
  assert.equal(seen.size, 21);
  assert.equal(ticks, 20);
});

test("Should_RunNothing_When_TheMessageLooksLikeCommands", async () => {
  const message = "DEL *.*\nY\nFORMAT A:\n%PATH% > CARD.COM | MORE\n<script>alert(1)</script>";
  const pc = await read({ message, label: "..\\..\\COMMAND.COM" });
  for (const line of message.split("\n")) assert.ok(pc.lines().includes(`  ${line}`), line);
  const files = pc.command("DIR").filter((l) => /^\w+ +[A-Z]{3} +\d+/.test(l)).map((l) => l.split(/ +/).slice(0, 2).join("."));
  assert.deepEqual(files, ["COMMAND.COM", "CARD.COM", "AUTOEXEC.BAT", "CARD.TXT"]);
  assert.match(pc.command("TYPE AUTOEXEC.BAT").join("\n"), /TYPE AUTOEXEC.BAT\nCARD/);
});
