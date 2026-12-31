// Copy in three languages. Nothing visible is written anywhere else.

export const LANGUAGES = ["en", "pt-BR", "es"];
const STORED = "bleedos.language";

const copy = {};
let current = "en";

export const language = () => current;

export function match(wanted) {
  const code = String(wanted ?? "").toLowerCase();
  if (code.startsWith("pt")) return "pt-BR";
  return LANGUAGES.find((l) => l !== "pt-BR" && (code === l || code.startsWith(`${l}-`))) ?? null;
}

export const store = {
  get(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); } catch { /* Private mode: the choice lasts until the page closes. */ }
  },
};

export function initialLanguage() {
  const asked = match(new URLSearchParams(location.search).get("lang"));
  return asked ?? match(store.get(STORED)) ?? (navigator.languages ?? []).map(match).find(Boolean) ?? "en";
}

export async function loadCopy() {
  await Promise.all(LANGUAGES.map(async (name) => {
    copy[name] = await (await fetch(new URL(`../i18n/${name}.json`, import.meta.url))).json();
  }));
}

export function t(key, values = {}) {
  const text = copy[current][key];
  if (text === undefined) throw new Error(`missing copy: ${key}`);
  return text.replace(/\{(\w+)\}/g, (_, name) => values[name]);
}

/** Fills data-t (text) and data-t-<attribute> on every element. */
export function translate(root = document) {
  for (const element of root.querySelectorAll("*")) {
    for (const [name, key] of Object.entries(element.dataset ?? {})) {
      if (name === "t") element.textContent = t(key);
      else if (/^t[A-Z]/.test(name)) {
        element.setAttribute(name.slice(1).replace(/[A-Z]/g, (c, i) => (i ? "-" : "") + c.toLowerCase()), t(key));
      }
    }
  }
}

export function setLanguage(name, { save = false } = {}) {
  current = name;
  if (save) store.set(STORED, name);
  document.documentElement.lang = name;
  document.title = t("meta.title");
  translate();
  dispatchEvent(new Event("languagechanged"));
}
