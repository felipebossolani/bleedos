// Builds the page and sends dist/ to the gh-pages branch: node tools/publish.mjs
import { execFileSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, build } from "./build.mjs";

const DIST = join(ROOT, "dist");
const INDEX = join(ROOT, ".git/pages-index");
const git = (args) =>
  execFileSync("git", args, { cwd: ROOT, env: { ...process.env, GIT_INDEX_FILE: INDEX } }).toString().trim();

rmSync(DIST, { recursive: true, force: true });
build();
rmSync(join(DIST, "sysinit.bin"));
writeFileSync(join(DIST, ".nojekyll"), "");

// A commit made straight from dist/, without touching the working copy.
rmSync(INDEX, { force: true });
git(["--work-tree", DIST, "add", "--all", "--force", "."]);
const tree = git(["write-tree"]);
rmSync(INDEX, { force: true });
const last = git(["ls-remote", "origin", "refs/heads/gh-pages"]).split("\t")[0];
if (last) git(["fetch", "--quiet", "origin", "gh-pages"]);
const source = git(["rev-parse", "--short", "HEAD"]);
const commit = git(["commit-tree", tree, ...(last ? ["-p", last] : []), "-m", `chore: publish ${source}`]);
git(["push", "--quiet", "origin", `${commit}:refs/heads/gh-pages`]);
console.log(`published ${source}`);
