// The page in a real browser (headless Chrome).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { Browser, hasBrowser, sleep } from "../tools/browser.mjs";
import { serve } from "../tools/serve.mjs";
import { LABEL_NAMES, diskPath, encodeCard } from "../web/js/card.js";
import { LIBRARY, countPrograms } from "../web/js/library.js";

const LANGUAGES = ["en-US", "pt-BR", "es-MX"];
const TEXT = "document.getElementById('screen-text').textContent";
/** No page of the catalog is turning. */
const STILL = "!document.querySelector('.leaf')";
const READY = "document.documentElement.dataset.ready === 'true'";

/** Elements whose text is cut or leaves the window. The desk itself is wider on purpose. */
const OVERFLOWS = `(() => {
  const bad = [];
  for (const e of document.querySelectorAll("body *")) {
    if (e.closest(".for-readers, .disks, svg") || e.matches(".scene, .scene > *, .extra-keys")) continue;
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
    const r = e.getBoundingClientRect();
    if (!own || !r.width || getComputedStyle(e).visibility === "hidden") continue;
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline") bad.push("cut: " + e.textContent.trim());
    if (r.left < -0.5 || r.right > innerWidth + 0.5) bad.push("outside: " + e.textContent.trim());
  }
  if (document.documentElement.scrollWidth > innerWidth) bad.push("the page scrolls sideways");
  return bad;
})()`;

describe("page", { skip: hasBrowser() ? false : "Chrome is not installed", concurrency: 3 }, () => {
  let server, browser, home;
  before(async () => {
    server = await serve(0);
    home = `http://localhost:${server.address().port}/`;
    browser = await Browser.launch();
  });
  after(async () => {
    server.close();
    await browser?.close();
  });
  const open = async (hash = "", options) => {
    const page = await browser.open(home + hash, options);
    await page.until(READY);
    return page;
  };
  const finish = async (page) => {
    assert.deepEqual(page.problems, []);
    await page.close();
  };

  for (const language of LANGUAGES) {
    test(`Should_FitAllText_When_TheScreenIs360Wide_${language}`, async () => {
      const options = { size: [360, 740], phone: true, language };
      const page = await open("", options);
      assert.deepEqual(await page.run(OVERFLOWS), []);
      await page.run("document.getElementById('note-button').click()");
      assert.deepEqual(await page.run(OVERFLOWS), []);
      await page.run("document.getElementById('editor').close(); document.getElementById('about-open').click()");
      assert.deepEqual(await page.run(OVERFLOWS), []);
      await page.run("document.getElementById('about').close(); document.getElementById('library-open').click()");
      assert.deepEqual(await page.run(OVERFLOWS), []);
      await page.until(STILL);
      await page.click("[data-turn='1']");
      await page.until(STILL);
      assert.deepEqual(await page.run(OVERFLOWS), []);
      await page.run("document.getElementById('library').close()");
      const small = await page.run(`[...document.querySelectorAll(".credits a")].filter((a) => a.offsetWidth < 44 || a.offsetHeight < 44).length`);
      assert.equal(small, 0);
      assert.ok(await page.run(`(() => { const r = document.querySelector(".source").getBoundingClientRect(); return r.width >= 44 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth; })()`));
      await finish(page);
      const received = await open(`#${encodeCard({ message: "x" })}`, options);
      assert.deepEqual(await received.run(OVERFLOWS), []);
      await finish(received);
    });
  }

  test("Should_ShowTheMessageThenOfferAReply_When_OpeningALink", async () => {
    const message = "<img src=x onerror=alert(1)>\nAté já, Zé!";
    const page = await open(`#${encodeCard({ message, label: "<b>oi</b>", phosphor: "blood" })}`, { language: "pt-BR" });
    const note = "document.getElementById('note').innerText";
    assert.match(await page.run(note), /Mensagem escrita por um visitante/);
    await page.click("#note-button");
    await page.until("document.querySelector('.hint').textContent !== ''");
    await page.press("a"); // skips the boot
    await page.until(`${note}.includes("Responder com um disquete")`, 30000);
    await page.until(`${TEXT}.endsWith("A>")`);
    const text = await page.run(TEXT);
    assert.ok(text.includes("  <img src=x onerror=alert(1)>\n  Até já, Zé!"), text);
    assert.match(await page.run(note), /Mensagem escrita por um visitante/);
    assert.equal(await page.run("document.querySelectorAll('img').length"), 0);
    await finish(page);
  });

  test("Should_HaveItsOwnPreview_When_TheLinkCarriesADisk", async () => {
    for (const language of ["en", "pt-BR", "es"]) {
      const copy = await (await fetch(`${home}i18n/${language}.json`)).json();
      for (const color of LABEL_NAMES) {
        const html = await (await fetch(home + diskPath(language, color))).text();
        const tag = (name) => html.match(new RegExp(`<meta (?:property|name)="${name}"[^>]* content="([^"]*)"`))?.[1];
        for (const site of ["og", "twitter"]) {
          assert.equal(tag(`${site}:title`), copy["meta.disk_title"]);
          assert.equal(tag(`${site}:description`), copy["meta.disk_description"]);
          const picture = await fetch(home + tag(`${site}:image`).replace(/.*\/bleedos\//, ""));
          assert.equal(picture.headers.get("content-type"), "image/jpeg");
        }
        assert.equal(tag("twitter:card"), "summary_large_image");
        assert.equal(tag("og:url"), undefined, "a fixed address would lose the disk");
      }
    }
    const page = await open(`${diskPath("pt-BR", "red")}#${encodeCard({ message: "x", color: "red" })}`, { language: "es" });
    assert.equal(await page.run("document.title"), "Hay un disquete para ti");
    assert.equal(await page.run("document.querySelectorAll('.disk').length"), 3);
    await finish(page);
  });

  test("Should_KeepThePcRunning_When_ChangingLanguageSizeAndFullScreen", async () => {
    const page = await open();
    await page.click("#power");
    await sleep(300);
    await page.press("a");
    await page.until(`${TEXT}.endsWith("Enter new date:")`);
    await page.type("\n\nVER\n");
    await page.until(`${TEXT}.trimEnd().endsWith("A>") && ${TEXT}.includes("A>VER")`);
    const before = await page.run(TEXT);
    await page.click('[data-language="es"]');
    assert.equal(await page.run("document.documentElement.lang"), "es");
    assert.match(await page.run("document.querySelector('.credits').innerText"), /Creado por Felipe Bossolani/);
    await page.press("Enter", { modifiers: 1 });
    await page.until("document.documentElement.classList.contains('full')");
    await page.send("Emulation.setDeviceMetricsOverride", { width: 900, height: 700, deviceScaleFactor: 1, mobile: false });
    await sleep(800);
    assert.equal(await page.run(TEXT), before);
    const ratio = await page.run("(() => { const r = document.getElementById('screen').getBoundingClientRect(); return r.width / r.height; })()");
    assert.ok(Math.abs(ratio - 4 / 3) < 0.01, `ratio ${ratio}`);
    await page.press("Enter", { modifiers: 1 });
    await page.until("!document.documentElement.classList.contains('full')");
    await finish(page);
  });

  test("Should_ExplainInDosStyle_When_TheLinkIsBad", async () => {
    const page = await open("#1.AAAAAAAA", { language: "es" });
    assert.match(await page.run("document.getElementById('announcer').textContent"), /Este disquete está dañado/);
    await page.click("#power");
    await sleep(200);
    await page.press("a");
    await page.until(`${TEXT}.includes("MS-DOS version 2.00")`);
    await finish(page);
  });

  test("Should_WriteAValidLinkAndWarn_When_UsingTheEditor", async () => {
    const page = await open();
    await page.click("#note-button");
    await page.run(`(() => { const m = document.getElementById("message"); m.value = "Hi 👋 “you”"; m.dispatchEvent(new Event("input")); })()`);
    assert.equal(await page.run("document.getElementById('message').value"), 'Hi ? "you"');
    assert.match(await page.run("document.getElementById('warning').textContent"), /DOS does not have/);
    const link = await page.run("document.getElementById('try').href");
    assert.ok(link.startsWith(`${home}disk/en/cream/#1.`), link);
    const post = decodeURIComponent(await page.run("document.getElementById('post').href"));
    assert.ok(!post.includes("Hi ?"), post);
    await finish(page);
  });

  test("Should_RunAProgramAndKeepItsFiles_When_TakingADiskFromTheShelf", async () => {
    const page = await open();
    const hint = "document.getElementById('hint').textContent";
    const drive = "document.querySelector('[data-drive=\"1\"]').title";
    const take = async (id) => {
      await page.click("#library-open");
      await page.until(STILL);
      await page.press("Home");
      await page.until(STILL);
      await page.click(`.index [data-page="${id}"]`);
      await page.until(STILL);
      await page.click(`[data-shelf="${id}"]`);
      await page.until("!document.getElementById('library').open");
    };
    await page.click("#power");
    await sleep(300);
    await page.press("a");
    await page.until(`${TEXT}.endsWith("Enter new date:")`);
    // The PC is running: the disk is written on another machine.
    await take("gwbasic");
    await page.until(`${drive}.includes("GW-BASIC")`);
    await page.type("\n\n");
    await page.until(`${hint}.includes("GWBASIC")`, 10000);
    await page.type("B:\nGWBASIC\n");
    await page.until(`${TEXT}.includes("Bytes free")`, 40000);
    assert.equal(await page.run(hint), "");
    await page.type('10 PRINT 6*7\nSAVE"T\nSYSTEM\n');
    await page.until(`${TEXT}.trimEnd().endsWith("B>")`, 40000);
    // Another disk takes its place, and the first one comes back as it was.
    await take("rogue");
    await page.until(`${drive}.includes("Rogue")`);
    await take("gwbasic");
    await page.until(`${drive}.includes("GW-BASIC")`);
    await page.type("DIR *.BAS\n");
    await page.until(`/T +BAS/.test(${TEXT})`, 40000);
    await finish(page);
  });

  test("Should_SayWhatHappened_When_AShelfDiskCannotBeLoaded", async () => {
    const page = await open();
    await page.run("window.fetch = () => Promise.reject(new Error('offline'))");
    await page.click("#library-open");
    await page.until(STILL);
    await page.click(".index [data-page='zzt']");
    await page.until(STILL);
    await page.click("[data-shelf='zzt']");
    await page.until("document.getElementById('library-status').textContent !== ''");
    assert.equal(await page.run("document.getElementById('library').open"), true);
    assert.deepEqual(page.problems.splice(0).length, 1);
    await finish(page);
  });

  test("Should_ServeEveryLicenseAndSource_When_TheShelfLinksToThem", async () => {
    const page = await open();
    await page.click("#library-open");
    const links = [];
    const pictures = [];
    for (const _ of LIBRARY) {
      await page.until(STILL);
      await page.press("ArrowRight");
      await page.until(STILL);
      links.push(...await page.run("[...document.querySelectorAll('.page a')].map((a) => a.href)"));
      pictures.push(...await page.run("Promise.all([...document.querySelectorAll('.page img')].map((i) => i.decode().then(() => i.src)))"));
    }
    assert.equal(new Set(pictures).size, LIBRARY.length * 2, "a cover and a screenshot each");
    assert.ok(links.length >= 16, `${links.length} links`);
    for (const link of links.filter((l) => l.startsWith(home))) assert.equal((await fetch(link)).status, 200, link);
    await finish(page);
  });

  for (const calm of [false, true]) {
    test(`Should_LeafThroughTheCatalog_When_UsingKeysAndButtons_${calm ? "calm" : "moving"}`, async () => {
      const page = await open("", { calm });
      const name = () => page.run("document.querySelector('.right h2').textContent");
      const turn = async (action) => {
        await action();
        await page.until(STILL);
        return name();
      };
      assert.equal(await turn(() => page.click("#library-open")), "Contents");
      assert.equal(await turn(() => page.click("[data-turn='1']")), "Zork I");
      assert.equal(await turn(() => page.press("ArrowRight")), "Zork II");
      assert.equal(await turn(() => page.press("End")), "Unix Corner");
      // The button that was used is now off: the keys still work.
      assert.equal(await turn(() => page.press("ArrowRight")), "Unix Corner");
      assert.equal(await turn(() => page.press("ArrowLeft")), "Files");
      // A tab opens the first disk of its part.
      assert.equal(await turn(() => page.click(".tab:nth-child(3)")), "Space & War");
      assert.equal(await page.run("document.querySelector('.tab[aria-current]').textContent"), "The 1978 book");
      assert.equal(await turn(() => page.press("Home")), "Contents");
      // Two turns at once end on the last one, with one cover.
      await page.press("ArrowRight");
      assert.equal(await turn(() => page.press("ArrowRight")), "Zork II");
      assert.equal(await page.run("document.querySelectorAll('.cover').length"), 1);
      // The binder opens where it was left.
      await page.press("Escape", { windowsVirtualKeyCode: 27 });
      await page.until("!document.getElementById('library').open");
      assert.equal(await turn(() => page.click("#library-open")), "Zork II");
      await finish(page);
    });
  }

  test("Should_OpenTheProgram_When_TheAddressNamesOne", async () => {
    const page = await open("?play=hammurabi");
    await page.until(`${TEXT}.includes("ANCIENT SUMERIA")`, 20000);
    await page.until("document.getElementById('hint').textContent === ''");
    assert.equal(await page.run("document.querySelector('[data-drive=\"1\"]').title.includes('Empires')"), true);
    await finish(page);
  });

  test("Should_KeepWhatWasSaved_Until_ItIsErased", async () => {
    const page = await open("?play=gw-basic");
    const address = await page.run("location.href");
    const again = async () => {
      await page.go(address);
      await page.until(READY);
      await page.until(`${TEXT}.includes("Bytes free")`, 20000);
    };
    await page.until(`${TEXT}.includes("Bytes free")`, 20000);
    await page.type('10 PRINT 6*7\nSAVE"KEPT\n');
    await page.until("import('/js/keep.js').then((k) => k.isKept('gwbasic'))", 20000);
    await again();
    await page.type('RUN"KEPT\n');
    await page.until(`/^ ?42/m.test(${TEXT})`, 20000);
    // The catalog gives the original disk back.
    await page.click("#library-open");
    await page.until(STILL);
    await page.click(".index [data-page='gwbasic']");
    await page.until(STILL);
    await page.click("[data-restore='gwbasic']");
    await page.until("!document.querySelector('[data-restore]')");
    await again();
    await page.type('RUN"KEPT\n');
    await page.until(`${TEXT}.includes("File not found")`, 20000);
    await finish(page);
  });

  test("Should_TurnThePage_When_ClickingThePaper", async () => {
    const page = await open();
    const title = `Programs and games (${countPrograms(LIBRARY)})`;
    assert.equal(await page.run("document.getElementById('library-open').textContent"), title);
    await page.click("#library-open");
    await page.until(STILL);
    assert.equal(await page.run("document.querySelector('.left h1').textContent"), title);
    /** Clicks a page near its outer edge, where there is only paper. */
    const paper = async (side) => {
      const at = await page.run(`(() => { const r = document.querySelector(".page.${side}").getBoundingClientRect(); return { x: ${side === "left" ? "r.left + 12" : "r.right - 12"}, y: r.bottom - 12 }; })()`);
      for (const type of ["mousePressed", "mouseReleased"]) await page.send("Input.dispatchMouseEvent", { type, ...at, button: "left", clickCount: 1 });
      await page.until(STILL);
      return page.run("document.querySelector('.right h2').textContent");
    };
    assert.equal(await paper("left"), "Contents");
    assert.equal(await paper("right"), "Zork I");
    assert.equal(await paper("right"), "Zork II");
    assert.equal(await paper("left"), "Zork I");
    // Pictures come closer, they do not turn the page.
    await page.click(".crt");
    assert.equal(await page.run("!document.querySelector('.leaf') && document.querySelector('.right h2').textContent"), "Zork I");
    await page.until("getComputedStyle(document.querySelector('.tube')).scale === '1.62'");
    // The disk beside the enlarged screen is still in reach.
    await page.click("[data-shelf='zork1']");
    await page.until("!document.getElementById('library').open");
    await finish(page);
  });

  test("Should_ShowTheCommands_When_OpeningTheHelp", async () => {
    const page = await open();
    await page.click("#help-open");
    const text = await page.run("document.getElementById('help').innerText");
    for (const words of ["Alt+Enter", "Full screen", "Knob", "color of the screen", "DIR", "Memory map"]) assert.ok(text.replace(/\n/g, "").includes(words), `${words}: ${text}`);
    await page.press("Escape", { windowsVirtualKeyCode: 27 });
    await page.until("!document.getElementById('help').open");
    await page.click("#power");
    await sleep(300);
    await page.press("a");
    await page.until(`${TEXT}.endsWith("Enter new date:")`);
    await page.type("\n\n");
    await page.until("document.getElementById('hint').textContent.includes('HELP')");
    await page.type("HELP\n");
    await page.until(`${TEXT}.includes("Lists the files of the disk")`, 20000);
    await finish(page);
  });

  test("Should_EjectAndInsert_When_TappingDisks", async () => {
    const page = await open();
    const count = "document.querySelectorAll('.disk').length";
    assert.equal(await page.run(count), 1);
    await page.click("[data-drive='0']");
    await page.until(`${count} === 2`);
    await page.click(".disk");
    await page.until(`${count} === 1`);
    await finish(page);
  });
});
