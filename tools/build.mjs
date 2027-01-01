// Builds everything into dist/: 8086 programs, the emulator and the web page.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { buildFont } from "./font/build.mjs";
import { writePages } from "./pages/build.mjs";
import { buildSmallFont } from "./font/small.mjs";
import { writeDiskPages } from "./disk-pages.mjs";
import { sceneCss } from "./scene/layout.mjs";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const BLOOD_VERSION = "0.0.29";

const run = (command, args, options = {}) =>
  execFileSync(command, args, { cwd: ROOT, stdio: ["ignore", "pipe", "inherit"], ...options }).toString();

function findBlood() {
  const local = join(ROOT, ".toolchain/blood/blood");
  const blood = process.env.BLOOD ?? (existsSync(local) ? local : "blood");
  const version = run(blood, ["--version"]);
  if (!version.includes(BLOOD_VERSION)) {
    throw new Error(`Blood ${BLOOD_VERSION} is required, found: ${version.trim()}`);
  }
  return blood;
}

function assemble(source, output) {
  run("nasm", ["-f", "bin", "-o", output, source]);
  return readFileSync(output);
}

/** The emulator embeds its data as constants, so the module needs no files. */
function writeConstant(file, name, source, bytes) {
  const lines = [];
  for (let i = 0; i < bytes.length; i += 16) {
    lines.push("    " + [...bytes.subarray(i, i + 16)].join(", "));
  }
  const text = [
    "namespace bleedos",
    "",
    `// Generated from ${source} by tools/build.mjs. Do not edit.`,
    `const ${name}: [u8; ${bytes.length}] = [`,
    lines.join(",\n"),
    "]",
    "",
  ].join("\n");
  const path = join(ROOT, "emulator", file);
  if (!existsSync(path) || readFileSync(path, "utf8") !== text) writeFileSync(path, text);
}

export function build() {
  mkdirSync(DIST, { recursive: true });
  writeConstant("sysinit_code.blood", "SYSINIT_CODE", "boot/sysinit.asm", assemble("boot/sysinit.asm", join(DIST, "sysinit.bin")));
  writeConstant("small_font.blood", "SMALL_FONT", "third_party/font8x8", buildSmallFont());

  assemble("boot/card.asm", join(DIST, "CARD.COM"));

  const blood = findBlood();
  const wasm = join(DIST, "bleedos.wasm");
  run(blood, [
    "build", "bleedos", "--target", "wasm32-unknown-unknown",
    "--emit", "cdylib", "--release", "-o", wasm,
  ]);

  const bytes = readFileSync(wasm);
  const imports = WebAssembly.Module.imports(new WebAssembly.Module(bytes));
  if (imports.length) throw new Error(`The module must have no imports: ${JSON.stringify(imports)}`);

  cpSync(join(ROOT, "web"), DIST, { recursive: true });
  cpSync(join(ROOT, "i18n"), join(DIST, "i18n"), { recursive: true });
  writeDiskPages(ROOT, DIST);
  writePages(ROOT, DIST);
  writeFileSync(join(DIST, "scene.css"), sceneCss());
  cpSync(join(ROOT, "third_party/msdos"), join(DIST, "msdos"), { recursive: true });
  cpSync(join(ROOT, "third_party/library"), join(DIST, "library"), { recursive: true });
  writeFileSync(join(DIST, "font.bin"), buildFont());
  return { raw: statSync(wasm).size, gzip: gzipSync(bytes, { level: 9 }).length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { raw, gzip } = build();
  console.log(`bleedos.wasm: ${raw} bytes, ${gzip} gzipped`);
}
