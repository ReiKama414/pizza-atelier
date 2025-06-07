import sharp from 'sharp';
import { statSync } from 'node:fs';

const W = 1200;
const H = 630;
const iconSize = 420;

const icon = await sharp('public/icons/icon-512.png').resize(iconSize, iconSize).toBuffer();
const label = Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <text x="600" y="560" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="42" fill="#F6F0E6">Pizza Atelier</text>
</svg>`);

await sharp({
  create: {
    width: W,
    height: H,
    channels: 3,
    background: { r: 23, g: 23, b: 23 },
  },
})
  .composite([
    { input: icon, top: Math.round((H - iconSize) / 2) - 28, left: Math.round((W - iconSize) / 2) },
    { input: label, top: 0, left: 0 },
  ])
  .png()
  .toFile('public/og.png');

console.log('wrote public/og.png', statSync('public/og.png').size, 'bytes');
