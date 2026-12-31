// Updates docs/token-usage.md: node tools/token-usage.mjs "Stage name"
// Reads the local ccusage report and keeps only this project and its worktrees.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./build.mjs";

const stage = process.argv[2];
if (!stage) throw new Error("name the stage");

const key = ROOT.replace(/\/$/, "").replace(/[^A-Za-z0-9]/g, "-");
const output = execFileSync("npx", ["-y", "ccusage@latest", "claude", "daily", "--instances", "--json"], {
  env: { ...process.env, CCUSAGE_TELEMETRY_DISABLED: "1" },
  stdio: ["ignore", "pipe", "ignore"],
  maxBuffer: 1 << 28,
});
const projects = JSON.parse(output).projects;
const FIELDS = ["inputTokens", "outputTokens", "cacheCreationTokens", "cacheReadTokens", "totalTokens", "totalCost"];
const total = Object.fromEntries(FIELDS.map((f) => [f, 0]));
const models = new Set();
for (const [name, days] of Object.entries(projects)) {
  if (name !== key && !name.startsWith(`${key}-`)) continue;
  for (const day of days) {
    for (const f of FIELDS) total[f] += day[f];
    day.modelsUsed.forEach((m) => models.add(m));
  }
}

const dataPath = join(ROOT, "docs/token-usage.json");
const data = existsSync(dataPath) ? JSON.parse(readFileSync(dataPath, "utf8")) : { stages: [] };
data.models = [...models].sort();
const found = data.stages.find((s) => s.stage === stage);
if (found) found.cumulative = total;
else data.stages.push({ stage, cumulative: total });
writeFileSync(dataPath, JSON.stringify(data, null, 2) + "\n");

const number = (n) => n.toLocaleString("en-US");
const row = (name, t) =>
  `| ${name} | ${FIELDS.slice(0, 5).map((f) => number(t[f])).join(" | ")} | $${t.totalCost.toFixed(2)} |`;
let before = Object.fromEntries(FIELDS.map((f) => [f, 0]));
const rows = data.stages.map(({ stage: name, cumulative }) => {
  const own = Object.fromEntries(FIELDS.map((f) => [f, cumulative[f] - before[f]]));
  before = cumulative;
  return row(name, own);
});
writeFileSync(join(ROOT, "docs/token-usage.md"), `# Token usage

Measured with [ccusage](https://github.com/ryoppippi/ccusage) on the machine that wrote the code.
Only this project is counted. Cost is the ccusage estimate at API prices, not a bill.
Each stage is the difference between two readings, taken right before its commit; what was
spent after the last reading, including the final report, is not in the table.
Models: ${data.models.join(", ")}.

| Stage | Input | Output | Cache creation | Cache read | Total tokens | Estimated cost |
|---|---:|---:|---:|---:|---:|---:|
${rows.join("\n")}
${row("**Total**", before)}
`);
console.log(rows.at(-1));
