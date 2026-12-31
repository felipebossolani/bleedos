// What the PC and the page can do: a card on the page, and HELP.BAT on the main disk.
import { t } from "./i18n.js";

const KEYS = [
  ["Alt+Enter", "help.full"], ["Ctrl+C", "help.stop"], ["Ctrl+Alt+Del", "help.restart"], ["F12", "help.map"], ["Shift+Tab", "help.leave"],
];
const COMMANDS = [
  ["DIR", "help.dir"], ["B:", "help.drive"], ["TYPE CREDITS.TXT", "help.type"], ["COPY CREDITS.TXT B:", "help.copy"],
  ["CLS", "help.cls"], ["CHKDSK", "help.chkdsk"], ["BLEEDOS", "help.bleedos"], ["HELP", "help.help"],
];
const PARTS = ["switch", "knob", "full_button", "turbo", "drives", "folder"];

/** The lines that HELP.BAT shows. */
export function helpLines(say = t) {
  const row = ([name, text]) => `${name.padEnd(22)}${say(text)}`;
  return [say("help.title").toUpperCase(), "", ...COMMANDS.map(row), "", ...KEYS.map(row), "", say("help.knob_dos"), say("help.folder_dos")];
}

export function fillHelp(place) {
  const list = (title, rows, tag) => {
    const heading = document.createElement("h2");
    heading.textContent = t(title);
    const dl = document.createElement("dl");
    dl.className = tag;
    dl.append(...rows.map(([name, text]) => {
      const row = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      const parts = tag === "kbd" ? name.split("+") : [name];
      dt.append(...parts.flatMap((part, i) => {
        const key = document.createElement(tag);
        key.textContent = part;
        return i ? ["+", key] : [key];
      }));
      dd.textContent = t(text);
      row.append(dt, dd);
      return row;
    }));
    const section = document.createElement("section");
    section.append(heading, dl);
    return section;
  };
  place.replaceChildren(
    list("help.pc", PARTS.map((part) => [t(`help.${part}_name`), `help.${part}`]), "b"),
    list("help.keys", KEYS, "kbd"),
    list("help.dos", COMMANDS, "code"),
  );
}
