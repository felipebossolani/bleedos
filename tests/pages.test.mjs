// The pages for search engines and AI agents: complete, honest and without broken links.
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ROOT } from "../tools/build.mjs";
import { SITE } from "../tools/disk-pages.mjs";
import { ABOUT } from "../tools/pages/about.mjs";
import { LIBRARY } from "../web/js/library.js";
import { PLAYS } from "../web/js/plays.js";

const DIST = join(ROOT, "dist");
const read = (path) => readFileSync(join(DIST, path), "utf8");
const addresses = [...read("sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
const pages = addresses.map((address) => ({ address, html: read(`${address.slice(SITE.length)}index.html`) }));

test("Should_GiveEveryProgramAPage_When_BuildingTheSite", () => {
  assert.equal(new Set(PLAYS.map((p) => p.slug)).size, PLAYS.length);
  assert.deepEqual(Object.keys(ABOUT).sort(), PLAYS.map((p) => p.slug).sort());
  assert.deepEqual([...new Set(PLAYS.map((p) => p.disk))].sort(), LIBRARY.map((i) => i.id).sort());
  for (const { slug } of PLAYS) {
    assert.ok(addresses.includes(`${SITE}play/${slug}/`), slug);
    assert.ok(read("llms.txt").includes(`${SITE}play/${slug}/`), slug);
  }
});

test("Should_DescribeItself_When_ARobotReadsAPage", () => {
  const titles = new Set();
  const descriptions = new Set();
  for (const { address, html } of pages) {
    const title = html.match(/<title[^>]*>(.*?)<\/title>/)[1];
    const description = html.match(/<meta name="description"[^>]* content="(.*?)"/)[1];
    titles.add(title);
    descriptions.add(description);
    assert.ok(title.length <= 75, `${title.length}: ${title}`);
    assert.ok(description.length >= 50 && description.length <= 300, `${address}: ${description.length}`);
    assert.ok(html.includes(`<link rel="canonical" href="${address}">`), address);
    assert.equal(html.match(/<h1/g)?.length >= 1, true, address);
    assert.doesNotMatch(html, /<!--|noindex|undefined/, address);
    const facts = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)];
    assert.ok(facts.length, address);
    for (const [, json] of facts) assert.equal(JSON.parse(json)["@context"], "https://schema.org");
  }
  assert.equal(titles.size, pages.length);
  assert.equal(descriptions.size, pages.length);
});

test("Should_LeadSomewhere_When_FollowingEveryLinkOfThePages", () => {
  const seen = new Set();
  for (const { address, html } of pages) {
    for (const [, target] of html.matchAll(/(?:href|src)="([^"#]+)[^"]*"/g)) {
      const url = new URL(target, address);
      if (!url.href.startsWith(SITE) || seen.has(url.href)) continue;
      seen.add(url.href);
      const play = url.searchParams.get("play");
      if (play) assert.ok(PLAYS.some((p) => p.slug === play), target);
      const file = join(DIST, url.pathname.slice(new URL(SITE).pathname.length));
      assert.ok(existsSync(file) && (!statSync(file).isDirectory() || existsSync(join(file, "index.html"))), `${address} -> ${target}`);
    }
  }
  assert.ok(seen.size > PLAYS.length * 2);
});

test("Should_TellTheSameVersion_When_ReadingThePageAndTheChangelog", () => {
  const { version } = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  assert.ok(read("index.html").includes(`>v${version}</a>`));
  assert.match(readFileSync(join(ROOT, "CHANGELOG.md"), "utf8"), new RegExp(`^## ${version.replaceAll(".", "\\.")} - \\d{4}-\\d\\d-\\d\\d$`, "m"));
});
