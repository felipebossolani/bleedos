// Draws the 80x25 text screen as a CRT: glow, scanlines, curved glass and a
// phosphor trail. The text itself is always sampled sharp.

const WIDTH = 640;
const HEIGHT = 400;

export const PHOSPHORS = {
  green: [0.3, 1.0, 0.42],
  amber: [1.0, 0.66, 0.16],
  blood: [1.0, 0.16, 0.13],
};

/** How bright each of the 16 colors of the card looks on a screen of one color. */
const INK = [0, 120, 170, 185, 140, 155, 175, 208, 110, 190, 225, 235, 205, 215, 245, 255];
const PAPER = [0, 34, 72, 86, 46, 58, 80, 208];

/** The light of the text and of what is behind it, for one attribute of the card. */
export function shades(attribute) {
  const [ink, paper] = [INK[attribute & 15], PAPER[(attribute >> 4) & 7]];
  // Two colors can look the same here: the text must still be read, unless it hides on purpose.
  if (Math.abs(ink - paper) >= 60 || (attribute & 7) === ((attribute >> 4) & 7)) return [ink, paper];
  return [paper > 100 ? 40 : paper + 110, paper];
}

const VERTEX = `#version 300 es
in vec2 p; out vec2 uv;
void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

// One channel of light per phosphor dot. It lights at once and fades slowly.
const DECAY = `#version 300 es
precision highp float;
uniform sampler2D text, before; uniform float keep; in vec2 uv; out vec4 color;
void main() {
  float now = texture(text, vec2(uv.x, 1.0 - uv.y)).r;
  float old = texture(before, uv).r * keep - 0.004;
  color = vec4(max(now, old), 0.0, 0.0, 1.0);
}`;

const BLUR = `#version 300 es
precision highp float;
uniform sampler2D source; uniform vec2 delta; in vec2 uv; out vec4 color;
void main() {
  float sum = texture(source, uv).r * 0.2;
  for (int i = 1; i <= 5; i++) {
    float w = 0.16 * (1.0 - float(i) * 0.15);
    sum += (texture(source, uv + delta * float(i)).r + texture(source, uv - delta * float(i)).r) * w;
  }
  color = vec4(sum, 0.0, 0.0, 1.0);
}`;

const TUBE = `#version 300 es
precision highp float;
uniform sampler2D light, glow; uniform vec2 size; uniform vec3 phosphor;
uniform float curve, lines, power, flicker; in vec2 uv; out vec4 color;
const vec2 TEXT = vec2(${WIDTH}.0, ${HEIGHT}.0);
// Nearest pixel with an edge exactly one screen pixel wide.
float sharp(vec2 at) {
  vec2 pixel = at * TEXT;
  vec2 width = max(fwidth(pixel), vec2(0.0001));
  vec2 seam = floor(pixel + 0.5);
  pixel = seam + clamp((pixel - seam) / width, -0.5, 0.5);
  return texture(light, pixel / TEXT).r;
}
// On a small monitor several dots share one screen pixel: average them all.
float dots(vec2 at) {
  vec2 step_ = fwidth(at);
  if (step_.y * TEXT.y < 1.05) return sharp(at);
  float sum = 0.0;
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
    sum += texture(light, at + (vec2(x, y) - 1.5) * 0.25 * step_).r;
  }
  return min(1.0, sum / 16.0 * 1.35);
}
void main() {
  vec2 c = uv * 2.0 - 1.0;
  c *= 1.0 + curve * vec2(0.022, 0.030) * (c.yx * c.yx);
  // The picture does not touch the edge of the glass.
  vec2 at = (c * vec2(1.05, 1.06)) * 0.5 + 0.5;
  float inside = step(0.0, at.x) * step(at.x, 1.0) * step(0.0, at.y) * step(at.y, 1.0);
  float text = dots(at) * inside;
  float beam = 1.0;
  if (lines > 0.0) {
    float row = fract(at.y * TEXT.y);
    beam = 1.0 - lines * smoothstep(0.25, 0.5, abs(row - 0.5));
  }
  vec2 out_ = max(abs(at - 0.5) - 0.5, 0.0);
  float halo = texture(glow, at).r * exp(-dot(out_, vec2(70.0)));
  vec2 far = abs(c);
  float edge = 1.0 - 0.22 * dot(c * c, c * c) * 0.5 * curve;
  float raster = 0.018 * inside * beam;
  float value = (text * beam * 0.98 + halo * 0.24 + raster) * edge * flicker * power;
  float glass = 1.0 - smoothstep(0.985, 1.02, max(far.x, far.y));
  vec3 hot = mix(phosphor, vec3(1.0), 0.28 * text);
  color = vec4(hot * value * glass, 1.0);
}`;

export class Screen {
  constructor(canvas, font) {
    this.canvas = canvas;
    this.font = font;
    this.pixels = new Uint8Array(WIDTH * HEIGHT);
    this.cells = new Uint8Array(4000);
    this.cursor = { offset: 0, start: 6, end: 7 };
    this.phosphor = "green";
    this.powered = false;
    this.power = 0;
    this.quiet = matchMedia("(prefers-reduced-motion: reduce)");
    this.smoothUntil = 0;
    this.trailUntil = 0;
    this.drawnAt = 0;
    this.blink = false;
    this.gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: false });
    if (this.gl) this.#setup();
    else this.plain = canvas.getContext("2d");
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    canvas.addEventListener("webglcontextrestored", () => {
      this.#setup();
      this.#change();
    });
    this.quiet.addEventListener("change", () => this.#change());
    new ResizeObserver(() => this.#resize()).observe(canvas);
    this.#resize();
    setInterval(() => {
      if (!this.powered && !this.blink) return;
      this.blink = this.powered && !this.blink;
      this.#change(false);
    }, 267);
  }

  /** Something new to show. Only text gets every frame; a blink needs a few. */
  #change(smooth = true) {
    const now = performance.now();
    this.dirty = true;
    this.trailUntil = now + 400;
    if (smooth) this.smoothUntil = now + 450;
    this.#ask();
  }

  #ask() {
    clearTimeout(this.later);
    this.asked ||= requestAnimationFrame((now) => this.#frame(now));
  }

  #program(fragment) {
    const gl = this.gl;
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, "p");
    gl.linkProgram(program);
    const uniforms = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const { name } = gl.getActiveUniform(program, i);
      uniforms[name] = gl.getUniformLocation(program, name);
    }
    return { program, uniforms };
  }

  #texture(width, height, filter) {
    const gl = this.gl;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, width, height, 0, gl.RED, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [["MIN_FILTER", filter], ["MAG_FILTER", filter], ["WRAP_S", gl.CLAMP_TO_EDGE], ["WRAP_T", gl.CLAMP_TO_EDGE]]) {
      gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}`], v);
    }
    const target = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, target, width, height };
  }

  #setup() {
    const gl = this.gl;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.decay = this.#program(DECAY);
    this.blur = this.#program(BLUR);
    this.tube = this.#program(TUBE);
    this.text = this.#texture(WIDTH, HEIGHT, gl.NEAREST);
    this.lights = [this.#texture(WIDTH, HEIGHT, gl.LINEAR), this.#texture(WIDTH, HEIGHT, gl.LINEAR)];
    this.glows = [this.#texture(WIDTH / 2, HEIGHT / 2, gl.LINEAR), this.#texture(WIDTH / 2, HEIGHT / 2, gl.LINEAR)];
  }

  #resize() {
    const ratio = Math.min(devicePixelRatio || 1, 3);
    const width = Math.max(1, Math.round(this.canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(this.canvas.clientHeight * ratio));
    if (width === this.canvas.width && height === this.canvas.height) return;
    this.canvas.width = width;
    this.canvas.height = height;
    this.#change();
  }

  show(cells, cursor) {
    this.cells.set(cells);
    this.cursor = cursor;
    this.#change();
  }

  setPower(value) {
    this.powered = value;
    this.#change();
  }

  setPhosphor(name) {
    this.phosphor = name in PHOSPHORS ? name : "green";
    this.#change();
  }

  #paint(blink) {
    const { pixels, cells, font } = this;
    for (let cell = 0; cell < 2000; cell++) {
      const code = cells[cell * 2] * 16;
      const attribute = cells[cell * 2 + 1];
      const [ink, paper] = shades(attribute);
      const at = ((cell / 80) | 0) * 16 * WIDTH + (cell % 80) * 8;
      const underCursor = blink && cell === this.cursor.offset && this.cursor.start < 32;
      for (let y = 0; y < 16; y++) {
        let row = font[code + y];
        let light = ink;
        // The cursor shape counts 8 lines per character.
        if (underCursor && y >= this.cursor.start * 2 && y <= this.cursor.end * 2 + 1) {
          row = 0xff;
          light = Math.max(ink, 208);
        }
        const from = at + y * WIDTH;
        for (let x = 0; x < 8; x++) pixels[from + x] = row & (0x80 >> x) ? light : paper;
      }
    }
  }

  #frame(now) {
    this.asked = 0;
    const calm = this.quiet.matches;
    const frames = Math.min(8, Math.max(0.2, (now - this.drawnAt) / 16.7));
    this.drawnAt = now;
    const goal = this.powered ? 1 : 0;
    const speed = calm ? 1 : (this.powered ? 0.035 : 0.12) * frames;
    this.power += Math.max(-speed, Math.min(speed, goal - this.power));
    if (this.dirty) {
      this.dirty = false;
      this.#paint(this.blink);
      this.fresh = true;
    }
    if (this.gl) this.#draw(calm, frames);
    else this.#drawPlain();
    // Nothing moves once the trail is gone: no work, no battery.
    if (this.power !== goal || now < this.smoothUntil) this.#ask();
    else if (now < this.trailUntil) this.later = setTimeout(() => this.#ask(), 60);
  }

  #pass({ program, uniforms }, target, values, textures) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.target ?? null);
    gl.viewport(0, 0, target?.width ?? this.canvas.width, target?.height ?? this.canvas.height);
    gl.useProgram(program);
    Object.entries(textures).forEach(([name, { texture }], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(uniforms[name], unit);
    });
    for (const [name, value] of Object.entries(values)) {
      if (Array.isArray(value)) gl[`uniform${value.length}f`](uniforms[name], ...value);
      else gl.uniform1f(uniforms[name], value);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  #draw(calm, frames) {
    const gl = this.gl;
    if (gl.isContextLost()) return;
    if (this.fresh) {
      this.fresh = false;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.text.texture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, WIDTH, HEIGHT, gl.RED, gl.UNSIGNED_BYTE, this.pixels);
    }
    const [next, before] = this.lights;
    this.lights = [before, next];
    this.#pass(this.decay, next, { keep: calm ? 0 : 0.84 ** frames }, { text: this.text, before });
    const [a, b] = this.glows;
    this.#pass(this.blur, a, { delta: [2 / WIDTH, 0] }, { source: next });
    this.#pass(this.blur, b, { delta: [0, 2 / HEIGHT] }, { source: a });
    // Scanlines need at least two screen pixels each, or they turn into noise.
    const perLine = this.canvas.height / HEIGHT;
    this.#pass(this.tube, null, {
      size: [this.canvas.width, this.canvas.height],
      phosphor: PHOSPHORS[this.phosphor],
      curve: calm ? 0 : 1,
      lines: Math.max(0, Math.min(0.5, (perLine - 1.6) * 0.5)),
      power: this.power * this.power,
      flicker: calm ? 1 : 0.985 + 0.015 * Math.sin(performance.now() / 23),
    }, { light: next, glow: b });
  }

  /** Without WebGL 2 the text still shows, flat and sharp. */
  #drawPlain() {
    const [r, g, b] = PHOSPHORS[this.phosphor];
    const image = new ImageData(WIDTH, HEIGHT);
    for (let i = 0; i < this.pixels.length; i++) {
      const v = this.pixels[i] * this.power;
      image.data.set([v * r, v * g, v * b, 255], i * 4);
    }
    this.sheet ??= new OffscreenCanvas(WIDTH, HEIGHT);
    this.sheet.getContext("2d").putImageData(image, 0, 0);
    this.plain.imageSmoothingEnabled = false;
    this.plain.drawImage(this.sheet, 0, 0, this.canvas.width, this.canvas.height);
  }
}
