// Takes the signed pictures for link previews: node tools/social.mjs
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { LABEL_NAMES } from "../web/js/card.js";
import { LANGUAGES } from "../web/js/i18n.js";
import { ROOT, build } from "./build.mjs";
import { Browser, sleep } from "./browser.mjs";
import { diskPicture } from "./disk-pages.mjs";
import { serve } from "./serve.mjs";

const TEXT = "document.getElementById('screen-text').textContent";
build();
const server = await serve(0);
const browser = await Browser.launch();
const page = await browser.open(`http://localhost:${server.address().port}/?lang=en`, { size: [1200, 675] });
await page.until("document.documentElement.dataset.ready === 'true'");
await page.run(`(() => {
  const mark = document.querySelector(".credits svg").cloneNode(true);
  const sign = document.createElement("div");
  sign.append(mark, "@felipebossolani");
  sign.style.cssText = "position:fixed;z-index:9;left:44px;top:128px;display:flex;gap:9px;align-items:center;font:600 21px var(--print);color:#2c261d";
  mark.style.cssText = "width:21px;height:21px;fill:currentColor";
  const name = document.createElement("div");
  name.textContent = "BleeDOS";
  name.style.cssText = "position:fixed;z-index:9;left:40px;top:46px;font:700 62px/1 var(--print);letter-spacing:-.01em;color:#2c261d;border-bottom:6px solid #a3120f;padding-bottom:8px";
  document.body.append(name, sign);
  document.head.append(Object.assign(document.createElement("style"), { textContent: ".bar,.credits,.note,.hint{display:none!important}.glass::after{display:none}" }));
})()`);
await page.click("#power");
await sleep(300);
await page.press("a");
await page.until(`${TEXT}.endsWith("Enter new date:")`);
await page.type("\n\nVER\nDIR\n");
await page.until(`${TEXT}.includes("bytes free")`);
await sleep(500);
await page.shot(join(ROOT, "web/img/card.jpg"));

// One picture for each language and label color: the disk, never the message.
mkdirSync(join(ROOT, "web/img/disk"), { recursive: true });
await page.run(`Promise.all([import("/js/disk-art.js"), import("/js/codepage.js"), fetch("/font.bin").then((r) => r.arrayBuffer())])
  .then(([art, { code850 }, buffer]) => {
    const font = new Uint8Array(buffer);
    const $ = (id) => document.getElementById(id);
    const style = document.createElement("style");
    style.textContent = \`
      #scene { scale: 1.62; translate: 212px 176px }
      #screen, .disks { visibility: hidden }
      #notice { position: absolute; left: 9%; top: 13%; width: 84%; image-rendering: pixelated;
        filter: drop-shadow(0 0 1px #4dff88) drop-shadow(0 0 7px #1fbf5a) }
      #floppy { position: fixed; z-index: 8; left: 62px; top: 176px; width: 450px; height: 450px; rotate: -6deg;
        filter: drop-shadow(0 26px 26px rgb(30 18 5 / .6)) }\`;
    document.head.append(style);
    const notice = Object.assign(document.createElement("canvas"), { id: "notice", width: 136, height: 104 });
    const floppy = Object.assign(document.createElement("canvas"), { id: "floppy", width: 900, height: 900 });
    $("glass").append(notice);
    document.body.append(floppy);
    globalThis.drawPreview = (title, disk) => {
      const rows = [""];
      for (const word of title.split(" ")) {
        if ((rows.at(-1) + " " + word).length > 17) rows.push(word);
        else rows.push((rows.pop() + " " + word).trim());
      }
      const g = notice.getContext("2d");
      g.clearRect(0, 0, 136, 104);
      g.fillStyle = "#7dffa8";
      [...rows, "", "A>\u2588"].forEach((row, y) => [...row].forEach((c, x) => {
        for (let i = 0; i < 128; i++) {
          if (font[code850(c) * 16 + (i >> 3)] & (128 >> (i & 7))) g.fillRect(x * 8 + (i & 7), y * 18 + (i >> 3), 1, 1);
        }
      }));
      floppy.getContext("2d").clearRect(0, 0, 900, 900);
      art.drawDisk(floppy.getContext("2d"), 0, 0, 900, disk);
    };
  })`);
for (const language of LANGUAGES) {
  const copy = JSON.parse(readFileSync(join(ROOT, `i18n/${language}.json`), "utf8"));
  for (const color of LABEL_NAMES) {
    const disk = { label: copy["share.picture_label"], color };
    await page.run(`drawPreview(${JSON.stringify(copy["share.picture_title"])}, ${JSON.stringify(disk)})`);
    await sleep(200);
    await page.shot(join(ROOT, "web", diskPicture(language, color)));
  }
}
await browser.close();
server.close();
