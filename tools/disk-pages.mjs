// Link previews for shared disks. Preview robots do not run JavaScript and never
// see the part after "#", so every language and label color gets a page of its own.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { LABEL_NAMES, diskPath } from "../web/js/card.js";
import { LANGUAGES } from "../web/js/i18n.js";

export const SITE = "https://felipebossolani.github.io/bleedos/";
const LOCALES = { en: "en_US", "pt-BR": "pt_BR", es: "es_ES" };

export const diskPicture = (language, color) => `img/disk/${language.toLowerCase()}-${color}.jpg`;

const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** The same page as index.html, three folders down and with its own preview. */
export function diskPage(html, copy, language, color) {
  const keys = { "meta.title": "meta.disk_title", "meta.description": "meta.disk_description" };
  return html
    .replace('<html lang="en">', `<html lang="${language}">`)
    .replace(/<!--[\w-]+-->\n/g, "")
    // The address would lose the disk, which is after "#".
    .replace(/<link rel="canonical".*\n/, '<meta name="robots" content="noindex">\n')
    .replace(/<meta property="og:url".*\n/, "")
    .replace('content="en_US"', `content="${LOCALES[language]}"`)
    .replace(/data-t="(meta\.title)">[^<]*/, (_, key) => `data-t="${keys[key]}">${escape(copy[keys[key]])}`)
    .replace(/data-t-content="(meta\.\w+)" content="[^"]*"/g, (_, key) =>
      `data-t-content="${keys[key]}" content="${escape(copy[keys[key]])}"`)
    .replaceAll(`${SITE}img/card.jpg`, SITE + diskPicture(language, color))
    .replace(/(href|src)="(?!https?:|#)([^"]+)"/g, '$1="../../../$2"');
}

export function writeDiskPages(root, dist) {
  const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const html = readFileSync(join(root, "web/index.html"), "utf8").replace("<!--version-->", `v${version}`);
  for (const language of LANGUAGES) {
    const copy = JSON.parse(readFileSync(join(root, `i18n/${language}.json`), "utf8"));
    for (const color of LABEL_NAMES) {
      const folder = join(dist, diskPath(language, color));
      mkdirSync(folder, { recursive: true });
      writeFileSync(join(folder, "index.html"), diskPage(html, copy, language, color));
    }
  }
}
