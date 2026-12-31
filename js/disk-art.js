// Draws a 5.25 inch floppy, for the disk box, the editor and the shared picture.

export const LABELS = {
  cream: ["#e9dfc4", "#8d8160"],
  yellow: ["#e8c94f", "#8a6a10"],
  blue: ["#8fb3cf", "#27506f"],
  green: ["#a3bf8b", "#3c5d2c"],
  orange: ["#e39a56", "#8a430f"],
  red: ["#c9574a", "#5c120c"],
};
const PEN = '"Bradley Hand", "Segoe Print", "Marker Felt", "Comic Neue", "Chalkboard SE", cursive';
const PRINT = '"Helvetica Neue", Helvetica, Arial, sans-serif';

/** Fits one line of text in a width. */
export function fitText(g, text, width, size, font, weight = "") {
  for (; size > 6; size -= 1) {
    g.font = `${weight} ${size}px ${font}`;
    if (g.measureText(text).width <= width) break;
  }
  return size;
}

export function drawDisk(g, x, y, size, { label, color = "cream", printed = false }) {
  const u = size / 100;
  const [paper, ink] = LABELS[color] ?? LABELS.cream;
  g.save();
  g.translate(x, y);
  g.scale(u, u);

  // The jacket, with the write notch on the right side.
  const jacket = new Path2D();
  jacket.roundRect(0, 0, 100, 100, 1.6);
  const holes = new Path2D();
  holes.rect(97.2, 21, 3, 5);
  holes.moveTo(38.8, 100);
  holes.arc(37.5, 100, 1.3, 0, 7);
  holes.moveTo(63.8, 100);
  holes.arc(62.5, 100, 1.3, 0, 7);
  const body = g.createLinearGradient(0, 0, 100, 100);
  body.addColorStop(0, "#33302d");
  body.addColorStop(0.45, "#211f1d");
  body.addColorStop(1, "#181615");
  g.fillStyle = body;
  g.fill(jacket);
  g.save();
  g.globalCompositeOperation = "destination-out";
  g.fill(holes);
  g.restore();
  g.strokeStyle = "rgba(255,240,215,.13)";
  g.lineWidth = 0.4;
  g.stroke(jacket);
  // Folded seams.
  g.strokeStyle = "rgba(0,0,0,.45)";
  g.strokeRect(2.6, 2.6, 94.8, 94.8);

  // Hub, index hole and the window where the head touches the disk.
  const ring = (cx, cy, r, fill) => {
    g.beginPath();
    g.arc(cx, cy, r, 0, 7);
    g.fillStyle = fill;
    g.fill();
  };
  ring(50, 55, 12.6, "#100f0e");
  ring(50, 55, 12, "#4a3428");
  ring(50, 55, 9.6, "#8d8880");
  ring(50, 55, 8.8, "#0a0909");
  ring(66, 47, 1.6, "#0a0909");
  g.beginPath();
  g.roundRect(45.4, 70.5, 9.2, 25, 4.6);
  g.fillStyle = "#0d0c0b";
  g.fill();
  const film = g.createLinearGradient(46, 71, 54, 95);
  film.addColorStop(0, "#5d4334");
  film.addColorStop(0.5, "#3b2a21");
  film.addColorStop(1, "#6b4d3b");
  g.beginPath();
  g.roundRect(46, 71.2, 8, 23.6, 4);
  g.fillStyle = film;
  g.fill();

  // Label
  g.shadowColor = "rgba(0,0,0,.6)";
  g.shadowBlur = 1.2 * u;
  g.fillStyle = paper;
  g.fillRect(6, 5, 72, 31);
  g.shadowColor = "transparent";
  g.fillStyle = ink;
  g.fillRect(6, 5, 72, 6.4);
  g.fillStyle = "#b3130f";
  g.fillRect(6, 5, 2.4, 6.4);
  g.fillStyle = paper;
  g.font = `700 3.9px ${PRINT}`;
  g.textBaseline = "alphabetic";
  g.fillText("BleeDOS", 10.4, 9.6);
  g.textAlign = "right";
  g.font = `400 3px ${PRINT}`;
  g.fillText("360 KB", 76, 9.4);
  g.textAlign = "left";
  g.strokeStyle = ink;
  g.globalAlpha = 0.35;
  g.lineWidth = 0.3;
  for (const line of [25.5, 32]) {
    g.beginPath();
    g.moveTo(9, line);
    g.lineTo(75, line);
    g.stroke();
  }
  g.globalAlpha = 1;
  g.fillStyle = printed ? "#2a251c" : "#1c2340";
  fitText(g, label, 65, printed ? 10 : 12, printed ? PRINT : PEN, printed ? 700 : 600);
  g.fillText(label, 9.5, 23.6);

  // Light from the window on the plastic.
  const shine = g.createLinearGradient(0, 0, 100, 60);
  shine.addColorStop(0, "rgba(255,240,210,.10)");
  shine.addColorStop(0.35, "rgba(255,240,210,0)");
  g.fillStyle = shine;
  g.fill(jacket);
  g.restore();
}

export function paintDisk(canvas, disk) {
  const size = Math.round((canvas.clientWidth || 200) * Math.min(devicePixelRatio || 1, 3));
  canvas.width = canvas.height = size;
  drawDisk(canvas.getContext("2d"), 0, 0, size, disk);
}

const X_PATH = "M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.65l-5.22-6.82-5.96 6.82H1.68l7.73-8.84L1.25 2.25h6.83l4.71 6.23zm-1.16 17.52h1.83L7.08 4.13H5.12z";

/** The picture to share: the disk, its label and the signature. Never the message. */
export async function drawPicture(disk, title) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 675;
  const g = canvas.getContext("2d");
  const photo = new Image();
  photo.src = new URL("../img/desk-night.webp", import.meta.url);
  await photo.decode();
  g.filter = "blur(7px)";
  g.drawImage(photo, 1050, 150, 1350, 760, -20, -12, 1240, 699);
  g.filter = "none";
  const shade = g.createLinearGradient(0, 0, 1200, 0);
  shade.addColorStop(0, "rgba(8,6,6,.35)");
  shade.addColorStop(1, "rgba(8,6,6,.8)");
  g.fillStyle = shade;
  g.fillRect(0, 0, 1200, 675);

  g.save();
  g.translate(330, 338);
  g.rotate(-0.055);
  g.shadowColor = "rgba(0,0,0,.75)";
  g.shadowBlur = 50;
  g.shadowOffsetY = 24;
  // On its own sheet: the holes must not go through the photo.
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = 980;
  drawDisk(sheet.getContext("2d"), 0, 0, 980, disk);
  g.drawImage(sheet, -245, -245, 490, 490);
  g.restore();

  g.fillStyle = "#efe6cf";
  g.font = `700 64px ${PRINT}`;
  g.fillText("BleeDOS", 660, 300);
  g.fillStyle = "#b3130f";
  g.fillRect(660, 326, 64, 6);
  g.fillStyle = "#cfc5ae";
  fitText(g, title, 480, 34, PRINT);
  g.fillText(title, 660, 384);
  g.save();
  g.translate(660, 572);
  g.scale(1.25, 1.25);
  g.fill(new Path2D(X_PATH));
  g.restore();
  g.font = `500 26px ${PRINT}`;
  g.fillText("@felipebossolani", 704, 597);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
