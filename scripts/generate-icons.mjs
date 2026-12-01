// Generates the PWA icons with no dependencies.
// Run: node scripts/generate-icons.mjs
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public");

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(size, pixelAt) {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * stride] = 0;
    for (let x = 0; x < size; x += 1) {
      const [r, g, b, a] = pixelAt(x, y);
      const offset = y * stride + 1 + x * 4;
      raw[offset] = r;
      raw[offset + 1] = g;
      raw[offset + 2] = b;
      raw[offset + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpColor(c1, c2, t) {
  const clamped = Math.max(0, Math.min(1, t));
  return [
    lerp(c1[0], c2[0], clamped),
    lerp(c1[1], c2[1], clamped),
    lerp(c1[2], c2[2], clamped),
  ];
}

function distSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

// Simplified Brain/Todo/Timer/Journal mark matching public/favicon.svg (no purple).
function sampleColor(gx, gy) {
  let col = [248, 250, 252];

  // Timer track ring
  const ringDist = Math.abs(Math.hypot(gx - 16, gy - 14) - 8.25);
  if (ringDist <= 1.25) {
    col = [226, 232, 240];
  }

  // Active 270° sky-to-blue timer arc (12 o'clock clockwise to 9 o'clock)
  const inOmittedQuadrant = gx < 16 && gy < 14;
  const capTop = Math.hypot(gx - 16, gy - 5.75);
  const capLeft = Math.hypot(gx - 7.75, gy - 14);
  const onArc =
    (!inOmittedQuadrant && ringDist <= 1.375) ||
    capTop <= 1.375 ||
    capLeft <= 1.375;
  if (onArc) {
    const arcT = Math.max(0, Math.min(1, (gx - 8 + (gy - 6)) / 32));
    col = lerpColor([14, 165, 233], [37, 99, 235], arcT);
  }

  // Mind spark node
  if (Math.hypot(gx - 7.75, gy - 14) <= 2.1) {
    col = [245, 158, 11];
  }

  // Todo checkmark
  const checkDist = Math.min(
    distSegment(gx, gy, 12.3, 14.3, 14.9, 16.9),
    distSegment(gx, gy, 14.9, 16.9, 19.9, 11.4),
  );
  if (checkDist <= 1.375) {
    col = [16, 185, 129];
  }

  // Journal underline
  if (distSegment(gx, gy, 9.5, 26.5, 22.5, 26.5) <= 1.1) {
    col = [138, 150, 168];
  }

  return col;
}

function makeIcon(size, { scale = 1 } = {}) {
  const samples = 3;
  const center = size / 2;

  return encodePng(size, (x, y) => {
    let r = 0;
    let g = 0;
    let b = 0;
    for (let sy = 0; sy < samples; sy += 1) {
      for (let sx = 0; sx < samples; sx += 1) {
        const px = x + (sx + 0.5) / samples;
        const py = y + (sy + 0.5) / samples;
        const gx = ((px - center) / (size * scale)) * 32 + 16;
        const gy = ((py - center) / (size * scale)) * 32 + 16;
        const [sr, sg, sb] = sampleColor(gx, gy);
        r += sr;
        g += sg;
        b += sb;
      }
    }
    const n = samples * samples;
    return [Math.round(r / n), Math.round(g / n), Math.round(b / n), 255];
  });
}

mkdirSync(outDir, { recursive: true });

const icons = [
  ["pwa-192.png", 192, {}],
  ["pwa-512.png", 512, {}],
  ["pwa-maskable-512.png", 512, { scale: 0.72 }],
  ["apple-touch-icon.png", 180, { scale: 0.9 }],
];

for (const [name, size, options] of icons) {
  writeFileSync(join(outDir, name), makeIcon(size, options));
  console.log(`wrote public/${name}`);
}
