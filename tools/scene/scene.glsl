#version 300 es
// A small path tracer. Everything on the desk is an original design.
precision highp float;
precision highp int;

uniform sampler2D before, keys, legends, decals;
uniform vec2 resolution;
uniform int frame, light;        // light: 0 day, 1 night, 2 only the CRT
uniform vec3 eye;
uniform vec4 view;               // left, right, bottom, top on the plane z = 0
in vec2 uv;
out vec4 color;

const float PI = 3.14159265;

uint seed;
float rnd() {
  seed = seed * 747796405u + 2891336453u;
  uint w = ((seed >> ((seed >> 28u) + 4u)) ^ seed) * 277803737u;
  return float((w >> 22u) ^ w) / 4294967295.0;
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * 0.5 + noise(p * 2.03) * 0.25 + noise(p * 4.1) * 0.125 + noise(p * 8.2) * 0.0625; }

float box(vec3 p, vec3 lo, vec3 hi, float r) {
  vec3 q = abs(p - (lo + hi) * 0.5) - (hi - lo) * 0.5 + r;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}
float box2(vec2 p, vec2 lo, vec2 hi, float r) {
  vec2 q = abs(p - (lo + hi) * 0.5) - (hi - lo) * 0.5 + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// Materials
const float WALL = 1.0, DESK = 2.0, BEIGE = 3.0, BLACK = 4.0, GLASS = 5.0, KEYS = 6.0, RED = 7.0,
  GREY = 8.0, MUG = 9.0, BINDER = 10.0, LAMP_OFF = 11.0, TRAY = 12.0, COFFEE = 13.0, PAPER = 14.0,
  FOLDER = 15.0, LABEL = 16.0, TABS = 17.0, PAGES = 18.0, METAL = 19.0;

vec2 best(vec2 a, vec2 b) { return a.x < b.x ? a : b; }

const vec4 KEYBOARD = vec4(-23.5, 13.0, 23.5, 30.0);

vec2 monitor(vec3 p) {
  float shell = box(p, vec3(-18.0, 10.4, -34.0), vec3(18.0, 36.9, 0.7), 0.9);
  // The back gets narrower.
  shell = max(shell, box(p, vec3(-18.0 - p.z * 0.0, 10.4, -34.0), vec3(18.0, 36.9 + min(0.0, (p.z + 9.0) * 0.35), 0.7), 0.6));
  // A sloped frame around the glass.
  float slope = clamp((p.z + 1.4) * 0.5, 0.0, 1.1);
  float hole = max(box2(p.xy, vec2(-15.0 - slope * 0.55, 12.9 - slope * 0.55), vec2(15.0 + slope * 0.55, 35.4 + slope * 0.55), 1.3), -p.z - 2.2);
  shell = max(shell, -hole);
  // A thin line where the two halves of the shell meet, and the lower panel.
  shell = max(shell, -max(abs(p.z + 3.2) - 0.05, -shell - 0.18));
  shell = max(shell, -max(abs(box2(p.xy, vec2(-15.6, 10.85), vec2(15.6, 12.35), 0.25)) - 0.035, abs(p.z - 0.7) - 0.08));
  vec2 r = vec2(shell, BEIGE);
  // Slightly bulged tube.
  vec2 c = (p.xy - vec2(0.0, 24.15)) / vec2(15.0, 11.25);
  float tube = max(p.z + 1.15 + dot(c, c) * 0.42, box2(p.xy, vec2(-15.5, 12.4), vec2(15.5, 35.9), 1.4));
  r = best(r, vec2(tube * 0.95, GLASS));
  // Knob for the color, button for full screen.
  vec3 k = p - vec3(9.6, 11.6, 0.9);
  float knob = max(length(k.xy) - 0.62 + 0.03 * cos(atan(k.y, k.x) * 24.0), abs(k.z) - 0.5);
  r = best(r, vec2(knob * 0.8, GREY));
  r = best(r, vec2(box(p, vec3(12.5, 11.15, 0.4), vec3(14.5, 12.05, 1.0), 0.12), GREY));
  // Foot between the monitor and the case.
  r = best(r, vec2(box(p, vec3(-13.0, 9.4, -28.0), vec3(13.0, 10.6, -1.8), 0.3), BLACK));
  return r;
}

vec2 drive(vec3 p, float y) {
  float face = box(p, vec3(3.6, y, -6.0), vec3(18.2, y + 3.9, 2.1), 0.12);
  float slot = box(p, vec3(4.6, y + 2.1, -4.0), vec3(17.2, y + 2.5, 3.0), 0.1);
  // A dip for the fingers, in the middle of the slot.
  slot = min(slot, box(p, vec3(9.3, y + 1.2, 1.2), vec3(12.5, y + 3.5, 3.0), 0.5));
  face = max(face, -slot);
  face = max(face, -box(p, vec3(4.6, y + 0.45, 2.0), vec3(5.7, y + 0.9, 3.0), 0.05));
  vec2 r = vec2(face, BLACK);
  r = best(r, vec2(box(p, vec3(10.0, y + 1.3, 1.0), vec3(11.8, y + 2.0, 2.75), 0.15), BLACK));
  r = best(r, vec2(box(p, vec3(4.7, y + 0.5, 1.8), vec3(5.6, y + 0.85, 2.12), 0.05), LAMP_OFF));
  return r;
}

vec2 computer(vec3 p) {
  float shell = box(p, vec3(-19.0, 0.6, -38.0), vec3(19.0, 9.6, 2.0), 0.35);
  float bay = box(p, vec3(3.45, 0.95, -8.0), vec3(18.35, 9.3, 4.0), 0.1);
  shell = max(shell, -bay);
  // Vents.
  float row = p.y - 1.9 - 0.72 * clamp(round((p.y - 1.9) / 0.72), 0.0, 6.0);
  float vent = max(max(abs(row) - 0.17, abs(p.x + 12.9) - 4.9), abs(p.z - 2.0) - 0.9);
  shell = max(shell, -vent);
  shell = max(shell, -max(abs(p.y - 9.05) - 0.03, abs(p.z - 2.0) - 0.08) - step(3.0, p.x) * 9.0);
  shell = max(shell, -box(p, vec3(-0.65, 1.45, 1.5), vec3(1.85, 4.75, 3.0), 0.12));
  shell = max(shell, -box(p, vec3(-5.55, 2.05, 1.5), vec3(-3.45, 3.75, 3.0), 0.12));
  vec2 r = vec2(shell, BEIGE);
  r = best(r, vec2(box(p, vec3(-17.0, 0.9, -30.0), vec3(17.0, 9.0, 0.9), 0.2), BLACK));
  r = best(r, drive(p, 5.25));
  r = best(r, drive(p, 1.1));
  // Rocker switch, tilted.
  vec3 s = p - vec3(0.6, 3.1, 2.0);
  s.yz = mat2(0.985, 0.174, -0.174, 0.985) * s.yz;
  r = best(r, vec2(box(s, vec3(-1.05, -1.45, -0.6), vec3(1.05, 1.45, 0.35), 0.12), RED));
  r = best(r, vec2(box(p, vec3(-5.4, 2.2, 1.0), vec3(-3.6, 3.6, 2.45), 0.15), GREY));
  r = best(r, vec2(length((p - vec3(0.6, 6.45, 1.95))) - 0.27, LAMP_OFF));
  r = best(r, vec2(length((p - vec3(-4.5, 6.45, 1.95))) - 0.27, LAMP_OFF));
  float feet = max(max(abs(abs(p.x) - 16.0) - 1.2, abs(p.z + 1.0) - 1.2), max(p.y - 0.7, -p.y));
  return best(r, vec2(feet, BLACK));
}

float keySlope(float z) { return mix(3.3, 1.7, (z - KEYBOARD.y) / (KEYBOARD.w - KEYBOARD.y)); }

vec2 keyboard(vec3 p) {
  float bound = box(p, vec3(KEYBOARD.x, 0.0, KEYBOARD.y), vec3(KEYBOARD.z, 5.0, KEYBOARD.w), 0.0);
  if (bound > 1.0) return vec2(bound, BEIGE);
  float top = keySlope(p.z);
  float body = box(p, vec3(KEYBOARD.x, 0.1, KEYBOARD.y), vec3(KEYBOARD.z, 9.0, KEYBOARD.w), 0.5);
  body = max(body, (p.y - top) * 0.99);
  vec2 at = (p.xz - KEYBOARD.xy) / (KEYBOARD.zw - KEYBOARD.xy);
  float rise = textureLod(keys, at, 0.0).r;
  // Below zero the plate is cut away around the keys.
  float key = (p.y - top - rise * 1.0 + 0.55) * 0.42;
  key = max(key, box2(p.xz, KEYBOARD.xy + 0.9, KEYBOARD.zw - 0.9, 0.1));
  float well = box2(p.xz, KEYBOARD.xy + vec2(1.0, 1.0), KEYBOARD.zw - vec2(1.0, 1.0), 0.3);
  body = max(body, -max(well, top - 0.55 - p.y));
  return best(vec2(body, BEIGE), vec2(key, KEYS));
}

// The software catalog: a small ring binder that stands in front of the others.
const vec3 FOLDER_LO = vec3(24.6, 0.05, -8.6), FOLDER_HI = vec3(41.4, 22.6, -4.4);

vec2 folder(vec3 p) {
  vec3 lo = FOLDER_LO, hi = FOLDER_HI;
  float bound = box(p, lo - 0.2, hi + vec3(2.6, 0.2, 0.3), 0.0);
  if (bound > 1.0) return vec2(bound, FOLDER);
  float front = box(p, vec3(lo.x, lo.y, hi.z - 0.42), hi, 0.16);
  // The hinge beside the spine.
  front = max(front, 0.09 - length(p.xz - vec2(lo.x + 1.9, hi.z + 0.02)));
  float cover = min(front, box(p, lo, vec3(hi.xy, lo.z + 0.4), 0.16));
  cover = min(cover, box(p, lo, vec3(lo.x + 0.45, hi.yz), 0.2));
  vec2 r = vec2(cover, FOLDER);
  r = best(r, vec2(box(p, vec3(lo.x + 0.5, 0.5, lo.z + 0.5), vec3(hi.x - 0.5, 22.0, hi.z - 0.5), 0.05), PAGES));
  // Dividers, one color each.
  float i = clamp(floor((p.y - 4.2) / 3.7), 0.0, 4.0);
  float y = 4.2 + i * 3.7;
  float z = -5.6 - i * 0.45;
  r = best(r, vec2(box(p, vec3(38.0, y + 0.15, z - 0.05), vec3(43.8, y + 3.4, z + 0.05), 0.04) * 0.8, TABS));
  r = best(r, vec2(box(p, vec3(27.7, 12.0, -4.6), vec3(39.3, 18.8, -4.32), 0.05), LABEL));
  // Metal corners.
  float corner = max(box(p, vec3(39.0, lo.y - 0.04, hi.z - 0.46), hi + vec3(0.05, 0.05, 0.05), 0.16),
    (min(p.y - lo.y, hi.y - p.y) + hi.x - p.x - 2.1) * 0.7071);
  return best(r, vec2(corner, METAL));
}

vec2 things(vec3 p) {
  vec2 r = folder(p);
  // Floppy tray: low front, high back.
  float around = box(p, vec3(-38.5, 0.0, 3.0), vec3(-23.5, 12.0, 16.0), 0.2);
  if (around < 1.5) {
    float tray = box(p, vec3(-38.5, 0.0, 3.0), vec3(-23.5, 6.2 + smoothstep(14.5, 6.0, p.z) * 4.0, 16.0), 0.35);
    tray = max(tray, -box(p, vec3(-38.0, 0.6, 3.5), vec3(-24.0, 20.0, 15.5), 0.2));
    tray = max(tray, -box(p, vec3(-33.0, 5.0, 15.0), vec3(-29.0, 9.0, 17.0), 0.9));
    r = best(r, vec2(tray * 0.9, TRAY));
  } else r = best(r, vec2(around, TRAY));
  // Mug.
  vec3 m = p - vec3(27.5, 0.0, 9.0);
  float outer = max(length(m.xz) - 4.1, abs(m.y - 4.7) - 4.7);
  float mug = max(outer, -max(length(m.xz) - 3.75, 0.5 - m.y)) - 0.06;
  vec3 h = m - vec3(4.3, 4.8, 0.0);
  float handle = max(length(vec2(length(h.xy * vec2(1.0, 0.82)) - 2.1, h.z)) - 0.42, 4.0 - length(m.xz));
  r = best(r, vec2(min(mug, handle), MUG));
  r = best(r, vec2(max(length(m.xz) - 3.8, abs(m.y - 4.0) - 3.9), COFFEE));
  // Binders against the wall.
  float binders = 1e5;
  binders = min(binders, box(p, vec3(24.5, 0.0, -34.0), vec3(29.7, 29.0, -9.0), 0.25));
  binders = min(binders, box(p, vec3(29.9, 0.0, -34.0), vec3(35.1, 29.0, -9.4), 0.25));
  binders = min(binders, box(p, vec3(35.3, 0.0, -34.0), vec3(38.7, 25.5, -11.0), 0.2));
  vec3 t = p - vec3(39.0, 0.0, -10.4);
  t.xy = mat2(0.982, 0.19, -0.19, 0.982) * t.xy;
  binders = min(binders, box(t, vec3(0.2, 0.3, -23.0), vec3(3.4, 25.5, 0.0), 0.2));
  r = best(r, vec2(binders, BINDER));
  // A pad of paper and a pencil.
  vec3 n = p - vec3(32.0, 0.0, 24.0);
  n.xz = mat2(0.96, 0.28, -0.28, 0.96) * n.xz;
  r = best(r, vec2(box(n, vec3(-6.0, 0.0, -8.0), vec3(6.0, 0.8, 8.0), 0.05), PAPER));
  vec3 q = n - vec3(1.0, 1.15, 0.0);
  q.xz = mat2(0.8, 0.6, -0.6, 0.8) * q.xz;
  r = best(r, vec2(max(max(abs(q.y), abs(q.y) * 0.5 + abs(q.x) * 0.866) - 0.33, abs(q.z) - 7.0), RED));
  return r;
}

vec2 map(vec3 p) {
  vec2 r = vec2(p.y, DESK);
  r = best(r, vec2(p.z + 45.0, WALL));
  float near = box(p, vec3(-19.5, 0.0, -38.5), vec3(19.5, 37.5, 3.2), 0.0);
  if (near < 1.0) {
    r = best(r, monitor(p));
    r = best(r, computer(p));
  } else r = best(r, vec2(near, BEIGE));
  r = best(r, keyboard(p));
  return best(r, things(p));
}

vec3 normalAt(vec3 p) {
  vec2 e = vec2(0.004, -0.004);
  return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x);
}

bool hit(vec3 from, vec3 dir, float far, out vec3 at, out float kind) {
  float t = 0.01;
  for (int i = 0; i < 190; i++) {
    at = from + dir * t;
    vec2 d = map(at);
    if (d.x < 0.0008 * (1.0 + t * 0.012)) { kind = d.y; return true; }
    t += d.x;
    if (t > far) return false;
  }
  kind = map(at).y;
  return t < far;
}

struct Surface { vec3 base; float gloss; float rough; vec3 glow; };

Surface surface(float kind, inout vec3 n, vec3 p) {
  Surface s = Surface(vec3(0.5), 0.04, 0.6, vec3(0.0));
  if (kind == WALL) {
    float dirt = fbm(p.xy * 0.05);
    s.base = mix(vec3(0.56, 0.52, 0.43), vec3(0.63, 0.59, 0.49), dirt);
    n = normalize(n + vec3(fbm(p.xy * 2.3) - 0.47, fbm(p.yx * 2.3 + 9.0) - 0.47, 0.0) * 0.12);
    s.gloss = 0.0;
  } else if (kind == DESK) {
    // Walnut veneer: long grain, fine pores.
    vec2 q = vec2(p.x * 0.035, p.z * 0.55);
    float wave = fbm(q + fbm(q * 0.7) * 1.4);
    float grain = fbm(vec2(p.x * 0.10, p.z * 3.2 + wave * 6.0));
    float pores = smoothstep(0.62, 0.8, noise(vec2(p.x * 0.6, p.z * 17.0)));
    s.base = mix(vec3(0.20, 0.098, 0.045), vec3(0.40, 0.225, 0.11), grain * 1.1);
    s.base *= 1.0 - pores * 0.35;
    s.gloss = 0.045; s.rough = 0.16 + grain * 0.12;
  } else if (kind == BEIGE || kind == TRAY || kind == GREY) {
    // Old ABS plastic: fine texture, uneven yellowing, a little dust.
    float age = fbm(p.xy * 0.09 + p.z * 0.05);
    s.base = mix(vec3(0.66, 0.60, 0.47), vec3(0.70, 0.62, 0.45), age);
    if (kind == TRAY) s.base = vec3(0.30, 0.29, 0.26);
    if (kind == GREY) s.base = vec3(0.36, 0.34, 0.30);
    s.base *= 0.95 + 0.07 * noise(p.xy * 5.0 + p.z);
    vec3 g = vec3(noise(p.xy * 22.0), noise(p.yz * 22.0 + 7.0), noise(p.zx * 22.0 + 3.0)) - 0.5;
    n = normalize(n + g * 0.09);
    s.gloss = 0.04; s.rough = 0.42;
    if (n.z > 0.8 && p.y > 0.6 && abs(p.x) < 19.0 && p.z > 0.4 && p.z < 3.0) {
      vec4 d = texture(decals, vec2((p.x + 19.0) / 38.0, p.y / 38.0));
      s.base = mix(s.base, d.rgb, d.a);
    }
  } else if (kind == BLACK) {
    s.base = vec3(0.028, 0.027, 0.026) * (0.9 + 0.3 * noise(p.xy * 9.0));
    vec3 g = vec3(noise(p.xy * 26.0), noise(p.yx * 26.0 + 7.0), 0.5) - 0.5;
    n = normalize(n + g * 0.10);
    s.rough = 0.38;
    if (n.z > 0.8 && p.z > 1.9 && abs(p.x) < 19.0) {
      vec4 d = texture(decals, vec2((p.x + 19.0) / 38.0, p.y / 38.0));
      s.base = mix(s.base, d.rgb, d.a);
    }
  } else if (kind == GLASS) {
    s.base = vec3(0.022, 0.026, 0.023); s.gloss = 0.05; s.rough = 0.03;
    if (light == 2) s.glow = vec3(1.0) * (0.75 + 0.25 * smoothstep(16.0, 4.0, length(p.xy - vec2(0.0, 24.0))));
  } else if (kind == KEYS) {
    vec2 at = (p.xz - KEYBOARD.xy) / (KEYBOARD.zw - KEYBOARD.xy);
    vec4 t = texture(legends, at);
    s.base = t.rgb * t.rgb;
    s.rough = 0.4;
  } else if (kind == RED) {
    s.base = vec3(0.42, 0.022, 0.018); s.rough = 0.25;
  } else if (kind == LAMP_OFF) {
    s.base = vec3(0.13, 0.02, 0.018); s.rough = 0.12; s.gloss = 0.06;
  } else if (kind == MUG) {
    s.base = vec3(0.60, 0.57, 0.50); s.rough = 0.08; s.gloss = 0.06;
    if (p.y > 6.6 && p.y < 7.5) s.base = vec3(0.34, 0.03, 0.025);
  } else if (kind == COFFEE) {
    s.base = vec3(0.022, 0.010, 0.005); s.rough = 0.02; s.gloss = 0.05;
  } else if (kind == BINDER) {
    s.base = p.x < 29.8 ? vec3(0.055, 0.075, 0.13) : p.x < 35.2 ? vec3(0.33, 0.19, 0.05)
      : p.x < 38.9 ? vec3(0.20, 0.19, 0.16) : vec3(0.05, 0.10, 0.075);
    n = normalize(n + (vec3(noise(p.xy * 9.0), noise(p.yx * 9.0 + 4.0), 0.5) - 0.5) * 0.12);
    float c = p.x < 29.8 ? 27.1 : p.x < 35.2 ? 32.5 : 37.0;
    if (p.x < 38.9 && abs(p.x - c) < (p.x < 35.2 ? 1.7 : 1.2) && p.y > 15.0 && p.y < 23.0) {
      s.base = vec3(0.62, 0.58, 0.47);
      float line = abs(fract(p.y * 0.8) - 0.5);
      if (p.y > 16.0 && p.y < 21.0 && line < 0.06) s.base *= 0.6;
      if (p.y > 21.2) s.base = mix(s.base, vec3(0.3, 0.05, 0.04), 0.8);
    }
    s.rough = 0.35;
  } else if (kind == FOLDER) {
    // Red cloth over cardboard.
    float weave = noise(p.xy * vec2(14.0, 5.0)) * 0.5 + noise(p.xy * vec2(5.0, 14.0)) * 0.5;
    s.base = vec3(0.36, 0.030, 0.024) * (0.78 + 0.4 * weave);
    n = normalize(n + (vec3(noise(p.xy * 16.0), noise(p.yx * 16.0 + 4.0), 0.5) - 0.5) * 0.14);
    s.rough = 0.45;
  } else if (kind == LABEL) {
    s.base = vec3(0.68, 0.62, 0.47) * (0.95 + 0.08 * fbm(p.xy * 1.3));
    float rim = abs(box2(p.xy, vec2(28.0, 12.3), vec2(39.0, 18.5), 0.1));
    if (rim < 0.05) s.base = vec3(0.30, 0.03, 0.025);
    s.gloss = 0.02;
  } else if (kind == TABS) {
    float i = clamp(floor((p.y - 4.2) / 3.7), 0.0, 4.0);
    s.base = i < 0.5 ? vec3(0.62, 0.45, 0.10) : i < 1.5 ? vec3(0.15, 0.32, 0.46) : i < 2.5 ? vec3(0.26, 0.42, 0.18)
      : i < 3.5 ? vec3(0.58, 0.24, 0.07) : vec3(0.62, 0.56, 0.42);
    s.gloss = 0.03;
  } else if (kind == PAGES) {
    s.base = vec3(0.66, 0.61, 0.49) * (0.8 + 0.2 * step(0.5, fract(p.z * 9.0)));
    s.gloss = 0.0;
  } else if (kind == METAL) {
    s.base = vec3(0.60, 0.44, 0.17); s.gloss = 0.16; s.rough = 0.3;
  } else if (kind == PAPER) {
    s.base = vec3(0.72, 0.68, 0.52); s.gloss = 0.0;
    float line = abs(fract(dot(p.xz, vec2(-0.28, 0.96)) * 1.1) - 0.5);
    if (n.y > 0.5 && line < 0.05) s.base = mix(s.base, vec3(0.25, 0.35, 0.5), 0.6);
  }
  return s;
}

// The room: a big soft window at the left, behind the viewer.
vec3 room(vec3 dir) {
  if (light == 2) return vec3(0.0);
  vec3 base = light == 0 ? vec3(0.34, 0.31, 0.27) : vec3(0.006, 0.008, 0.014);
  base *= 0.55 + 0.45 * dir.y;
  // Window panes, seen in reflections.
  vec3 w = normalize(vec3(-0.72, 0.42, 0.62));
  vec3 side = normalize(cross(w, vec3(0, 1, 0)));
  vec3 up = cross(side, w);
  vec2 q = vec2(dot(dir, side), dot(dir, up)) / max(dot(dir, w), 0.001);
  bool open = dot(dir, w) > 0.0 && abs(q.x) < 0.34 && abs(q.y) < 0.42 && abs(q.x) > 0.018 && abs(q.y - 0.04) > 0.018;
  if (open) base += light == 0 ? vec3(7.4, 7.0, 6.2) : vec3(0.075, 0.10, 0.17);
  return base;
}

const vec3 SUN = normalize(vec3(-0.80, 0.50, 0.62));

// Sun through venetian blinds: only a patch of the wall and the desk gets it.
float blinds(vec3 p) {
  vec3 side = normalize(cross(SUN, vec3(0, 1, 0)));
  vec3 up = cross(side, SUN);
  vec2 q = vec2(dot(p, side), dot(p, up));
  float frame = smoothstep(0.0, 1.6, 27.0 - abs(q.x + 34.0)) * smoothstep(0.0, 1.6, 25.0 - abs(q.y - 26.0));
  float slat = smoothstep(0.30, 0.55, abs(fract(q.y / 4.2) - 0.5) * 2.0);
  return frame * slat;
}

vec3 around(vec3 n, float power) {
  float a = 2.0 * PI * rnd();
  float c = pow(rnd(), 1.0 / (power + 1.0));
  float s = sqrt(max(0.0, 1.0 - c * c));
  vec3 u = normalize(cross(abs(n.y) < 0.9 ? vec3(0, 1, 0) : vec3(1, 0, 0), n));
  return normalize(u * cos(a) * s + cross(n, u) * sin(a) * s + n * c);
}

vec3 trace(vec3 from, vec3 dir) {
  vec3 sum = vec3(0.0), rest = vec3(1.0);
  for (int bounce = 0; bounce < 5; bounce++) {
    vec3 p; float kind;
    if (!hit(from, dir, 260.0, p, kind)) { sum += rest * room(dir); break; }
    vec3 n = normalAt(p);
    vec3 flat_ = n;
    Surface s = surface(kind, n, p);
    sum += rest * s.glow;
    float fresnel = s.gloss + (1.0 - s.gloss) * pow(1.0 - max(dot(-dir, n), 0.0), 5.0) * (1.0 - s.rough) * step(0.001, s.gloss);
    from = p + flat_ * 0.012;
    if (light == 0) {
      float facing = dot(n, SUN);
      if (facing > 0.0) {
        float through = blinds(p);
        if (through > 0.001) {
          vec3 q; float k;
          vec3 to = normalize(SUN + (vec3(rnd(), rnd(), rnd()) - 0.5) * 0.02);
          if (!hit(from, to, 130.0, q, k)) sum += rest * s.base * vec3(3.4, 2.75, 1.9) * facing * through;
        }
      }
    }
    if (rnd() < fresnel) {
      dir = around(reflect(dir, n), 2.0 / max(s.rough * s.rough * s.rough, 0.00002));
      if (dot(dir, flat_) <= 0.0) dir = reflect(dir, flat_);
    } else {
      rest *= s.base;
      dir = around(n, 1.0);
      if (dot(dir, flat_) <= 0.0) dir = around(flat_, 1.0);
    }
    if (bounce > 1) {
      float keep = clamp(max(rest.x, max(rest.y, rest.z)), 0.05, 1.0);
      if (rnd() > keep) break;
      rest /= keep;
    }
  }
  return min(sum, vec3(9.0));
}

void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  seed = uint(at.x) * 1973u + uint(at.y) * 9277u + uint(frame) * 26699u + 1u;
  rnd(); rnd();
  vec2 q = (gl_FragCoord.xy + vec2(rnd(), rnd()) - 0.5) / resolution;
  vec3 target = vec3(mix(view.x, view.y, q.x), mix(view.z, view.w, q.y), 0.0);
  // A real lens: sharp on the monitor, soft on the wall and in front.
  float a = 2.0 * PI * rnd(), r = sqrt(rnd()) * 0.55;
  vec3 from = eye + vec3(cos(a) * r, sin(a) * r, 0.0);
  vec3 light_ = trace(from, normalize(target - from));
  color = texelFetch(before, at, 0) + vec4(light_, 1.0);
}
