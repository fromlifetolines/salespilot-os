import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const OUT_DIR = path.resolve(process.cwd(), 'site/assets');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Minimal geometric 5x7 bitmap glyphs for "S" and "P"
const GLYPHS = {
  S: [
    '01111',
    '10000',
    '10000',
    '01110',
    '00001',
    '00001',
    '11110',
  ],
  P: [
    '11110',
    '10001',
    '10001',
    '11110',
    '10000',
    '10000',
    '10000',
  ],
};

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function createSpPngBuffer(size) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const bg = [0x09, 0x09, 0x0b, 0xff]; // #09090B
  const fg = [0xff, 0xff, 0xff, 0xff]; // #FFFFFF
  const hairline = [0x27, 0x27, 0x2a, 0xff]; // #27272A

  // Compute pixel layout for crisp "SP" monogram centered inside square
  const cols = 12; // 5 (S) + 2 gap + 5 (P)
  const rows = 7;
  const cell = Math.floor((size * 0.56) / cols);
  const markW = cols * cell;
  const markH = rows * cell;
  const startX = Math.floor((size - markW) / 2);
  const startY = Math.floor((size - markH) / 2);
  const borderPad = Math.max(2, Math.floor(size * 0.04));

  function isGlyphPixel(x, y) {
    const gx = Math.floor((x - startX) / cell);
    const gy = Math.floor((y - startY) / cell);
    if (x < startX || y < startY || gy < 0 || gy >= rows || gx < 0 || gx >= cols) {
      return false;
    }
    if (gx < 5) return GLYPHS.S[gy][gx] === '1';
    if (gx >= 7 && gx < 12) return GLYPHS.P[gy][gx - 7] === '1';
    return false;
  }

  for (let y = 0; y < size; y += 1) {
    const rowOffset = y * (1 + size * 4);
    raw[rowOffset] = 0; // filter byte None
    for (let x = 0; x < size; x += 1) {
      const idx = rowOffset + 1 + x * 4;
      const onBorder =
        x === borderPad ||
        x === size - 1 - borderPad ||
        y === borderPad ||
        y === size - 1 - borderPad;
      const px = isGlyphPixel(x, y) ? fg : onBorder ? hairline : bg;
      raw[idx] = px[0];
      raw[idx + 1] = px[1];
      raw[idx + 2] = px[2];
      raw[idx + 3] = px[3];
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 6 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="148" height="32" viewBox="0 0 148 32" role="img" aria-label="SalesPilot OS">
  <rect x="0" y="0" width="32" height="32" rx="4" fill="#09090B"/>
  <rect x="2" y="2" width="28" height="28" rx="3" fill="none" stroke="#27272A" stroke-width="1"/>
  <text x="16" y="21" text-anchor="middle" fill="#FFFFFF" font-family="Inter,ui-monospace,monospace" font-size="13" font-weight="700" letter-spacing="-0.04em">SP</text>
  <text x="42" y="21" fill="#09090B" font-family="Inter,'Noto Sans TC',sans-serif" font-size="14" font-weight="600" letter-spacing="-0.02em">SalesPilot OS</text>
</svg>
`;

const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <rect x="0" y="0" width="64" height="64" rx="10" fill="#09090B"/>
  <rect x="4" y="4" width="56" height="56" rx="7" fill="none" stroke="#27272A" stroke-width="1.5"/>
  <text x="32" y="42" text-anchor="middle" fill="#FFFFFF" font-family="Inter,ui-monospace,monospace" font-size="26" font-weight="700" letter-spacing="-0.04em">SP</text>
</svg>
`;

fs.writeFileSync(path.join(OUT_DIR, 'logo.svg'), logoSvg, 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'favicon.svg'), faviconSvg, 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'icon-1024.png'), createSpPngBuffer(1024));
fs.writeFileSync(path.join(OUT_DIR, 'apple-touch-icon.png'), createSpPngBuffer(180));

console.log('Generated site/assets/: logo.svg, favicon.svg, icon-1024.png (1024x1024), apple-touch-icon.png (180x180)');
