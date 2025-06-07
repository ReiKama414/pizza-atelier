import sharp from 'sharp';
import { readFileSync } from 'node:fs';
const svg = readFileSync('public/icons/icon.svg');
const out = (n, s, pad = 0) =>
  sharp(svg).resize(s - pad * 2, s - pad * 2).extend({ top: pad, bottom: pad, left: pad, right: pad, background: '#171717' }).png().toFile(`public/icons/${n}`);
await out('icon-192.png', 192);
await out('icon-512.png', 512);
await out('icon-maskable-512.png', 512, 64);
await out('apple-touch-icon.png', 180);
