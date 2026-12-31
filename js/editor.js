// "Write a disk": message, label and colors become a link.
import { LABELS, drawPicture, paintDisk } from "./disk-art.js";
import {
  CardError, LABEL_NAMES, MAX_LABEL, MAX_LINES, MAX_MESSAGE, PHOSPHOR_NAMES, checkCard, clean, diskPath, encodeCard,
} from "./card.js";
import { language, t } from "./i18n.js";
import { PHOSPHORS } from "./screen.js";

const $ = (id) => document.getElementById(id);
const css = (rgb) => `rgb(${rgb.map((v) => Math.round(v * 255)).join(" ")})`;

export class Editor {
  constructor() {
    this.card = { message: "", label: "", color: LABEL_NAMES[0], phosphor: PHOSPHOR_NAMES[0] };
    this.replaced = { message: false, label: false };
    this.#swatches("label-colors", "color", LABEL_NAMES, (name) => LABELS[name][0]);
    this.#swatches("phosphors", "phosphor", PHOSPHOR_NAMES, (name) => css(PHOSPHORS[name]));
    this.#field($("message"), "message", MAX_MESSAGE, true);
    this.#field($("label"), "label", MAX_LABEL, false);
    $("copy").addEventListener("click", () => this.#copy());
    $("share").addEventListener("click", () => this.#share());
    $("picture").addEventListener("click", () => this.#picture());
    $("share").hidden = !navigator.share;
    for (const id of ["post", "try"]) {
      $(id).addEventListener("click", (e) => this.link || e.preventDefault());
    }
    addEventListener("languagechanged", () => this.update());
  }

  open(style = {}) {
    Object.assign(this.card, style);
    for (const input of document.querySelectorAll("#editor [type=radio]")) {
      input.checked = this.card[input.name] === input.value;
    }
    $("editor").showModal();
    $("message").focus();
    this.update();
  }

  #swatches(id, field, names, color) {
    for (const name of names) {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "radio";
      input.name = field;
      input.value = name;
      input.dataset.tAriaLabel = `color.${name}`;
      input.addEventListener("change", () => {
        this.card[field] = name;
        this.update();
      });
      const chip = document.createElement("i");
      chip.style.setProperty("--c", color(name));
      label.append(input, chip);
      $(id).append(label);
    }
  }

  /** Shows in the field exactly what DOS will show, and keeps the caret in place. */
  #field(input, name, max, lines) {
    const read = () => {
      const caret = input.selectionStart;
      const before = clean(input.value.slice(0, caret), { lines });
      const all = clean(input.value, { lines });
      const text = [...all.text].slice(0, max).join("");
      if (all.replaced) this.replaced[name] = true;
      else if (!text.includes("?")) this.replaced[name] = false;
      if (text !== input.value) {
        input.value = text;
        input.setSelectionRange(before.text.length, before.text.length);
      }
      this.card[name] = text;
      this.update();
    };
    input.addEventListener("input", (e) => e.isComposing || read());
    input.addEventListener("compositionend", read);
  }

  update() {
    const { message, label } = this.card;
    let problem = "";
    this.link = null;
    try {
      checkCard({ message, label });
      this.link = new URL(`../${diskPath(language(), this.card.color)}#${encodeCard(this.card)}`, import.meta.url).href;
    } catch (error) {
      if (!(error instanceof CardError)) throw error;
      problem = error.reason === "long" ? t("editor.lines", { max: MAX_LINES }) : "";
    }
    $("message-count").textContent = t("editor.count", { used: message.length, max: MAX_MESSAGE });
    const warnings = [problem, this.replaced.message || this.replaced.label ? t("editor.replaced") : ""];
    $("warning").textContent = warnings.filter(Boolean).join(" ");
    $("editor-status").textContent = this.link || problem ? "" : t("editor.empty");
    $("link").hidden = true;
    for (const id of ["copy", "share", "picture"]) $(id).disabled = !this.link;
    for (const id of ["post", "try"]) {
      $(id).setAttribute("aria-disabled", String(!this.link));
      if (this.link) $(id).href = id === "try" ? this.link : this.#postLink();
      else $(id).removeAttribute("href");
    }
    const shown = label.trim() || t("disks.untitled");
    $("preview").setAttribute("aria-label", t("editor.preview", { label: shown }));
    if ($("editor").open) paintDisk($("preview"), { label: shown, color: this.card.color });
  }

  #postLink() {
    const query = new URLSearchParams({ text: t("share.text"), url: this.link });
    return `https://x.com/intent/post?${query}`;
  }

  async #copy() {
    try {
      await navigator.clipboard.writeText(this.link);
      $("editor-status").textContent = t("editor.copied");
    } catch {
      $("editor-status").textContent = t("editor.copy_failed");
      $("link").hidden = false;
      $("link").value = this.link;
      $("link").select();
    }
  }

  async #share() {
    try {
      await navigator.share({ title: "BleeDOS", text: t("share.text"), url: this.link });
    } catch (error) {
      if (error.name !== "AbortError") await this.#copy();
    }
  }

  async #picture() {
    const label = this.card.label.trim() || t("disks.untitled");
    const blob = await drawPicture({ label, color: this.card.color }, t("share.picture_title"));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "bleedos.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
}
