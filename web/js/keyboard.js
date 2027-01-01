// Real keyboards, phone keyboards and the row of extra keys, all through one
// hidden text field, so accents and dead keys also work.
import { RELEASED, keyFor } from "./keys.js";

const MODIFIERS = ["Shift", "Control", "Alt"];
/** How long a tap on a phone holds the key, in milliseconds. */
const TAP = 90;
const REST = "\u00a0"; // something for a phone's backspace to delete

export class Keyboard {
  /** `special` sees every key first and answers true when it used it. */
  constructor(field, row, { send, special, active }) {
    Object.assign(this, { field, row, send, special, active, control: false });
    /** The keys that are down now, by their place on the keyboard. */
    this.held = new Map();
    this.touch = matchMedia("(pointer: coarse)");
    this.#rest();
    field.addEventListener("keydown", (e) => this.#down(e));
    field.addEventListener("keyup", (e) => this.#up(e.code));
    field.addEventListener("blur", () => [...this.held.keys()].forEach((place) => this.#up(place)));
    field.addEventListener("input", (e) => (e.isComposing && !this.touch.matches) || this.#sync());
    field.addEventListener("compositionend", () => this.#sync());
    // Keep the phone keyboard open while the row is used.
    row.addEventListener("pointerdown", (e) => e.preventDefault());
    row.addEventListener("click", (e) => {
      const name = e.target.closest("button")?.dataset.key;
      if (name === "Control") this.#setControl(!this.control);
      else if (name) this.press(name);
    });
  }

  press(name, state = {}) {
    if (this.special(name, state)) return;
    const code = keyFor(name, { ...state, ctrl: state.ctrl || this.control });
    if (this.control) this.#setControl(false);
    if (code === null) return;
    this.send(code);
    setTimeout(() => this.send(code | RELEASED), TAP);
  }

  #up(place) {
    const code = this.held.get(place);
    if (code === undefined) return;
    this.held.delete(place);
    this.send(code | RELEASED);
  }

  #setControl(value) {
    this.control = value;
    this.row.querySelector('[data-key="Control"]').setAttribute("aria-pressed", String(value));
  }

  #rest() {
    this.field.value = this.last = REST;
  }

  #down(e) {
    if (e.isComposing || ["Dead", "Process", "Unidentified", "AltGraph", "Meta"].includes(e.key)) return;
    // Browser shortcuts and leaving the PC with Shift+Tab stay with the browser.
    if (e.metaKey || (e.key === "Tab" && (e.shiftKey || !this.active()))) return;
    const altGraph = e.getModifierState("AltGraph") || (e.altKey && e.key.length === 1 && e.key > "~");
    const state = { ctrl: e.ctrlKey && !altGraph, shift: e.shiftKey, alt: e.altKey && !altGraph };
    if (MODIFIERS.includes(e.key)) {
      // Games use them as buttons. The browser keeps them for its shortcuts too.
      if (this.active()) this.#hold(e.code, keyFor(e.key, state));
      return;
    }
    if (this.special(e.key, state)) return e.preventDefault();
    if (!this.active()) return;
    const code = keyFor(e.key, { ...state, ctrl: state.ctrl || this.control });
    if (code === null) return;
    e.preventDefault();
    if (this.control) this.#setControl(false);
    this.#hold(e.code, code);
  }

  #hold(place, code) {
    this.held.set(place, code);
    this.send(code);
  }

  /** Phones only say what the text became, so compare it with what it was. */
  #sync() {
    const now = [...this.field.value];
    const old = [...this.last];
    let same = 0;
    while (same < now.length && same < old.length && now[same] === old[same]) same++;
    for (let i = same; i < old.length; i++) this.press("Backspace");
    let enter = false;
    for (const c of now.slice(same)) {
      if (c === "\n") enter = true;
      this.press(c === "\n" ? "Enter" : c === "\u00a0" ? " " : c);
    }
    this.last = this.field.value;
    if (enter || now.length > 60 || now.length === 0) this.#rest();
  }
}
