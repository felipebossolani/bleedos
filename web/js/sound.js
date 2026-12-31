// Every sound is made here, from noise and oscillators.
import { EVENT } from "./core.js";

const COUNTS_PER_SECOND = 1193182;

export class Sound {
  constructor({ volume, muted }) {
    this.volume = volume;
    this.muted = muted;
    this.tracks = [0, 0];
  }

  /** Browsers allow sound only after a click or a key. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Context) return;
    const ctx = (this.ctx = new Context());
    this.out = ctx.createGain();
    this.out.gain.value = this.#level();
    this.out.connect(ctx.destination);

    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noise = noise;

    // A small speaker inside a metal case.
    this.box = ctx.createBiquadFilter();
    this.box.type = "bandpass";
    this.box.frequency.value = 1500;
    this.box.Q.value = 0.5;
    this.box.connect(this.out);
    this.tone = ctx.createOscillator();
    this.tone.type = "square";
    this.toneGain = ctx.createGain();
    this.toneGain.gain.value = 0;
    this.tone.connect(this.toneGain).connect(this.box);
    this.tone.start();

    this.fanGain = ctx.createGain();
    this.fanGain.gain.value = 0;
    this.fanGain.connect(this.out);
    this.#loop(420, 0.7, 0.34);
    this.#loop(118, 9, 0.9);
  }

  #loop(frequency, q, level) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = q > 1 ? "bandpass" : "lowpass";
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.value = level;
    source.connect(filter).connect(gain).connect(this.fanGain);
    source.start();
  }

  #level() {
    return this.muted ? 0 : (this.volume / 100) ** 2 * 1.4;
  }

  set({ volume = this.volume, muted = this.muted }) {
    this.volume = volume;
    this.muted = muted;
    this.out?.gain.setTargetAtTime(this.#level(), this.ctx.currentTime, 0.02);
  }

  #burst(at, length, frequency, level, q = 1) {
    const { ctx } = this;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.connect(filter).connect(gain).connect(this.out);
    source.start(at, Math.random());
    source.stop(at + length);
  }

  click(level = 0.5) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.#burst(now, 0.03, 2300, level);
    this.#burst(now + 0.012, 0.07, 420, level * 1.4);
  }

  /** A floppy going in or out: a slide and the latch. */
  latch() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.#burst(now, 0.16, 3200, 0.07, 0.6);
    this.#burst(now + 0.17, 0.05, 700, 0.7);
    this.#burst(now + 0.19, 0.03, 1900, 0.35);
  }

  /** A page of the catalog. */
  rustle() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.#burst(now, 0.22, 4200, 0.1, 0.5);
    this.#burst(now + 0.16, 0.2, 2600, 0.12, 0.6);
  }

  fan(on) {
    if (!this.ctx) return;
    this.fanGain.gain.setTargetAtTime(on ? 0.11 : 0, this.ctx.currentTime, on ? 0.7 : 0.45);
    if (!on) this.toneGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.005);
  }

  /** Plays what the emulator did, at the distance in time it did it. */
  play(events, now) {
    if (!this.ctx || this.ctx.state !== "running") return;
    const start = this.ctx.currentTime + 0.04;
    for (const { kind, a, b, time } of events) {
      const at = start + Math.max(-0.035, ((time - now) | 0) / COUNTS_PER_SECOND);
      if (kind === EVENT.BEEP) this.#beep(at, a ? 0.22 : 0.16);
      else if (kind === EVENT.SPEAKER) this.#speaker(at, a, b);
      else if (kind === EVENT.DISK) this.#disk(at, a & 1, (a & 0x100) !== 0, a >> 16, b / 1000);
    }
  }

  #beep(at, length) {
    this.tone.frequency.setValueAtTime(896, at);
    this.toneGain.gain.setValueAtTime(0.16, at);
    this.toneGain.gain.setValueAtTime(0, at + length);
  }

  #speaker(at, gate, divisor) {
    if (gate === 3) {
      this.tone.frequency.setValueAtTime(Math.min(12000, COUNTS_PER_SECOND / (divisor || 65536)), at);
      this.toneGain.gain.setValueAtTime(0.16, at);
    } else {
      this.toneGain.gain.setValueAtTime(0, at);
      if (gate === 2) this.#burst(at, 0.012, 1900, 0.13, 1.5);
    }
  }

  #disk(at, drive, write, track, length) {
    const steps = Math.min(14, Math.abs(track - this.tracks[drive]));
    this.tracks[drive] = track;
    // Each step of the head motor is one dull knock.
    for (let i = 0; i < steps; i++) this.#burst(at + i * 0.009, 0.016, drive ? 520 : 460, 0.42, 2);
    const rest = Math.max(0.03, length - steps * 0.009);
    this.#burst(at + steps * 0.009, rest + 0.05, write ? 980 : 760, 0.05, 4);
    this.#burst(at, length + 0.12, 190, 0.12, 3);
  }
}
