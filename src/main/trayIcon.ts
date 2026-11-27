import { deflateSync } from 'zlib';
import { nativeImage, NativeImage } from 'electron';
import type { TimerStatus } from '../shared/types';

// Pure-Node RGBA -> PNG encoder for crisp state-coded tray & app icons without native binary deps.
const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

export function encodePng(width: number, height: number, rgba: Uint8Array): Buffer {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }

  const compressed = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

const STATUS_PALETTE: Record<TimerStatus, { bg: RGB; leaf: RGB; stem: RGB; dot?: RGB }> = {
  idle: {
    bg: { r: 236, g: 239, b: 231 },
    leaf: { r: 78, g: 118, b: 92 },
    stem: { r: 109, g: 82, b: 59 }
  },
  running: {
    bg: { r: 27, g: 46, b: 36 },
    leaf: { r: 79, g: 168, b: 112 },
    stem: { r: 162, g: 124, b: 91 },
    dot: { r: 134, g: 224, b: 162 }
  },
  paused: {
    bg: { r: 44, g: 37, b: 26 },
    leaf: { r: 204, g: 146, b: 68 },
    stem: { r: 152, g: 114, b: 78 },
    dot: { r: 234, g: 181, b: 98 }
  },
  break: {
    bg: { r: 26, g: 44, b: 46 },
    leaf: { r: 98, g: 168, b: 164 },
    stem: { r: 132, g: 116, b: 96 },
    dot: { r: 148, g: 214, b: 210 }
  }
};

function blendPixel(
  rgba: Uint8Array,
  width: number,
  x: number,
  y: number,
  color: RGB,
  alpha: number
): void {
  if (x < 0 || y < 0 || x >= width || y >= width || alpha <= 0) return;
  const idx = (y * width + x) * 4;
  const a = Math.min(1, Math.max(0, alpha));
  const dstA = rgba[idx + 3] / 255;
  const outA = a + dstA * (1 - a);
  if (outA <= 0) return;
  rgba[idx] = Math.round((color.r * a + rgba[idx] * dstA * (1 - a)) / outA);
  rgba[idx + 1] = Math.round((color.g * a + rgba[idx + 1] * dstA * (1 - a)) / outA);
  rgba[idx + 2] = Math.round((color.b * a + rgba[idx + 2] * dstA * (1 - a)) / outA);
  rgba[idx + 3] = Math.round(outA * 255);
}

function renderGroveIconBuffer(size: number, status: TimerStatus): Buffer {
  const rgba = new Uint8Array(size * size * 4);
  const pal = STATUS_PALETTE[status];
  const radius = size * 0.24;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size;
      const ny = (y + 0.5) / size;

      // Rounded square badge
      const dx = Math.max(0, Math.abs(x + 0.5 - size / 2) - (size / 2 - radius - 0.5));
      const dy = Math.max(0, Math.abs(y + 0.5 - size / 2) - (size / 2 - radius - 0.5));
      const dist = Math.hypot(dx, dy) - radius;
      const bgAlpha = Math.max(0, Math.min(1, 0.5 - dist));
      if (bgAlpha > 0) {
        blendPixel(rgba, size, x, y, pal.bg, bgAlpha);
      }

      // Trunk / stem centered at bottom
      const trunkHalfW = 0.055;
      if (ny >= 0.54 && ny <= 0.84) {
        const dTrunk = Math.abs(nx - 0.5) - trunkHalfW;
        const a = Math.max(0, Math.min(1, 0.5 - dTrunk * size));
        if (a > 0) blendPixel(rgba, size, x, y, pal.stem, a);
      }

      // Layered botanical canopy (three overlapping organic circles)
      const c1 = Math.hypot((nx - 0.5) / 0.27, (ny - 0.37) / 0.24);
      const c2 = Math.hypot((nx - 0.36) / 0.2, (ny - 0.49) / 0.18);
      const c3 = Math.hypot((nx - 0.64) / 0.2, (ny - 0.49) / 0.18);
      const crownDist = Math.min(c1, c2, c3) - 1;
      const crownAlpha = Math.max(0, Math.min(1, 0.5 - crownDist * size * 0.25));
      if (crownAlpha > 0) {
        blendPixel(rgba, size, x, y, pal.leaf, crownAlpha);
      }

      // Status dot in top-right corner when active/paused/break
      if (pal.dot) {
        const dotDist = Math.hypot(nx - 0.78, ny - 0.22) - 0.11;
        const dotAlpha = Math.max(0, Math.min(1, 0.5 - dotDist * size));
        if (dotAlpha > 0) {
          blendPixel(rgba, size, x, y, pal.dot, dotAlpha);
        }
      }
    }
  }

  return encodePng(size, size, rgba);
}

const trayCache = new Map<TimerStatus, NativeImage>();

export function getTrayIcon(status: TimerStatus): NativeImage {
  const cached = trayCache.get(status);
  if (cached) return cached;
  const img = nativeImage.createFromBuffer(renderGroveIconBuffer(32, status));
  const resized = img.resize({ width: 16, height: 16 });
  trayCache.set(status, resized);
  return resized;
}

export function getAppIcon(): NativeImage {
  return nativeImage.createFromBuffer(renderGroveIconBuffer(64, 'running'));
}
