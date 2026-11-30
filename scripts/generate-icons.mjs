// Generates the PWA icons with no dependencies.
// Run: node scripts/generate-icons.mjs
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public");

const BG = [22, 22, 24];
const ACCENT = [220, 38, 38];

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

// A red ring with a centre dot on the dark brand background.
function makeIcon(size, { scale = 1 } = {}) {
  const center = size / 2;
  const outer = size * 0.39 * scale;
  const inner = size * 0.245 * scale;
  const dot = size * 0.065 * scale;
  const samples = 3;

  return encodePng(size, (x, y) => {
    let hit = 0;
    for (let sy = 0; sy < samples; sy += 1) {
      for (let sx = 0; sx < samples; sx += 1) {
        const px = x + (sx + 0.5) / samples;
        const py = y + (sy + 0.5) / samples;
        const distance = Math.hypot(px - center, py - center);
        if ((distance >= inner && distance <= outer) || distance <= dot) {
          hit += 1;
        }
      }
    }
    const mix = hit / (samples * samples);
    const color = BG.map((channel, index) =>
      Math.round(channel + (ACCENT[index] - channel) * mix),
    );
    return [color[0], color[1], color[2], 255];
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
