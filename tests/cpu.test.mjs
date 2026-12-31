// Runs the hardware captured 8086 tests: https://github.com/SingleStepTests/8086
// Every opcode is reported. A failure is never skipped.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { gunzipSync } from "node:zlib";
import { Core } from "../web/js/core.js";
import { ROOT } from "../tools/build.mjs";

const FOLDER = join(ROOT, ".cache/cpu-tests/v2/minimal/core");
const REGISTERS = "ax bx cx dx cs ss ds es sp bp si di ip flags".split(" ");
const FLAGS = 13;

function* chunks(view, start, end) {
  let at = start;
  while (at + 8 <= end) {
    const id = String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3));
    const size = view.getUint32(at + 4, true);
    yield { id, start: at + 8, end: at + 8 + size };
    at += 8 + size;
  }
}

/** Fills `values` where the bit mask says a register is present. */
function readRegisters(view, at, values) {
  const present = view.getUint16(at, true);
  let from = at + 2;
  for (let i = 0; i < REGISTERS.length; i++) {
    if (present & (1 << i)) {
      values[i] = view.getUint16(from, true);
      from += 2;
    }
  }
}

function readRam(view, at) {
  const list = [];
  const count = view.getUint32(at, true);
  for (let i = 0; i < count; i++) list.push([view.getUint32(at + 4 + i * 5, true), view.getUint8(at + 8 + i * 5)]);
  return list;
}

export function* readTests(file) {
  const raw = gunzipSync(readFileSync(file));
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const fileMask = new Array(REGISTERS.length).fill(0xffff);
  for (const top of chunks(view, 0, raw.byteLength)) {
    if (top.id === "RMSK") readRegisters(view, top.start, fileMask);
    if (top.id !== "TEST") continue;
    const t = { name: "", before: [], after: [], mask: [...fileMask], ramBefore: [], ramAfter: [], flagsAt: null };
    for (const part of chunks(view, top.start + 4, top.end)) {
      if (part.id === "NAME") t.name = raw.toString("latin1", part.start + 4, part.end);
      if (part.id === "EXCP") t.flagsAt = view.getUint32(part.start + 1, true);
      if (part.id !== "INIT" && part.id !== "FINA") continue;
      const first = part.id === "INIT";
      if (!first) t.after = [...t.before];
      for (const s of chunks(view, part.start, part.end)) {
        if (s.id === "REGS") readRegisters(view, s.start, first ? t.before : t.after);
        if (s.id === "RMSK") readRegisters(view, s.start, t.mask);
        if (s.id === "RAM ") t[first ? "ramBefore" : "ramAfter"] = readRam(view, s.start);
      }
    }
    yield t;
  }
}

function runTest(core, registersAt, t) {
  const ram = core.ram();
  for (const [at, value] of t.ramBefore) ram[at] = value;
  const registers = new Uint16Array(core.x.memory.buffer, registersAt, REGISTERS.length);
  registers.set(t.before);
  core.x.cpu_test_begin(core.m, registersAt, REGISTERS.length);
  core.x.cpu_test_step(core.m, registersAt, REGISTERS.length);

  const problems = [];
  const hex = (n) => n.toString(16);
  for (let i = 0; i < REGISTERS.length; i++) {
    const got = registers[i] & t.mask[i];
    const want = t.after[i] & t.mask[i];
    if (got !== want) problems.push(`${REGISTERS[i]} ${hex(got)} != ${hex(want)}`);
  }
  for (const [at, value] of t.ramAfter) {
    let mask = 0xff;
    if (t.flagsAt !== null && at === t.flagsAt) mask = t.mask[FLAGS] & 0xff;
    if (t.flagsAt !== null && at === t.flagsAt + 1) mask = t.mask[FLAGS] >> 8;
    if ((ram[at] & mask) !== (value & mask)) problems.push(`[${hex(at)}] ${hex(ram[at])} != ${hex(value)}`);
  }
  for (const [at] of t.ramBefore) ram[at] = 0;
  for (const [at] of t.ramAfter) ram[at] = 0;
  return problems;
}

export async function runSuite() {
  const core = await Core.create(readFileSync(join(ROOT, "dist/bleedos.wasm")));
  const report = [];
  for (const file of readdirSync(FOLDER).filter((f) => f.endsWith(".MOO.gz")).sort()) {
    const row = { opcode: file.replace(".MOO.gz", ""), passed: 0, failed: 0, example: "" };
    for (const t of readTests(join(FOLDER, file))) {
      const problems = runTest(core, core.scratch, t);
      if (problems.length === 0) {
        row.passed++;
      } else {
        row.failed++;
        row.example ||= `${t.name}: ${problems.slice(0, 4).join(", ")}`;
      }
    }
    report.push(row);
  }
  return report;
}

test("Should_MatchTheRealChip_When_RunningTheMinimalCoreSuite", { skip: !existsSync(FOLDER) && "run npm run fetch first" }, async () => {
  const report = await runSuite();
  const failed = report.filter((r) => r.failed);
  for (const r of failed) console.log(`${r.opcode}: ${r.passed} passed, ${r.failed} failed. ${r.example}`);
  const total = report.reduce((n, r) => n + r.passed, 0);
  console.log(`${report.length} files, ${total} passed, ${report.reduce((n, r) => n + r.failed, 0)} failed`);
  if (process.env.CPU_REPORT) {
    const rows = report.map((r) => `| ${r.opcode} | ${r.passed} | ${r.failed} |`);
    writeFileSync(join(ROOT, "docs/cpu-tests.md"), `# CPU test report

[SingleStepTests/8086](https://github.com/SingleStepTests/8086), v2/minimal/core, with its flag masks.
Written by \`CPU_REPORT=1 node --test tests/cpu.test.mjs\`.
Names with a dot are the opcode and the extension in the ModR/M byte.

| Opcode | Passed | Failed |
|---|---:|---:|
${rows.join("\n")}
| **Total** | ${total} | ${report.reduce((n, r) => n + r.failed, 0)} |
`);
  }
  assert.ok(total > 6000, "the suite looks incomplete");
  assert.equal(failed.length, 0);
});
