// Tells search engines which pages changed, with IndexNow: node tools/pages/tell.mjs
// Bing, Yandex and others share these notices. Google has no such service and reads sitemap.xml.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../build.mjs";
import { SITE } from "../disk-pages.mjs";

/** Not a secret: the protocol asks for it in a public file, to show that the site is ours. */
export const KEY = "6bb097405a1a2e1811ef4b6dc1bcee93";

if (process.argv[1]?.endsWith("tell.mjs")) {
  const changed = JSON.parse(readFileSync(join(ROOT, "out/changed.json"), "utf8"));
  const urlList = changed.filter((f) => f.endsWith("index.html") && !f.startsWith("disk/")).map((f) => SITE + f.slice(0, -"index.html".length));
  if (!urlList.length) {
    console.log("no page changed");
  } else {
    // The notice only counts when the new pages are on the air.
    const local = readFileSync(join(ROOT, "dist/sitemap.xml"), "utf8");
    for (let i = 0; ; i++) {
      const [map, key] = await Promise.all([`sitemap.xml?${i}`, `${KEY}.txt?${i}`].map(async (f) => (await fetch(SITE + f)).text()));
      if (map === local && key === KEY) break;
      if (i === 30) throw new Error("the new pages are not on the air");
      await new Promise((resolve) => setTimeout(resolve, 10000));
    }
    const response = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: `${SITE}${KEY}.txt`, urlList }),
    });
    console.log(`${urlList.length} pages, answer ${response.status} ${await response.text()}`);
    if (!response.ok) process.exitCode = 1;
  }
}
