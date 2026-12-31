// Copy: the same keys in every language, all used, and all printable by DOS.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ROOT } from "../tools/build.mjs";
import { code850 } from "../web/js/codepage.js";
import { helpLines } from "../web/js/help.js";

const LANGUAGES = ["en", "pt-BR", "es"];
const read = (path) => readFileSync(join(ROOT, path), "utf8");
const copy = Object.fromEntries(LANGUAGES.map((l) => [l, JSON.parse(read(`i18n/${l}.json`))]));
const holes = (text) => (text.match(/\{\w+\}/g) ?? []).sort();

test("Should_HaveTheSameKeysAndValues_When_ComparingLanguages", () => {
  assert.deepEqual(readdirSync(join(ROOT, "i18n")).sort(), LANGUAGES.map((l) => `${l}.json`).sort());
  for (const language of LANGUAGES) {
    assert.deepEqual(Object.keys(copy[language]), Object.keys(copy.en), language);
    for (const [key, text] of Object.entries(copy[language])) {
      assert.ok(text.trim(), `${language} ${key} is empty`);
      assert.deepEqual(holes(text), holes(copy.en[key]), `${language} ${key}`);
    }
  }
});

test("Should_UseOnlyKnownKeys_And_UseThemAll", () => {
  const code = readdirSync(join(ROOT, "web/js")).map((f) => read(`web/js/${f}`)).join("\n") + read("web/index.html") + read("tools/disk-pages.mjs") + read("tools/social.mjs");
  const known = Object.keys(copy.en);
  const groups = new Set(known.map((k) => k.split(".")[0]));
  const used = new Set([...code.matchAll(/["`]([a-z]+\.[a-z0-9_]+)["`]/g)].map((m) => m[1]).filter((k) => groups.has(k.split(".")[0])));
  for (const key of used) assert.ok(known.includes(key), `missing copy: ${key}`);
  // Composed: color.${name}, error.${reason}, the parts of the desk and the disks of the book.
  const built = /^(color|error)\.|^help\.(switch|knob|full_button|turbo|drives|folder)(_name)?$|^library\.(space|casino|sports|board|empires|oddities)(_kind)?$/;
  assert.deepEqual(known.filter((k) => !used.has(k) && !built.test(k)), []);
});

test("Should_PrintOnTheDosScreen_When_TheTextGoesToTheCrt", () => {
  for (const language of LANGUAGES) {
    for (const [key, text] of Object.entries(copy[language])) {
      if (!/^(map|error|batch)\./.test(key)) continue;
      assert.ok([...text].every((c) => code850(c) !== undefined), `${language} ${key}`);
      assert.ok(text.length <= 80, `${language} ${key} is ${text.length} wide`);
      if (/^map\.(free|vectors|drivers|kernel|command|program|changed)$/.test(key)) assert.ok(text.length <= 20, key);
    }
  }
});

test("Should_FitInOneScreenWithoutRedirecting_When_DosShowsTheHelp", () => {
  for (const language of LANGUAGES) {
    const lines = helpLines((key) => copy[language][key]);
    assert.ok(lines.length <= 22, `${lines.length} lines`);
    for (const line of lines) {
      assert.ok(line.length <= 74, `${language}: ${line}`);
      assert.ok([...line].every((c) => code850(c) !== undefined), line);
      // DOS would take these as its own.
      assert.doesNotMatch(line, /[<>|%]/);
    }
  }
});

test("Should_SignTheShareText_When_AnyLanguage", () => {
  assert.match(copy.en["share.text"], /by @felipebossolani$/);
  assert.match(copy["pt-BR"]["share.text"], /por @felipebossolani$/);
  assert.match(copy.es["share.text"], /por @felipebossolani$/);
  assert.equal(copy.en["credits.author"], "Created by Felipe Bossolani");
  assert.equal(copy["pt-BR"]["credits.author"], "Criado por Felipe Bossolani");
  assert.equal(copy.es["credits.author"], "Creado por Felipe Bossolani");
});
