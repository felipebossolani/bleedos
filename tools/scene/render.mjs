// Renders the desk: node tools/scene/render.mjs [day night glow] [--draft] [--folder]
// --folder renders only the area of the folder, over the pictures that exist.
// The pictures are in git, so the normal build does not need a GPU.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Browser } from "../browser.mjs";
import { ROOT } from "../build.mjs";
import { CAMERA, FOLDER_AREA, VIEW } from "./layout.mjs";

const draft = process.argv.includes("--draft");
const folderOnly = process.argv.includes("--folder");
const wanted = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const LIGHTS = {
  day: { light: 0, exposure: 0.92 },
  night: { light: 1, exposure: 7 },
  glow: { light: 2, exposure: 2.2 },
};
const width = draft ? 1200 : 2400;
const height = Math.round((width * (VIEW.top - VIEW.bottom)) / (VIEW.right - VIEW.left));
const folder = join(ROOT, draft ? ".shots" : "web/img");
mkdirSync(folder, { recursive: true });

const browser = await Browser.launch();
const page = await browser.open("about:blank");
await page.run(readFileSync(join(ROOT, "tools/scene/page.js"), "utf8"));
const shader = readFileSync(join(ROOT, "tools/scene/scene.glsl"), "utf8");
for (const name of wanted.length ? wanted : Object.keys(LIGHTS)) {
  const start = Date.now();
  const options = {
    shader, width, height, samples: draft ? 48 : 420, ...LIGHTS[name], eye: CAMERA,
    view: [VIEW.left, VIEW.right, VIEW.bottom, VIEW.top],
    type: draft ? "image/png" : "image/webp", quality: name === "day" ? 0.84 : 0.8,
    ...(folderOnly && {
      area: FOLDER_AREA,
      over: `data:image/webp;base64,${readFileSync(join(ROOT, `web/img/desk-${name}.webp`)).toString("base64")}`,
    }),
  };
  const picture = Buffer.from(await page.run(`renderScene(${JSON.stringify(options)})`), "base64");
  writeFileSync(join(folder, `desk-${name}.${draft ? "png" : "webp"}`), picture);
  console.log(`${name}: ${(picture.length / 1024).toFixed(0)} KB, ${((Date.now() - start) / 1000).toFixed(0)} s`);
}
await browser.close();
