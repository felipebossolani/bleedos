// A thin wrapper around the emulator module. It runs in the worker and in the tests.
import { isGraphics } from "./picture.js";

export const DISK_SIZE = 368640;
const RAM_SIZE = 1048576;
const VIDEO = 0xb8000;
const SCREEN_BYTES = 80 * 25 * 2;
const CARD_BYTES = 16384;
const MISSING = 0xffffffff;

export const ATTRIBUTE_HIDDEN = 0x02;
export const ATTRIBUTE_SYSTEM = 0x04;
export const ATTRIBUTE_ARCHIVE = 0x20;

export const EVENT = { SPEAKER: 1, BEEP: 2, DISK: 3, BOOT: 4 };

export class Core {
  static async create(wasm) {
    const { instance } = await WebAssembly.instantiate(wasm, {});
    return new Core(instance.exports);
  }

  constructor(exports) {
    this.x = exports;
    exports.__wasm_call_ctors?.();
    const size = exports.machine_size() >>> 0;
    this.m = this.#alloc(size);
    this.bytes().fill(0, this.m, this.m + size);
    // A file can be as large as the disk.
    this.scratchSize = DISK_SIZE;
    this.scratch = this.#alloc(this.scratchSize);
    exports.machine_set_speed(this.m, 1);
  }

  #alloc(size) {
    const at = this.x.blood_alloc(size, 16) >>> 0;
    if (!at) throw new Error("out of memory");
    return at;
  }

  /** Always a fresh view: the memory may have grown. */
  bytes() {
    return new Uint8Array(this.x.memory.buffer);
  }

  ram() {
    return new Uint8Array(this.x.memory.buffer, this.m, RAM_SIZE);
  }

  screen() {
    return new Uint8Array(this.x.memory.buffer, this.m + VIDEO, SCREEN_BYTES);
  }

  /** What the color card shows: its registers and as much of its memory as they use. */
  picture() {
    const card = this.x.machine_card(this.m) >>> 0;
    return { card, cells: new Uint8Array(this.x.memory.buffer, this.m + VIDEO, isGraphics(card) ? CARD_BYTES : SCREEN_BYTES) };
  }

  disk(drive) {
    return new Uint8Array(this.x.memory.buffer, this.m + RAM_SIZE + drive * DISK_SIZE, DISK_SIZE);
  }

  /** `date` is the local time that DOS will see. */
  powerOn(date, { fast = false } = {}) {
    const { days, ticks } = dosClock(date);
    this.x.machine_power_on(this.m, days, ticks, fast ? 1 : 0);
  }

  run(cycles) {
    return this.x.machine_run(this.m, cycles) >>> 0;
  }

  setSpeed(speed) {
    this.x.machine_set_speed(this.m, speed);
  }

  skipBoot() {
    this.x.machine_skip_boot(this.m);
  }

  key(code) {
    return this.x.machine_key(this.m, code) !== 0;
  }

  waiting() {
    return this.x.machine_waiting(this.m) !== 0;
  }

  keyWaits() {
    return this.x.machine_key_waits(this.m) >>> 0;
  }

  cursor() {
    const packed = this.x.machine_cursor(this.m) >>> 0;
    return { offset: packed & 0xffff, start: (packed >>> 24) & 0x3f, end: (packed >>> 16) & 0x1f };
  }

  time() {
    return this.x.machine_time(this.m) >>> 0;
  }

  events() {
    const count = this.x.machine_events(this.m, this.scratch, 1024) >>> 0;
    const raw = new Uint32Array(this.x.memory.buffer, this.scratch, count);
    const list = [];
    for (let i = 0; i < count; i += 4) {
      list.push({ kind: raw[i], a: raw[i + 1], b: raw[i + 2], time: raw[i + 3] });
    }
    return list;
  }

  memoryMap() {
    const free = this.x.machine_memory_map(this.m, this.scratch, 640) >>> 0;
    return { blocks: this.bytes().slice(this.scratch, this.scratch + 640), free };
  }

  insertDisk(drive, image, { writeProtected = false } = {}) {
    if (image) {
      if (image.length !== DISK_SIZE) throw new Error("wrong disk size");
      this.disk(drive).set(image);
    }
    this.x.disk_insert(this.m, drive, writeProtected ? 1 : 0);
  }

  ejectDisk(drive) {
    this.x.disk_eject(this.m, drive);
    return this.disk(drive).slice();
  }

  formatDisk(drive) {
    this.x.disk_format(this.m, drive);
  }

  addFile(drive, name, data, { attribute = ATTRIBUTE_ARCHIVE, date = DOS_BIRTHDAY } = {}) {
    const nameBytes = new TextEncoder().encode(name);
    if (nameBytes.length + data.length > this.scratchSize - 16) throw new Error("file too large");
    const memory = this.bytes();
    memory.set(nameBytes, this.scratch);
    memory.set(data, this.scratch + 16);
    const status = this.x.disk_add_file(
      this.m, drive, this.scratch, nameBytes.length, this.scratch + 16, data.length,
      attribute, dosStamp(date),
    );
    if (status !== 0) throw new Error(`cannot add ${name}: ${status}`);
  }

  readFile(drive, name) {
    const nameBytes = new TextEncoder().encode(name);
    this.bytes().set(nameBytes, this.scratch);
    const size = this.x.disk_read_file(
      this.m, drive, this.scratch, nameBytes.length, this.scratch + 16, this.scratchSize - 16,
    ) >>> 0;
    if (size === MISSING) return null;
    return this.bytes().slice(this.scratch + 16, this.scratch + 16 + size);
  }
}

/** The date on the Microsoft files of this release. */
export const DOS_BIRTHDAY = new Date(1983, 2, 8, 12, 0, 0);

const DAY = 86400000;

/** Uses the calendar fields, so time zones and daylight saving do not matter. */
export function dosClock(date) {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const seconds = date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds();
  return {
    days: Math.round((day - Date.UTC(1980, 0, 1)) / DAY),
    ticks: Math.floor((seconds * 1193182) / 65536),
  };
}

export function dosStamp(date) {
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  return ((day << 16) | time) >>> 0;
}
