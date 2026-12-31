// Where things are on the desk, in centimeters. The renderer and the page use
// the same numbers, so the live parts land exactly on the picture.
// x grows right, y up, z towards the viewer. The desk top is y = 0.

export const CAMERA = [0, 24, 95];
/** The part of the plane z = 0 that the picture shows. */
export const VIEW = { left: -50, right: 50, top: 42, bottom: -13 };

/** Flat, front facing parts: x0, y0, x1, y1, z. */
export const PARTS = {
  glass: [-15, 12.9, 15, 35.4, 0],
  zoom: [12.2, 10.95, 14.8, 12.25, 0.7],
  phosphor: [8.4, 10.8, 10.8, 12.4, 0.7],
  power: [-0.5, 1.6, 1.7, 4.6, 2.1],
  powerLight: [0.35, 6.2, 0.85, 6.7, 2.1],
  turbo: [-5.4, 2.2, -3.6, 3.6, 2.1],
  turboLight: [-4.75, 6.2, -4.25, 6.7, 2.1],
  driveA: [3.6, 5.25, 18.2, 9.15, 2.1],
  driveB: [3.6, 1.1, 18.2, 5.0, 2.1],
  slotA: [4.6, 7.35, 17.2, 7.75, 2.1],
  slotB: [4.6, 3.2, 17.2, 3.6, 2.1],
  lightA: [4.7, 5.75, 5.6, 6.1, 2.1],
  lightB: [4.7, 1.6, 5.6, 1.95, 2.1],
  boxFront: [-38.5, 0, -23.5, 6.2, 16],
  folder: [24.6, 0, 41.4, 22.6, -4.4],
};

/** The part of the picture that the folder changes: left, top, right, bottom, from 0 to 1. */
export const FOLDER_AREA = [0.715, 0.22, 1, 0.83];

/** Percentages inside the picture, after perspective. */
export function project([x0, y0, x1, y1, z]) {
  const k = CAMERA[2] / (CAMERA[2] - z);
  const px = (x) => CAMERA[0] + (x - CAMERA[0]) * k;
  const py = (y) => CAMERA[1] + (y - CAMERA[1]) * k;
  const width = VIEW.right - VIEW.left;
  const height = VIEW.top - VIEW.bottom;
  const round = (n) => Math.round(n * 1000) / 1000;
  return {
    left: round(((px(x0) - VIEW.left) / width) * 100),
    top: round(((VIEW.top - py(y1)) / height) * 100),
    width: round(((px(x1) - px(x0)) / width) * 100),
    height: round(((py(y1) - py(y0)) / height) * 100),
  };
}

export function sceneCss() {
  const rules = Object.entries(PARTS).map(([name, part]) => {
    const r = project(part);
    const id = name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
    return `.at-${id} { left: ${r.left}%; top: ${r.top}%; width: ${r.width}%; height: ${r.height}%; }`;
  });
  return `/* Generated from tools/scene/layout.mjs by tools/build.mjs. */\n${rules.join("\n")}\n`;
}
