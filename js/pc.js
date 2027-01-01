// The page's side of the worker.
import { CARD_PROGRAM, DOS_FILES } from "./disks.js";
import { shelfPath } from "./library.js";

async function get(path) {
  const response = await fetch(new URL(path, import.meta.url));
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.arrayBuffer();
}

export class Pc extends EventTarget {
  static async load() {
    const [wasm, ...files] = await Promise.all([
      get("../bleedos.wasm"),
      ...DOS_FILES.map((name) => get(`../msdos/${name}`)),
      get(`../${CARD_PROGRAM}`),
    ]);
    const names = [...DOS_FILES, CARD_PROGRAM];
    const pc = new Pc();
    pc.send("init", { wasm, files: Object.fromEntries(names.map((name, i) => [name, new Uint8Array(files[i])])) });
    await pc.once("ready");
    return pc;
  }

  constructor() {
    super();
    this.on = false;
    this.nextId = 1;
    this.pending = new Map();
    this.worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
    this.worker.onmessage = ({ data }) => {
      const resolve = this.pending.get(data.id);
      if (resolve) {
        this.pending.delete(data.id);
        resolve(data);
        return;
      }
      if (data.type === "error") console.error(data.message);
      this.dispatchEvent(new MessageEvent(data.type, { data }));
    };
  }

  send(type, data = {}, transfer = []) {
    this.worker.postMessage({ type, ...data }, transfer);
  }

  ask(type, data = {}) {
    const id = this.nextId++;
    return new Promise((resolve) => {
      this.pending.set(id, resolve);
      this.send(type, { id, ...data });
    });
  }

  once(type) {
    return new Promise((resolve) => this.addEventListener(type, (e) => resolve(e.data), { once: true }));
  }

  listen(type, handler) {
    this.addEventListener(type, (e) => handler(e.data));
  }

  async build(kind, { card, about, help, command } = {}) {
    return (await this.ask("build", { kind, card, about, help, command, date: new Date() })).image;
  }

  /** Downloads the programs of a shelf disk and writes them on it. */
  async buildLibrary({ files, batch }) {
    const data = await Promise.all(files.map((file) => get(`../${shelfPath(file)}`)));
    const named = Object.fromEntries(files.map((file, i) => [file.split("/").pop(), new Uint8Array(data[i])]));
    return (await this.ask("build", { kind: "library", files: named, batch, date: new Date() })).image;
  }

  power(value, { fast = false } = {}) {
    this.on = value;
    this.send("power", { value, fast, date: new Date() });
  }

  key(code) {
    this.send("key", { code });
  }

  insert(drive, image) {
    this.send("insert", { drive, image });
  }

  async eject(drive) {
    return (await this.ask("eject", { drive })).image;
  }

  /** The disk in a drive as it is now. */
  async copy(drive) {
    return (await this.ask("copy", { drive })).image;
  }

  turbo(value) {
    this.send("turbo", { value });
  }

  skip() {
    this.send("skip");
  }

  map(value) {
    this.send("map", { value });
  }
}
