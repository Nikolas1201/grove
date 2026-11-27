import { deflateSync } from 'zlib';
import { mkdirSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const resourcesDir = join(__dirname, '..', 'resources');
mkdirSync(resourcesDir, { recursive: true });

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const tb = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([tb, data])), 0);
  return Buffer.concat([len, tb, data, crc]);
}
function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0;
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}
function blend(rgba, size, x, y, r, g, b, a) {
  if (a <= 0) return;
  const i = (y * size + x) * 4;
  const sa = Math.min(1, a);
  const da = rgba[i + 3] / 255;
  const oa = sa + da * (1 - sa);
  if (oa <= 0) return;
  rgba[i] = Math.round((r * sa + rgba[i] * da * (1 - sa)) / oa);
  rgba[i + 1] = Math.round((g * sa + rgba[i + 1] * da * (1 - sa)) / oa);
  rgba[i + 2] = Math.round((b * sa + rgba[i + 2] * da * (1 - sa)) / oa);
  rgba[i + 3] = Math.round(oa * 255);
}

const size = 256;
const rgba = new Uint8Array(size * size * 4);
const rad = size * 0.22;
for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) {
    const nx = (x + 0.5) / size;
    const ny = (y + 0.5) / size;
    const dx = Math.max(0, Math.abs(x + 0.5 - size / 2) - (size / 2 - rad - 4));
    const dy = Math.max(0, Math.abs(y + 0.5 - size / 2) - (size / 2 - rad - 4));
    const bgA = Math.max(0, Math.min(1, 0.5 - (Math.hypot(dx, dy) - rad)));
    blend(rgba, size, x, y, 27, 46, 36, bgA);

    // Subtle ground arc
    const gDist = Math.hypot((nx - 0.5) / 0.34, (ny - 0.8) / 0.06) - 1;
    blend(rgba, size, x, y, 124, 93, 67, Math.max(0, Math.min(1, 0.5 - gDist * 18)) * 0.85);

    // Trunk
    if (ny >= 0.48 && ny <= 0.81) {
      const tw = 0.042 + (ny - 0.48) * 0.05;
      const a = Math.max(0, Math.min(1, 0.5 - (Math.abs(nx - 0.5) - tw) * size));
      blend(rgba, size, x, y, 166, 127, 94, a);
    }

    // Deep canopy
    const d1 = Math.hypot((nx - 0.5) / 0.28, (ny - 0.38) / 0.23);
    const d2 = Math.hypot((nx - 0.34) / 0.2, (ny - 0.49) / 0.16);
    const d3 = Math.hypot((nx - 0.66) / 0.2, (ny - 0.49) / 0.16);
    blend(rgba, size, x, y, 46, 107, 71, Math.max(0, Math.min(1, 0.5 - (Math.min(d1, d2, d3) - 1) * 45)));

    // Sunlit crown highlight
    const l1 = Math.hypot((nx - 0.45) / 0.19, (ny - 0.34) / 0.15);
    blend(rgba, size, x, y, 95, 168, 114, Math.max(0, Math.min(1, 0.5 - (l1 - 1) * 40)) * 0.9);
  }
}

const png = encodePng(size, rgba);
writeFileSync(join(resourcesDir, 'icon.png'), png);

// Wrap 256x256 PNG into a standard Windows ICO container
const icoHeader = Buffer.alloc(6 + 16);
icoHeader.writeUInt16LE(0, 0); // reserved
icoHeader.writeUInt16LE(1, 2); // type: ICO
icoHeader.writeUInt16LE(1, 4); // count: 1
icoHeader[6] = 0; // width 256
icoHeader[7] = 0; // height 256
icoHeader[8] = 0; // palette
icoHeader[9] = 0; // reserved
icoHeader.writeUInt16LE(1, 10); // planes
icoHeader.writeUInt16LE(32, 12); // bpp
icoHeader.writeUInt32LE(png.length, 14); // size
icoHeader.writeUInt32LE(22, 18); // offset
writeFileSync(join(resourcesDir, 'icon.ico'), Buffer.concat([icoHeader, png]));
console.log('Generated resources/icon.png and resources/icon.ico');
