// Pages that search engines and AI agents can read: one for each program, in plain HTML, a list of them in each
// language, sitemap.xml and llms.txt. The PC itself is a program in JavaScript and shows them almost nothing.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { LIBRARY, SECTIONS, countPrograms, shelfPath } from "../../web/js/library.js";
import { PLAYS } from "../../web/js/plays.js";
import { SITE } from "../disk-pages.mjs";
import { ABOUT } from "./about.mjs";
import { KEY } from "./tell.mjs";

/** Programs that share a disk with others from different people. */
const CREDIT = {
  bootrogue: ["Oscar Toledo G.", "2019"], eliza: ["Michael Day", "1988"], 2048: ["Trinh Nguyen"], zmiy: ["Mateusz Viste"],
  lights: ["Oscar Toledo G."], senet: ["James Hall"], tinyasm: ["Oscar Toledo G."], uhex: ["Mateusz Viste"], rcal: ["Mateusz Viste"],
};
const TOOLS = ["gwbasic", "masm", "tools"];

/** The list of programs in each language: its address and the words that are only there. */
const LISTS = {
  en: {
    path: "programs/", title: "{n} DOS games and programs to play online | BleeDOS", h1: "{n} DOS games and programs, running on a real MS-DOS",
    lead: "Every program here starts in your browser with one click, on an emulated 1985 PC that runs the original MS-DOS 2.0. They are free, open source or in the public domain, and there is nothing to install.",
    description: "Play {n} DOS games and programs in your browser: Zork, ZZT, Kroz, Super Star Trek, Hammurabi, GW-BASIC and more. Free, open source, nothing to install.",
    play: "Play", turn: "Turn on the PC", source: "Source code",
  },
  "pt-BR": {
    path: "pt-br/", title: "{n} jogos e programas de DOS para usar online | BleeDOS", h1: "{n} jogos e programas de DOS, num MS-DOS de verdade",
    lead: "Cada programa abre no navegador com um clique, num PC de 1985 emulado que roda o MS-DOS 2.0 original. São gratuitos, de código aberto ou de domínio público, e não é preciso instalar nada. A maioria fala inglês.",
    description: "Jogue {n} jogos e programas de DOS no navegador: Zork, ZZT, Kroz, Super Star Trek, Hammurabi, GW-BASIC e outros. Grátis, de código aberto e sem instalar nada.",
    play: "Abrir", turn: "Ligar o PC", source: "Código-fonte",
  },
  es: {
    path: "es/", title: "{n} juegos y programas de DOS para usar en línea | BleeDOS", h1: "{n} juegos y programas de DOS, en un MS-DOS de verdad",
    lead: "Cada programa se abre en el navegador con un clic, en un PC de 1985 emulado que ejecuta el MS-DOS 2.0 original. Son gratuitos, de código abierto o de dominio público, y no hay que instalar nada. La mayoría habla inglés.",
    description: "Juega a {n} juegos y programas de DOS en el navegador: Zork, ZZT, Kroz, Super Star Trek, Hammurabi, GW-BASIC y más. Gratis, de código abierto y sin instalar nada.",
    play: "Abrir", turn: "Encender el PC", source: "Código fuente",
  },
};
const COUNT = countPrograms(LIBRARY);

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const data = (value) => `<script type="application/ld+json">${JSON.stringify(value).replaceAll("<", "\\u003c")}</script>`;
const pathOf = ({ slug }) => `play/${slug}/`;
const diskOf = (play) => LIBRARY.find((item) => item.id === play.disk);
const isBook = (item) => item.title === "BASIC Computer Games";

function page({ path, language = "en", title, description, picture, body, structured, others = "" }) {
  const up = "../".repeat(path.split("/").length - 1);
  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
<meta name="author" content="Felipe Bossolani">
<meta name="theme-color" content="#241b14">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; style-src 'self'; base-uri 'none'; form-action 'none'">
<link rel="canonical" href="${SITE}${path}">
${others}<meta property="og:type" content="website">
<meta property="og:site_name" content="BleeDOS">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:image" content="${SITE}${picture}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@felipebossolani">
<link rel="icon" href="${up}img/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${up}pages.css">
${structured.map(data).join("\n")}
</head>
<body>
${body(up)}
</body>
</html>
`;
}

const top = (up, language = "en") => `<nav class="top"><a class="home" href="${up}">BleeDOS</a>${
  Object.entries(LISTS).map(([l, { path }]) => `<a href="${up}${path}" lang="${l}"${l === language ? ' aria-current="page"' : ""}>${{ en: "All programs", "pt-BR": "Em português", es: "En español" }[l]}</a>`).join("")
}</nav>`;

const fileLink = (up, file) => (file.startsWith("https:") ? file : up + shelfPath(file));

function programPage(root, play, screens) {
  const item = diskOf(play);
  const book = isBook(item);
  const tool = TOOLS.includes(play.disk);
  const [maker, year] = CREDIT[play.slug] ?? [item.maker, item.year];
  const path = pathOf(play);
  const about = ABOUT[play.slug];
  const kind = tool ? "DOS program" : book ? "BASIC game" : "DOS game";
  const title = tool ? `${play.name} online, on a real MS-DOS | BleeDOS` : `Play ${play.name} online: ${year ? `the ${year} ` : ""}${kind} | BleeDOS`;
  const programs = item.programs.filter((p) => item.programs.length === 1 || book || p.name.toLowerCase() === play.name.toLowerCase() || /^zork/.test(play.disk));
  const listing = book ? readFileSync(join(root, `third_party/library/basicgames/${play.command.split(" ")[1]}.BAS`), "latin1").replaceAll("\r", "").replace(/\x1a/g, "").trim() : null;
  const near = PLAYS.filter((other) => other.disk === play.disk && other !== play);
  const more = (near.length ? near : PLAYS.filter((other) => !isBook(diskOf(other)) && other !== play)).slice(0, 24);
  const button = `<a class="play" href="UP?play=${play.slug}">${tool ? "Open" : "Play"} ${escape(play.name)}</a>`;
  const how = tool ? `<p>The PC turns on by itself and opens the program from drive B. To open it again at the DOS prompt, type <code>${escape(play.command)}</code>.</p>`
    : `<p>The PC turns on by itself and opens the game from drive B. ${book ? "Type your answers in CAPITAL LETTERS, as in 1978, and press Enter. Ctrl+C stops the game, RUN starts it again and SYSTEM goes back to DOS." : `To start it again at the DOS prompt, type <code>${escape(play.command)}</code>.`}</p>`;
  return page({
    path, title, description: `${about} ${tool ? "Runs" : "Play it"} free in your browser, on a real MS-DOS 2.0.`.slice(0, 300), picture: `img/play/${play.slug}.png`,
    structured: [{
      "@context": "https://schema.org", "@type": tool ? "SoftwareApplication" : ["VideoGame", "WebApplication"], name: play.name, description: about, url: SITE + path,
      image: `${SITE}img/play/${play.slug}.png`,
      ...(book ? { isBasedOn: { "@type": "Book", name: item.title, editor: { "@type": "Person", name: maker }, datePublished: year } }
        : { author: maker.split(", ").map((name) => ({ "@type": /^(Microsoft|Infocom|Apogee)$/.test(name) ? "Organization" : "Person", name })) }),
      ...(year ? { datePublished: year } : {}), applicationCategory: tool ? "DeveloperApplication" : "GameApplication", operatingSystem: "Any, in a web browser",
      ...(tool ? {} : { gamePlatform: ["MS-DOS", "Web browser"] }), isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    }, {
      "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["BleeDOS", SITE], ["Programs", SITE + LISTS.en.path], [play.name, SITE + path]]
        .map(([name, url], i) => ({ "@type": "ListItem", position: i + 1, name, item: url })),
    }],
    body: (up) => `${top(up, null)}
<main>
<h1>${tool ? `${escape(play.name)} online` : `Play ${escape(play.name)} online`}</h1>
<div class="intro">
<div>
<p class="lead">${escape(about)}</p>
${button.replace("UP", up)}
${how}
<p>It runs on an emulated 1985 PC with the original MS-DOS 2.0, free and with nothing to install. What you save stays in your browser.</p>
</div>
<img class="screen" src="${up}img/play/${play.slug}.png" width="640" height="400" alt="Screen of ${escape(play.name)} on MS-DOS, in green on black">
</div>
<h2>About this ${tool ? "program" : "version"}</h2>
<dl>
${book ? `<dt>Book</dt><dd>${escape(item.title)}, edited by ${escape(maker)}</dd>` : `<dt>${maker.includes(",") ? "Authors" : "Author"}</dt><dd>${escape(maker)}</dd>`}
${year ? `<dt>Year</dt><dd>${escape(year)}</dd>\n` : ""}<dt>Disk</dt><dd><a href="${up}${LISTS.en.path}#${item.id}">${escape(item.label)}</a></dd>
${programs.map((p) => `<dt>${escape(p.name)}</dt><dd>${escape(p.license)}: <a href="${fileLink(up, p.text)}">license</a>, <a href="${fileLink(up, p.source)}">source code</a></dd>`).join("\n")}
</dl>
<h2>What the screen shows</h2>
<pre>${escape(screens[play.slug])}</pre>
${listing ? `<h2>The BASIC listing</h2>
<p>People typed these programs in from the book, line by line. This is the version on the disk, for GW-BASIC.</p>
<details><summary>${listing.split("\n").length} lines of ${escape(play.command.split(" ")[1])}.BAS</summary><pre>${escape(listing)}</pre></details>
` : ""}<h2>${near.length ? `More on the disk ${escape(item.label)}` : "More programs"}</h2>
<ul class="names">${more.map((other) => `<li><a href="${up}${pathOf(other)}">${escape(other.name)}</a></li>`).join("")}</ul>
<p class="small"><br>The names belong to their owners, who are not affiliated with this project and do not endorse it.</p>
</main>`,
  });
}

function listPage(language, copy) {
  const own = LISTS[language];
  const fill = (text) => text.replace("{n}", COUNT);
  const starts = SECTIONS.map(([, id]) => LIBRARY.findIndex((item) => item.id === id));
  const others = [...Object.entries(LISTS).map(([l, { path }]) => [l, path]), ["x-default", LISTS.en.path]]
    .map(([l, path]) => `<link rel="alternate" hreflang="${l}" href="${SITE}${path}">\n`).join("");
  const disk = (up, item) => `<section class="disk" id="${item.id}">
<img class="cover" src="${up}img/catalog/${item.id}.svg" width="300" height="400" alt="" loading="lazy">
<div><h3>${escape(item.label)}${item.title && item.title !== item.label ? `: ${escape(item.title)}` : ""}</h3>
<p class="small">${escape([item.maker, item.year].filter(Boolean).join(" · "))} · ${[...new Set(item.programs.map((p) => p.license))].map(escape).join(", ")}</p>
<p>${escape(copy[item.text])}</p>
<ul class="names">${PLAYS.filter((play) => play.disk === item.id).map((play) => `<li><a href="${up}${pathOf(play)}">${escape(play.name)}</a></li>`).join("")}</ul></div>
</section>`;
  return page({
    path: own.path, language, title: fill(own.title), description: fill(own.description), picture: "img/card.jpg", others,
    structured: [{
      "@context": "https://schema.org", "@type": "CollectionPage", name: fill(own.h1), description: fill(own.description), inLanguage: language, url: SITE + own.path,
      mainEntity: { "@type": "ItemList", numberOfItems: PLAYS.length, itemListElement: PLAYS.map((play, i) => ({ "@type": "ListItem", position: i + 1, name: play.name, url: SITE + pathOf(play) })) },
    }],
    body: (up) => `${top(up, language)}
<main>
<h1>${escape(fill(own.h1))}</h1>
<p class="lead">${escape(own.lead)}</p>
<a class="play" href="${up}?lang=${language}">${escape(own.turn)}</a>
${SECTIONS.map(([name], i) => `<h2>${escape(copy[name])}</h2>\n${LIBRARY.slice(starts[i], starts[i + 1]).map((item) => disk(up, item)).join("\n")}`).join("\n")}
<p class="small">${escape(copy["library.legal"])}</p>
</main>`,
  });
}

/** What a reader without JavaScript gets on the home page, and the facts about the site. */
function home(html, copy, version) {
  const facts = {
    "@context": "https://schema.org", "@type": "WebApplication", name: "BleeDOS", softwareVersion: version, url: SITE, description: copy["meta.description"], image: `${SITE}img/card.jpg`,
    applicationCategory: "GameApplication", operatingSystem: "Any, in a web browser", browserRequirements: "JavaScript and WebAssembly", isAccessibleForFree: true,
    inLanguage: Object.keys(LISTS), offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    author: { "@type": "Person", name: "Felipe Bossolani", url: "https://github.com/felipebossolani" }, sameAs: "https://github.com/felipebossolani/bleedos",
  };
  const names = ["zork-i", "zork-ii", "zork-iii", "zzt", "kingdom-of-kroz", "super-star-trek", "hammurabi", "lunar-lander", "2048", "eliza", "gw-basic"];
  const plain = `<noscript><main><h1>${escape(copy["meta.title"])}</h1><p>${escape(copy["meta.description"])}</p><p>${escape(copy["about.what"])}</p><p><a href="programs/">All programs</a>, ${names.map((slug) => `<a href="play/${slug}/">${escape(PLAYS.find((p) => p.slug === slug).name)}</a>`).join(", ")}.</p></main></noscript>`;
  return html.replace("<!--structured-data-->", data(facts)).replace("<!--without-scripts-->", plain).replace("<!--version-->", `v${version}`);
}

/** The same list for people who find the project on GitHub. */
function repositoryList(copy) {
  const cell = (text) => text.replaceAll("|", "\\|");
  const disk = (item) => `### ${item.label}

${[item.title !== item.label && item.title, item.maker, item.year].filter(Boolean).join(" · ")}. License: ${[...new Set(item.programs.map((p) => p.license))].join(", ")}.

| Program | What it is |
|---|---|
${PLAYS.filter((play) => play.disk === item.id).map((play) => `| [${cell(play.name)}](${SITE}${pathOf(play)}) | ${cell(ABOUT[play.slug])} |`).join("\n")}`;
  return `# ${COUNT} DOS games and programs to run in the browser

<!-- Generated by tools/pages/build.mjs. Do not edit. -->

Every program below starts with one click on [BleeDOS](${SITE}), an emulated 1985 PC that runs the original MS-DOS 2.0.
They are free, open source or in the public domain, and there is nothing to install. Where each file came from is in
[third_party/library](third_party/library/README.md).

The total counts MASM, LINK and EXE2BIN one by one. They share a page.

${SECTIONS.map(([name, first], i) => {
    const from = LIBRARY.findIndex((item) => item.id === first);
    const to = SECTIONS[i + 1] ? LIBRARY.findIndex((item) => item.id === SECTIONS[i + 1][1]) : LIBRARY.length;
    return `## ${copy[name]}\n\n${LIBRARY.slice(from, to).map(disk).join("\n\n")}`;
  }).join("\n\n")}
`;
}

function agents(copy) {
  const line = (play) => `- [${play.name}](${SITE}${pathOf(play)}): ${ABOUT[play.slug]}`;
  return `# BleeDOS

> ${copy["meta.description"]}

${copy["about.what"]} It is free, needs no account and sends nothing to any server. The source code is on https://github.com/felipebossolani/bleedos under the MIT license.

To open a program directly, use ${SITE}?play=ADDRESS, where ADDRESS is the last part of its page, as in ${SITE}?play=zork-i. The PC turns on by itself and starts the program. It has text and CGA graphics, in the one color of the monitor, and no mouse.

A message of up to 400 characters can also be written on a floppy disk and sent as a link. The message is inside the link.

## Lists

- [All programs](${SITE}programs/)
- [The same list on GitHub](https://github.com/felipebossolani/bleedos/blob/main/PROGRAMS.md)
- [Em português](${SITE}pt-br/)
- [En español](${SITE}es/)

${SECTIONS.map(([name, first], i) => {
    const from = LIBRARY.findIndex((item) => item.id === first);
    const to = SECTIONS[i + 1] ? LIBRARY.findIndex((item) => item.id === SECTIONS[i + 1][1]) : LIBRARY.length;
    const ids = LIBRARY.slice(from, to).map((item) => item.id);
    return `## ${copy[name]}\n\n${PLAYS.filter((play) => ids.includes(play.disk)).map(line).join("\n")}`;
  }).join("\n\n")}
`;
}

export function writePages(root, dist) {
  const copy = Object.fromEntries(Object.keys(LISTS).map((l) => [l, JSON.parse(readFileSync(join(root, `i18n/${l}.json`), "utf8"))]));
  const screens = JSON.parse(readFileSync(join(root, "tools/pages/screens.json"), "utf8"));
  const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const write = (path, text) => {
    mkdirSync(dirname(join(dist, path)), { recursive: true });
    writeFileSync(join(dist, path), text);
  };
  write("index.html", home(readFileSync(join(root, "web/index.html"), "utf8"), copy.en, version));
  writeFileSync(join(root, "PROGRAMS.md"), repositoryList(copy.en));
  for (const play of PLAYS) write(`${pathOf(play)}index.html`, programPage(root, play, screens));
  for (const [language, { path }] of Object.entries(LISTS)) write(`${path}index.html`, listPage(language, copy[language]));
  const addresses = ["", ...Object.values(LISTS).map((l) => l.path), ...PLAYS.map(pathOf)];
  write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${addresses.map((a) => `<url><loc>${SITE}${a}</loc></url>`).join("\n")}\n</urlset>\n`);
  write("llms.txt", agents(copy.en));
  write(`${KEY}.txt`, KEY);
}
