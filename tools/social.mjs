// Takes the signed picture for link previews: node tools/social.mjs
import { join } from "node:path";
import { ROOT } from "./build.mjs";
import { Browser, sleep } from "./browser.mjs";
import { serve } from "./serve.mjs";

const TEXT = "document.getElementById('screen-text').textContent";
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
await page.shot(join(ROOT, "web/img/card.png"));
await browser.close();
server.close();
