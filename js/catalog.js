// The software catalog: a ring binder with one program on each spread.
// Wide windows show two pages and a leaf turns between them; narrow ones, one.
import { LABELS, paintDisk } from "./disk-art.js";
import { t } from "./i18n.js";
import { PLAYS } from "./plays.js";
import { SECTIONS, countPrograms, shelfPath } from "./library.js";

const PART_COLORS = ["green", "orange", "yellow", "blue"];

const NARROW = matchMedia("(max-width: 820px)");
const CALM = matchMedia("(prefers-reduced-motion: reduce)");
const TURN = { duration: 620, easing: "cubic-bezier(.45,.05,.35,1)" };

/** make("p.small", "text", node): an element with classes and children. */
function make(kind, ...children) {
  const [tag, ...classes] = kind.split(".");
  const element = document.createElement(tag);
  element.className = classes.join(" ");
  element.append(...children.filter((c) => c !== null && c !== undefined));
  return element;
}

function picture(item, type, alt) {
  const image = make("img");
  image.src = new URL(`../img/catalog/${item.id}.${type}`, import.meta.url);
  image.alt = alt;
  image.draggable = false;
  return image;
}

function link(file, words) {
  const a = make("a", words);
  a.href = file.startsWith("https:") ? file : new URL(`../${shelfPath(file)}`, import.meta.url);
  a.target = "_blank";
  a.rel = "noopener";
  return a;
}

/** The name on the folder, with the number of programs in it. */
export const folderTitle = (items) => `${t("library.title")} (${countPrograms(items)})`;

export class Catalog {
  /** take(item) puts a disk in the drive. inDrive(item) tells if it is there. restore(item) undoes what was saved on it. */
  constructor(dialog, items, { take, inDrive, rustle, isKept, restore }) {
    Object.assign(this, { dialog, items, take, inDrive, rustle, isKept, restore, at: 0 });
    const $ = (selector) => dialog.querySelector(selector);
    this.book = $(".book");
    this.pages = $(".pages");
    this.left = $(".left");
    this.right = $(".right");
    this.number = $(".turn output");
    this.back = $("[data-turn='-1']");
    this.next = $("[data-turn='1']");
    const starts = SECTIONS.map(([, id]) => items.findIndex((item) => item.id === id));
    this.parts = SECTIONS.map(([name], i) => ({ name, from: starts[i], to: starts[i + 1] ?? items.length }));
    this.tabs = this.parts.map(({ from }, i) => {
      const tab = make("button.tab");
      tab.type = "button";
      tab.dataset.page = items[from].id;
      tab.style.setProperty("--c", LABELS[PART_COLORS[i]][0]);
      return tab;
    });
    $(".tabs").append(...this.tabs);
    dialog.addEventListener("click", (e) => {
      const button = e.target.closest("button");
      if (button?.dataset.turn) this.turn(this.at + Number(button.dataset.turn));
      else if (button?.dataset.page) this.turn(this.items.findIndex((i) => i.id === button.dataset.page) + 1);
      else if (button?.dataset.shelf) this.take(this.items.find((i) => i.id === button.dataset.shelf));
      else if (button?.dataset.restore) this.restore(this.items.find((i) => i.id === button.dataset.restore)).then(() => this.#show());
      else this.#turnByPage(e);
    });
    dialog.addEventListener("keydown", (e) => {
      const to = { ArrowRight: this.at + 1, PageDown: this.at + 1, ArrowLeft: this.at - 1, PageUp: this.at - 1, Home: 0, End: items.length }[e.key];
      if (to === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      this.turn(to);
    });
    let finger = null;
    this.book.addEventListener("touchstart", (e) => {
      finger = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    }, { passive: true });
    this.book.addEventListener("touchend", (e) => {
      if (!finger) return;
      const [dx, dy] = [e.changedTouches[0].clientX - finger.x, e.changedTouches[0].clientY - finger.y];
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.6) this.turn(this.at - Math.sign(dx));
    }, { passive: true });
    NARROW.addEventListener("change", () => dialog.open && this.#show());
  }

  open() {
    this.dialog.showModal();
    this.dialog.focus();
    this.#show();
    if (CALM.matches) return;
    if (NARROW.matches) return this.book.animate([{ translate: "0 40px", opacity: 0 }, {}], { duration: 260, easing: "ease-out" });
    // The cover opens to the left, over an empty desk.
    const cover = make("div.front", make("b", folderTitle(this.items)));
    const { fresh, release } = this.#hold(this.left, make("div"));
    this.book.classList.add("opening");
    this.#leaf(cover, fresh, 1, () => {
      release();
      this.book.classList.remove("opening");
    });
  }

  turn(to) {
    if (to < 0 || to > this.items.length || to === this.at) return;
    this.leaf?.finish();
    const forward = to > this.at;
    const inside = this.pages.contains(document.activeElement);
    const settle = () => {
      if (inside) this.dialog.querySelector(".take, .index button")?.focus({ preventScroll: true });
      // A button that was just disabled loses the focus, and the arrow keys with it.
      else if (!this.dialog.contains(document.activeElement) || document.activeElement.disabled) this.dialog.focus();
    };
    this.at = to;
    if (CALM.matches) {
      this.#show();
      return settle();
    }
    const old = [this.left, this.right].map((page) => {
      const copy = page.cloneNode(false);
      copy.append(...page.childNodes);
      return copy;
    });
    this.#show();
    this.rustle();
    if (NARROW.matches) this.#slide(old, forward, settle);
    else {
      // The new page is on the back of the leaf; under it, the old one stays until it lands.
      const { fresh, release } = forward ? this.#hold(this.left, old[0]) : this.#hold(this.right, old[1]);
      this.#leaf(old[forward ? 1 : 0], fresh, forward ? 1 : -1, () => {
        release();
        settle();
      });
    }
  }

  /** A click on the paper turns the page: the left half goes back, the right half goes on. */
  #turnByPage({ target, clientX }) {
    if (!this.pages.contains(target) || target.closest("button, a, img, .crt") || !getSelection().isCollapsed) return;
    const { left, width } = this.pages.getBoundingClientRect();
    this.turn(this.at + (clientX < left + width / 2 ? -1 : 1));
  }

  /** Puts the old content in a page and gives the new one to a leaf, until release. */
  #hold(page, old) {
    const fresh = page.cloneNode(false);
    fresh.append(...page.childNodes);
    page.append(...old.childNodes);
    return { fresh, release: () => page.replaceChildren(...fresh.childNodes) };
  }

  #leaf(front, back, way, done) {
    const leaf = make(way > 0 ? "div.leaf.forward" : "div.leaf.backward", front, back);
    back.classList.add("back");
    leaf.inert = true;
    this.book.append(leaf);
    this.#run(leaf, [{ transform: "rotateY(0)" }, { transform: `rotateY(${-180 * way}deg)` }], done);
  }

  #slide(old, forward, done) {
    const held = forward ? [] : [this.#hold(this.left, old[0]), this.#hold(this.right, old[1])];
    const leaf = make("div.leaf.single", ...(forward ? old : held.map((h) => h.fresh)));
    leaf.inert = true;
    this.book.append(leaf);
    const frames = [{ transform: "rotateY(0)" }, { transform: "rotateY(-105deg)" }];
    this.#run(leaf, forward ? frames : frames.reverse(), () => {
      for (const { release } of held) release();
      done();
    });
  }

  #run(leaf, frames, done) {
    this.pages.inert = true;
    const animation = leaf.animate(frames, { ...TURN, fill: "forwards" });
    const end = () => {
      if (this.leaf !== turning) return;
      this.leaf = null;
      this.pages.inert = false;
      done();
      leaf.remove();
    };
    const turning = { finish: end };
    this.leaf = turning;
    animation.finished.then(end, end);
  }

  #show() {
    const item = this.items[this.at - 1];
    const [left, right] = item ? [this.#cover(item), this.#sheet(item)] : [this.#welcome(), this.#index()];
    this.left.replaceChildren(...left);
    this.right.replaceChildren(...right);
    this.pages.scrollTop = this.left.scrollTop = this.right.scrollTop = 0;
    this.number.textContent = item ? `${item.label} · ${this.at}/${this.items.length}` : t("library.contents");
    this.back.disabled = this.at === 0;
    this.next.disabled = this.at === this.items.length;
    this.left.classList.toggle("turns", !this.back.disabled);
    this.right.classList.toggle("turns", !this.next.disabled);
    this.tabs.forEach((tab, i) => {
      const { name, from, to } = this.parts[i];
      tab.textContent = t(name);
      if (this.at > from && this.at <= to) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    });
    for (const canvas of this.right.querySelectorAll("canvas")) paintDisk(canvas, item);
  }

  #welcome() {
    const stack = make("div.stack", ...["zzt", "space", "zork1"].map((id) => picture({ id }, "svg", "")));
    return [make("h1", folderTitle(this.items)), make("p", t("library.what", { count: this.items.length })), stack, make("p.small.legal", t("library.legal"))];
  }

  #index() {
    const entry = (item) => {
      const button = make("button", picture(item, "svg", ""), item.label);
      button.type = "button";
      button.dataset.page = item.id;
      return make("li", button);
    };
    const parts = this.parts.flatMap(({ name, from, to }) => [make("h3", t(name)), make("ol", ...this.items.slice(from, to).map(entry))]);
    return [make("h2", t("library.contents")), make("div.index", ...parts)];
  }

  #cover(item) {
    return [make("figure.cover", picture(item, "svg", t("library.cover", { program: item.label })))];
  }

  #sheet(item) {
    const inside = this.inDrive(item);
    const take = make("button.take", make("span.sleeve", make("canvas"), make("i")), make("b", t(inside ? "library.taken" : "library.take")));
    take.type = "button";
    take.dataset.shelf = item.id;
    take.classList.toggle("empty", inside);
    take.setAttribute("aria-label", `${take.textContent}: ${item.label}`);
    const commands = item.commands.flatMap((command) => [" ", make("code", command)]);
    const origins = item.programs.map((program) => make("li",
      `${program.name} · `, link(program.text, program.license), " · ", link(program.source, t("about.source"))));
    const page = link(`https://felipebossolani.github.io/bleedos/play/${PLAYS.find((play) => play.disk === item.id).slug}/`, t("library.page"));
    const restore = this.isKept(item) ? make("button.restore", t("library.restore")) : null;
    if (restore) Object.assign(restore, { type: "button" }).dataset.restore = item.id;
    return [
      make("p.genre", t(item.genre)),
      make("h2", item.label),
      item.title ? make("p.title", item.title) : null,
      make("p.maker", [item.maker, item.year].filter(Boolean).join(" · ")),
      make("p", t(item.text)),
      make("div.show", make("figure.crt", make("div.tube", picture(item, "png", t("library.screen", { program: item.label })))), take),
      make("p.type", t("library.type"), ...commands),
      make("ul.small", ...origins, make("li", page)),
      restore,
    ].filter(Boolean);
  }
}
