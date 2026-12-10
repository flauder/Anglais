/* Génère les icônes PWA (PNG) sans dépendance : fond vert profond, anneau doré ouvert (le retour, "again") et point central. */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const OUT = path.resolve(process.cwd(), "public");
fs.mkdirSync(OUT, { recursive: true });

const BG = [9, 19, 15];
const BG2 = [19, 40, 32];
const GOLD = [226, 184, 87];

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function mix(a, b, t) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * t));
}

function pixel(x, y, size) {
  const cx = size / 2;
  const cy = size / 2;
  const dx = x - cx;
  const dy = y - cy;
  const d = Math.sqrt(dx * dx + dy * dy);
  const bgT = Math.max(0, 1 - d / (size * 0.75));
  let color = mix(BG, BG2, bgT * 0.9);

  const ringR = size * 0.25;
  const ringW = size * 0.05;
  let angle = (Math.atan2(dy, dx) * 180) / Math.PI; // -180..180, 0 = droite
  if (angle < 0) angle += 360;
  const inGap = angle > 300 && angle < 350; // ouverture en haut à droite
  const onRing = Math.abs(d - ringR) <= ringW / 2 && !inGap;
  const onDot = d <= size * 0.045;
  // pointe de flèche à l'extrémité de l'anneau
  const ax = cx + ringR * Math.cos((350 * Math.PI) / 180);
  const ay = cy + ringR * Math.sin((350 * Math.PI) / 180);
  const onArrow = Math.hypot(x - ax, y - ay) <= ringW * 0.9;

  if (onRing || onDot || onArrow) color = GOLD;
  return color;
}

function renderPng(size) {
  const SS = 2; // sur-échantillonnage 2x2 pour lisser les bords
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const c = pixel(x + (sx + 0.5) / SS, y + (sy + 0.5) / SS, size);
          r += c[0];
          g += c[1];
          b += c[2];
        }
      }
      const n = SS * SS;
      const o = y * (size * 3 + 1) + 1 + x * 3;
      raw[o] = Math.round(r / n);
      raw[o + 1] = Math.round(g / n);
      raw[o + 2] = Math.round(b / n);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // profondeur
  ihdr[9] = 2; // RVB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

[
  [180, "apple-touch-icon.png"],
  [192, "icon-192.png"],
  [512, "icon-512.png"],
].forEach(([size, filename]) => {
  const file = path.join(OUT, filename);
  fs.writeFileSync(file, renderPng(size));
  console.log(`icône générée : ${file}`);
});
