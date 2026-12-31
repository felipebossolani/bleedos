// Downloads the 8086 test suite (MIT) into .cache/, outside git.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./build.mjs";

const target = join(ROOT, ".cache/cpu-tests");
const git = (...args) => execFileSync("git", args, { stdio: "inherit" });

if (!existsSync(target)) {
  git("clone", "--quiet", "--depth", "1", "--filter=blob:none", "--sparse", "https://github.com/SingleStepTests/8086", target);
}
git("-C", target, "sparse-checkout", "set", "v2/minimal/core");
