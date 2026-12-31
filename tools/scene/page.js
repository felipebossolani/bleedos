// Runs inside Chrome: prepares the textures, accumulates samples, returns a picture.

const KEY = 1.86; // pitch in cm
const BOARD = { x: 47, z: 17 };

/** Our own 84 key layout: x and z in key units, width, legend, tone. */
function keyList() {
  const list = [];
  const row = (z, x, keys) => {
    for (const key of keys) {
      const [legend, width = 1, tone = 0] = Array.isArray(key) ? key : [key];
      if (legend !== null) list.push({ x, z, width, depth: 1, legend, tone });
      x += width;
    }
  };
  for (let i = 0; i < 10; i++) {
    list.push({ x: i % 2, z: (i / 2) | 0, width: 1, depth: 1, legend: `F${i + 1}`, tone: 1 });
  }
  row(0, 2.5, [["Esc", 1, 1], ..."1234567890-=", ["\\"], ["←", 1.5, 1]]);
  row(1, 2.5, [["Tab", 1.5, 1], ..."QWERTYUIOP[]", ["Enter", 2, 1]]);
  row(2, 2.5, [["Ctrl", 1.75, 1], ..."ASDFGHJKL;'", ["`"], ["", 1.75, 1]]);
  row(3, 2.5, [["Shift", 2.25, 1], ..."ZXCVBNM,./", ["Shift", 2.25, 1], ["*", 1, 1]]);
  row(4, 2.5, [["Alt", 2, 1], [null, 0.5], ["", 9.5, 0], [null, 0.5], ["Caps", 3, 1]]);
  row(0, 18.6, [["Num", 2, 1], ["Scroll", 2, 1]]);
  row(1, 18.6, ["7", "8", "9", ["-", 1, 1]]);
  row(2, 18.6, ["4", "5", "6", ["+", 1, 1]]);
  row(3, 18.6, ["1", "2", "3", ["", 1, 1]]);
  row(4, 18.6, [["0", 2], [".", 1], ["", 1, 1]]);
  const width = 22.6 * KEY;
  const left = (BOARD.x - width) / 2;
  const top = (BOARD.z - 5 * 2.55) / 2;
  return list.map((k) => ({
    ...k,
    x0: left + k.x * KEY + 0.07, x1: left + (k.x + k.width) * KEY - 0.07,
    z0: top + k.z * 2.55 + 0.1, z1: top + (k.z + 1) * 2.55 - 0.1,
  }));
}

function keyHeights(keys) {
  const w = 1880, h = 680;
  const data = new Float32Array(w * h);
  for (const k of keys) {
    const [i0, i1] = [k.x0, k.x1].map((v) => Math.round((v / BOARD.x) * w));
    const [j0, j1] = [k.z0, k.z1].map((v) => Math.round((v / BOARD.z) * h));
    for (let j = j0; j < j1; j++) {
      for (let i = i0; i < i1; i++) {
        const x = (i / w) * BOARD.x, z = (j / h) * BOARD.z;
        const edge = Math.min(x - k.x0, k.x1 - x, z - k.z0, k.z1 - z);
        // Steep sides, a soft shoulder and a shallow dish on top.
        const side = Math.min(1, Math.max(0, edge / 0.3));
        const rise = side * side * (3 - 2 * side);
        const cx = (x - (k.x0 + k.x1) / 2) / ((k.x1 - k.x0) / 2);
        data[j * w + i] = 1.25 * rise + 0.1 * cx * cx * rise;
      }
    }
  }
  return { data, w, h };
}

function legendSheet(keys) {
  const canvas = new OffscreenCanvas(1880, 680);
  const g = canvas.getContext("2d");
  const s = canvas.width / BOARD.x;
  g.fillStyle = "#3a3630";
  g.fillRect(0, 0, canvas.width, canvas.height);
  for (const k of keys) {
    g.fillStyle = k.tone ? "#a69c88" : "#d8ceb4";
    g.fillRect(k.x0 * s, k.z0 * s, (k.x1 - k.x0) * s, (k.z1 - k.z0) * s);
    g.fillStyle = "#2b2722";
    g.font = `600 ${k.legend.length > 1 ? 19 : 32}px "Helvetica Neue", Helvetica, sans-serif`;
    g.textBaseline = "top";
    g.fillText(k.legend, (k.x0 + 0.38) * s, (k.z0 + 0.42) * s);
  }
  return canvas;
}

/** Printing on the fronts of the monitor and the case. 38 x 38 cm. */
function decalSheet() {
  const canvas = new OffscreenCanvas(2048, 2048);
  const g = canvas.getContext("2d");
  const s = 2048 / 38;
  const at = (x, y) => [(x + 19) * s, y * s];
  g.translate(0, 0);
  const write = (text, x, y, size, color, { weight = 600, align = "left", spacing = 0 } = {}) => {
    const [px, py] = at(x, y);
    g.save();
    g.translate(px, py);
    g.scale(1, -1); // the texture grows upwards
    g.font = `${weight} ${size * s}px "Helvetica Neue", Helvetica, sans-serif`;
    g.letterSpacing = `${spacing * s}px`;
    g.textAlign = align;
    g.fillStyle = color;
    g.fillText(text, 0, 0);
    g.restore();
  };
  const plate = (x0, y0, x1, y1, color) => {
    g.fillStyle = color;
    g.fillRect(...at(x0, y0), (x1 - x0) * s, (y1 - y0) * s);
  };
  const ink = "#1d1a16";
  plate(-17.8, 7.35, -8.0, 8.75, "#0d0c0b");
  plate(-17.8, 7.35, -17.35, 8.75, "#3a0504");
  write("BleeDOS", -16.9, 7.68, 1.0, "#a59b85", { weight: 700, spacing: 0.02 });
  write("PC", -11.6, 7.68, 1.0, "#766e5f", { weight: 300 });
  write("BleeDOS", -15.0, 11.32, 0.72, ink, { weight: 700, spacing: 0.03 });
  write("TURBO", -4.5, 7.15, 0.5, ink, { align: "center", spacing: 0.04 });
  write("POWER", 0.6, 7.15, 0.5, ink, { align: "center", spacing: 0.04 });
  write("A", 17.2, 5.75, 0.62, "#807868", { align: "center" });
  write("B", 17.2, 1.6, 0.62, "#807868", { align: "center" });
  write("COLOR", 7.9, 11.42, 0.42, ink, { align: "right", spacing: 0.03 });
  // Corners of a frame: the sign for full screen.
  g.strokeStyle = "#0f0e0c";
  g.lineWidth = 0.09 * s;
  for (const [x, y, dx, dy] of [[13.1, 11.35, 1, 1], [13.9, 11.35, -1, 1], [13.1, 11.85, 1, -1], [13.9, 11.85, -1, -1]]) {
    g.beginPath();
    g.moveTo(...at(x + dx * 0.25, y));
    g.lineTo(...at(x, y));
    g.lineTo(...at(x, y + dy * 0.18));
    g.stroke();
  }
  return canvas;
}

window.renderScene = async ({ shader, width, height, samples, light, eye, view, exposure, type, quality, area = [0, 0, 1, 1], over }) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true, powerPreference: "high-performance" });
  if (!gl.getExtension("EXT_color_buffer_float") || !gl.getExtension("OES_texture_float_linear")) throw new Error("no float textures");
  const vertex = `#version 300 es
    in vec2 p; out vec2 uv; void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;
  const make = (fragment) => {
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const s = gl.createShader(kind);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(program, s);
    }
    gl.bindAttribLocation(program, 0, "p");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    return program;
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const texture = (unit, set, filter) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    set();
    for (const [k, v] of [["MIN_FILTER", filter], ["MAG_FILTER", filter], ["WRAP_S", gl.CLAMP_TO_EDGE], ["WRAP_T", gl.CLAMP_TO_EDGE]]) {
      gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}`], v);
    }
    return t;
  };
  const keys = keyList();
  const heights = keyHeights(keys);
  const sheet = (source) => () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
  texture(1, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, heights.w, heights.h, 0, gl.RED, gl.FLOAT, heights.data), gl.LINEAR);
  texture(2, sheet(legendSheet(keys)), gl.LINEAR);
  texture(3, sheet(decalSheet()), gl.LINEAR);
  const targets = [0, 1].map(() => {
    const t = texture(0, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, height, 0, gl.RGBA, gl.FLOAT, null), gl.NEAREST);
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f };
  });

  const program = make(shader);
  const u = (name) => gl.getUniformLocation(program, name);
  gl.useProgram(program);
  ["before", "keys", "legends", "decals"].forEach((name, i) => gl.uniform1i(u(name), i));
  gl.uniform2f(u("resolution"), width, height);
  gl.uniform3f(u("eye"), ...eye);
  gl.uniform4f(u("view"), ...view);
  gl.uniform1i(u("light"), light);
  gl.viewport(0, 0, width, height);
  gl.enable(gl.SCISSOR_TEST);
  gl.activeTexture(gl.TEXTURE0);
  // Small tiles, so the system never thinks that the GPU is stuck.
  const tile = 400;
  const [ax0, ay0, ax1, ay1] = [area[0] * width, (1 - area[3]) * height, area[2] * width, (1 - area[1]) * height].map(Math.round);
  for (let n = 0; n < samples; n++) {
    const [from, to] = n % 2 ? [targets[1], targets[0]] : [targets[0], targets[1]];
    gl.bindTexture(gl.TEXTURE_2D, from.t);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.f);
    gl.uniform1i(u("frame"), n);
    for (let y = ay0; y < ay1; y += tile) {
      for (let x = ax0; x < ax1; x += tile) {
        gl.scissor(x, y, Math.min(tile, ax1 - x), Math.min(tile, ay1 - y));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.flush();
    }
    if (n % 4 === 3) {
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4));
      await new Promise((resolve) => setTimeout(resolve));
    }
  }

  const develop = make(`#version 300 es
    precision highp float; uniform sampler2D sum; uniform float exposure; uniform int plain; out vec4 color;
    float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    vec3 get(ivec2 p) { vec4 s = texelFetch(sum, clamp(p, ivec2(0), textureSize(sum, 0) - 1), 0); return s.rgb / s.a; }
    void main() {
      ivec2 at = ivec2(gl_FragCoord.xy);
      vec3 mid = get(at), total = vec3(0.0); float weight = 0.0;
      // Removes what is left of the noise and keeps the edges.
      for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
        vec3 c = get(at + ivec2(x, y));
        vec3 d = (sqrt(c) - sqrt(mid)) / (sqrt(mid) + 0.08);
        float w = exp(-dot(d, d) * 130.0 - float(x * x + y * y) * 0.35);
        total += c * w; weight += w;
      }
      vec3 c = total / weight * exposure;
      if (plain == 0) {
        vec2 v = gl_FragCoord.xy / vec2(textureSize(sum, 0)) - 0.5;
        c *= 1.0 - dot(v, v) * 0.55;
        c = pow(film(c), vec3(1.0 / 2.2));
        // Faded print: warm shadows, soft whites, fine grain.
        c = mix(vec3(0.035, 0.027, 0.024), vec3(0.985, 0.965, 0.92), c);
        c += (h(gl_FragCoord.xy) - 0.5) * 0.022;
      } else c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
      color = vec4(c, 1.0);
    }`);
  gl.disable(gl.SCISSOR_TEST);
  gl.useProgram(develop);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, targets[samples % 2].t);
  gl.uniform1i(gl.getUniformLocation(develop, "sum"), 0);
  gl.uniform1f(gl.getUniformLocation(develop, "exposure"), exposure);
  gl.uniform1i(gl.getUniformLocation(develop, "plain"), light === 2 ? 1 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  let result = canvas;
  if (over) {
    // Only one area is new: it goes over the old picture with soft edges.
    const old = await createImageBitmap(await (await fetch(over)).blob());
    const soft = document.createElement("canvas");
    soft.width = width;
    soft.height = height;
    const s = soft.getContext("2d");
    const edge = width * 0.012;
    const [left, top, right, bottom] = [ax0, height - ay1, ax1, height - ay0];
    s.filter = `blur(${edge / 2}px)`;
    // An edge on the border of the picture stays hard.
    const out = (at, limit, sign) => (at === limit ? sign * edge * 4 : -sign * edge);
    const [x0, y0, x1, y1] = [left + out(left, 0, -1), top + out(top, 0, -1), right + out(right, width, 1), bottom + out(bottom, height, 1)];
    s.fillRect(x0, y0, x1 - x0, y1 - y0);
    s.filter = "none";
    s.globalCompositeOperation = "source-in";
    s.drawImage(canvas, 0, 0);
    result = document.createElement("canvas");
    result.width = width;
    result.height = height;
    const g = result.getContext("2d");
    g.drawImage(old, 0, 0, width, height);
    g.drawImage(soft, 0, 0);
  }
  const blob = await new Promise((resolve) => result.toBlob(resolve, type, quality));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
};
