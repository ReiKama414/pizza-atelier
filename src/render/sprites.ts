import { TOPPING_BY_ID } from '../data/catalog';
import { hash2, hashString, mulberry32 } from '../engine/prng';
import type { ToppingId } from '../engine/types';
import { getAsset } from './assets';

type Ctx = CanvasRenderingContext2D;
type Rng = () => number;

export function makeCanvas(w: number, h = w): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

export function ctx2d(c: HTMLCanvasElement): Ctx {
  const x = c.getContext('2d');
  if (!x) throw new Error('2D canvas unavailable');
  return x;
}

/** Closed smooth blob around the origin. */
export function blob(c: Ctx, r: number, wob: number, rng: Rng, pts = 14, sx = 1, sy = 1): void {
  const p: [number, number][] = [];
  for (let i = 0; i < pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const rr = r * (1 - wob + rng() * wob * 2);
    p.push([Math.cos(a) * rr * sx, Math.sin(a) * rr * sy]);
  }
  c.beginPath();
  for (let i = 0; i < pts; i++) {
    const a = p[i];
    const b = p[(i + 1) % pts];
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    if (i === 0) c.moveTo(mx, my);
    else c.quadraticCurveTo(a[0], a[1], mx, my);
  }
  const a = p[0];
  const b = p[1];
  c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  c.closePath();
}

function radial(c: Ctx, r: number, stops: [number, string][], ox = 0, oy = 0): CanvasGradient {
  const g = c.createRadialGradient(ox, oy, 0, 0, 0, r);
  stops.forEach(([t, col]) => g.addColorStop(t, col));
  return g;
}

function speckle(c: Ctx, r: number, color: string, n: number, size: number, rng: Rng): void {
  c.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * r * 0.85;
    c.beginPath();
    c.arc(Math.cos(a) * d, Math.sin(a) * d, size * (0.4 + rng() * 0.8), 0, Math.PI * 2);
    c.fill();
  }
}

function shadowOn(c: Ctx, R: number): void {
  c.shadowColor = 'rgba(30,10,0,0.38)';
  c.shadowBlur = R * 0.22;
  c.shadowOffsetY = R * 0.1;
}
const shadowOff = (c: Ctx) => {
  c.shadowColor = 'transparent';
  c.shadowBlur = 0;
  c.shadowOffsetY = 0;
};

type Drawer = (c: Ctx, R: number, rng: Rng, v: number) => void;

const DRAWERS: Record<ToppingId, Drawer> = {
  pepperoni(c, R, rng) {
    shadowOn(c, R);
    blob(c, R, 0.025, rng, 18);
    c.fillStyle = radial(c, R, [[0, '#c9402c'], [0.7, '#a82a1e'], [1, '#7f1d15']], -R * 0.2, -R * 0.2);
    c.fill();
    shadowOff(c);
    c.lineWidth = R * 0.07;
    c.strokeStyle = 'rgba(70,10,5,.55)';
    c.stroke();
    speckle(c, R, 'rgba(255,170,90,.35)', 14, R * 0.09, rng);
    speckle(c, R, 'rgba(60,8,4,.45)', 12, R * 0.05, rng);
    c.strokeStyle = 'rgba(255,220,180,.35)';
    c.lineWidth = R * 0.08;
    c.beginPath();
    c.arc(0, 0, R * 0.72, Math.PI * 1.05, Math.PI * 1.45);
    c.stroke();
  },
  bacon(c, R, rng) {
    const len = R * 1.9;
    const w = R * 0.5;
    const path = (off: number) => {
      c.beginPath();
      for (let i = 0; i <= 20; i++) {
        const x = -len / 2 + (len * i) / 20;
        const y = Math.sin(i * 0.7 + rng() * 0.0) * R * 0.14 + off;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
    };
    shadowOn(c, R);
    path(0);
    c.lineCap = 'round';
    c.lineWidth = w;
    c.strokeStyle = '#a2412b';
    c.stroke();
    shadowOff(c);
    path(-w * 0.18);
    c.lineWidth = w * 0.28;
    c.strokeStyle = '#efc0a8';
    c.stroke();
    path(w * 0.2);
    c.lineWidth = w * 0.2;
    c.strokeStyle = '#e8b49a';
    c.stroke();
    path(0);
    c.lineWidth = w * 1.02;
    c.strokeStyle = 'rgba(80,20,10,.25)';
    c.globalCompositeOperation = 'destination-over';
    c.stroke();
    c.globalCompositeOperation = 'source-over';
  },
  ham(c, R, rng) {
    shadowOn(c, R);
    blob(c, R * 0.9, 0.12, rng, 10, 1, 0.85);
    c.fillStyle = radial(c, R, [[0, '#f0b1a8'], [1, '#d98b82']], -R * 0.2, -R * 0.2);
    c.fill();
    shadowOff(c);
    c.strokeStyle = 'rgba(150,60,55,.4)';
    c.lineWidth = R * 0.06;
    c.beginPath();
    c.moveTo(-R * 0.5, R * 0.1);
    c.quadraticCurveTo(0, -R * 0.25, R * 0.55, R * 0.05);
    c.stroke();
    c.strokeStyle = 'rgba(255,230,225,.45)';
    c.beginPath();
    c.moveTo(-R * 0.4, R * 0.28);
    c.quadraticCurveTo(0, R * 0.05, R * 0.45, R * 0.25);
    c.stroke();
  },
  chicken(c, R, rng) {
    shadowOn(c, R);
    blob(c, R * 0.9, 0.18, rng, 9);
    c.fillStyle = radial(c, R, [[0, '#f1ddb2'], [1, '#d9b980']], -R * 0.25, -R * 0.25);
    c.fill();
    shadowOff(c);
    speckle(c, R, 'rgba(150,95,45,.55)', 7, R * 0.12, rng);
    c.strokeStyle = 'rgba(255,245,220,.5)';
    c.lineWidth = R * 0.1;
    c.beginPath();
    c.arc(0, 0, R * 0.55, Math.PI * 1.1, Math.PI * 1.5);
    c.stroke();
  },
  beef(c, R, rng) {
    for (let i = 0; i < 6; i++) {
      c.save();
      c.translate((rng() - 0.5) * R * 1.1, (rng() - 0.5) * R * 1.1);
      shadowOn(c, R * 0.5);
      blob(c, R * (0.28 + rng() * 0.2), 0.3, rng, 7);
      c.fillStyle = radial(c, R * 0.5, [[0, '#7a4b33'], [1, '#4d2c1d']], -R * 0.1, -R * 0.1);
      c.fill();
      shadowOff(c);
      c.restore();
    }
    speckle(c, R * 0.8, 'rgba(210,150,100,.4)', 8, R * 0.05, rng);
  },
  sausage(c, R, rng) {
    shadowOn(c, R);
    blob(c, R, 0.03, rng, 16);
    c.fillStyle = '#9d5230';
    c.fill();
    shadowOff(c);
    blob(c, R * 0.88, 0.04, rng, 16);
    c.fillStyle = radial(c, R, [[0, '#d99468'], [1, '#bd6c42']], -R * 0.2, -R * 0.2);
    c.fill();
    speckle(c, R * 0.85, 'rgba(80,35,20,.55)', 14, R * 0.07, rng);
    speckle(c, R * 0.85, 'rgba(255,225,200,.6)', 8, R * 0.06, rng);
  },
  shrimp(c, R, rng) {
    c.lineCap = 'round';
    const arc = (w: number, col: string) => {
      c.beginPath();
      c.arc(0, R * 0.15, R * 0.62, Math.PI * 0.85, Math.PI * 2.05);
      c.lineWidth = w;
      c.strokeStyle = col;
      c.stroke();
    };
    shadowOn(c, R);
    arc(R * 0.62, '#e8774a');
    shadowOff(c);
    arc(R * 0.38, '#f6a27a');
    c.strokeStyle = 'rgba(160,50,25,.45)';
    c.lineWidth = R * 0.06;
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.95 + i * 0.16);
      c.beginPath();
      c.moveTo(Math.cos(a) * R * 0.34, R * 0.15 + Math.sin(a) * R * 0.34);
      c.lineTo(Math.cos(a) * R * 0.9, R * 0.15 + Math.sin(a) * R * 0.9);
      c.stroke();
    }
    c.fillStyle = '#d9603a';
    c.beginPath();
    c.moveTo(R * 0.55, R * 0.2);
    c.lineTo(R * 1.0, R * 0.05 + rng() * R * 0.1);
    c.lineTo(R * 0.95, R * 0.45);
    c.closePath();
    c.fill();
  },
  mushroom(c, R, rng) {
    shadowOn(c, R);
    c.beginPath();
    c.moveTo(-R * 0.95, R * 0.1);
    c.bezierCurveTo(-R * 0.95, -R * 0.95, R * 0.95, -R * 0.95, R * 0.95, R * 0.1);
    c.quadraticCurveTo(R * 0.4, R * 0.25, R * 0.28, R * 0.28);
    c.lineTo(R * 0.3, R * 0.85);
    c.quadraticCurveTo(0, R * 0.95, -R * 0.3, R * 0.85);
    c.lineTo(-R * 0.28, R * 0.28);
    c.quadraticCurveTo(-R * 0.4, R * 0.25, -R * 0.95, R * 0.1);
    c.closePath();
    c.fillStyle = radial(c, R, [[0, '#f3e8d2'], [1, '#d6bf99']], 0, -R * 0.2);
    c.fill();
    shadowOff(c);
    c.strokeStyle = 'rgba(140,105,65,.7)';
    c.lineWidth = R * 0.07;
    c.stroke();
    c.strokeStyle = 'rgba(160,125,85,.35)';
    c.lineWidth = R * 0.04;
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      c.moveTo(i * R * 0.1, R * 0.2);
      c.quadraticCurveTo(i * R * 0.3, -R * 0.3, i * R * 0.45 + rng() * R * 0.05, -R * 0.55);
      c.stroke();
    }
  },
  onion(c, R, rng) {
    c.lineCap = 'round';
    shadowOn(c, R * 0.6);
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      const s = rng() * 2;
      c.arc(0, 0, R * (0.4 + i * 0.28), s, s + 2.4 + rng());
      c.lineWidth = R * 0.18;
      c.strokeStyle = i % 2 ? 'rgba(244,236,214,.92)' : 'rgba(250,244,226,.95)';
      c.stroke();
    }
    shadowOff(c);
  },
  redOnion(c, R, rng) {
    c.lineCap = 'round';
    shadowOn(c, R * 0.6);
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      const s = rng() * 2;
      c.arc(0, 0, R * (0.4 + i * 0.28), s, s + 2.4 + rng());
      c.lineWidth = R * 0.18;
      c.strokeStyle = i % 2 ? 'rgba(168,64,128,.95)' : 'rgba(205,120,170,.95)';
      c.stroke();
    }
    shadowOff(c);
  },
  bellPepper(c, R, rng, v) {
    const cols = [['#3f8f33', '#6bbd4a'], ['#c9302a', '#ee6b55'], ['#e0a91c', '#f6d65a']][v % 3];
    c.lineCap = 'round';
    const arc = () => {
      c.beginPath();
      c.arc(0, R * 0.2, R * 0.75, Math.PI * 1.1, Math.PI * 1.9);
    };
    shadowOn(c, R);
    arc();
    c.lineWidth = R * 0.34;
    c.strokeStyle = cols[0];
    c.stroke();
    shadowOff(c);
    arc();
    c.lineWidth = R * 0.12;
    c.strokeStyle = cols[1];
    c.stroke();
    void rng;
  },
  olive(c, R, rng) {
    shadowOn(c, R);
    c.beginPath();
    c.arc(0, 0, R, 0, Math.PI * 2);
    c.arc(0, 0, R * 0.4, 0, Math.PI * 2, true);
    c.fillStyle = radial(c, R, [[0.4, '#34303a'], [1, '#141217']], -R * 0.3, -R * 0.3);
    c.fill('evenodd');
    shadowOff(c);
    c.strokeStyle = 'rgba(255,255,255,.28)';
    c.lineWidth = R * 0.1;
    c.beginPath();
    c.arc(0, 0, R * 0.72, Math.PI * 1.1, Math.PI * 1.55);
    c.stroke();
    void rng;
  },
  corn(c, R, rng) {
    shadowOn(c, R);
    c.beginPath();
    c.ellipse(0, 0, R, R * 0.85, rng() * 3, 0, Math.PI * 2);
    c.fillStyle = radial(c, R, [[0, '#ffd84a'], [1, '#e2a516']], -R * 0.3, -R * 0.3);
    c.fill();
    shadowOff(c);
    c.fillStyle = 'rgba(255,255,230,.6)';
    c.beginPath();
    c.arc(-R * 0.3, -R * 0.3, R * 0.2, 0, Math.PI * 2);
    c.fill();
  },
  pineapple(c, R, rng) {
    shadowOn(c, R);
    blob(c, R * 0.9, 0.2, rng, 7);
    c.fillStyle = radial(c, R, [[0, '#fbe27a'], [1, '#e8b930']], -R * 0.2, -R * 0.2);
    c.fill();
    shadowOff(c);
    c.strokeStyle = 'rgba(190,140,20,.35)';
    c.lineWidth = R * 0.05;
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      c.moveTo(i * R * 0.3 - R * 0.3, -R * 0.6);
      c.lineTo(i * R * 0.3 + R * 0.3, R * 0.6);
      c.stroke();
    }
  },
  tomato(c, R, rng) {
    shadowOn(c, R);
    blob(c, R, 0.02, rng, 16);
    c.fillStyle = '#c92f20';
    c.fill();
    shadowOff(c);
    c.beginPath();
    c.arc(0, 0, R * 0.86, 0, Math.PI * 2);
    c.fillStyle = radial(c, R, [[0, '#f0705a'], [1, '#d6402e']]);
    c.fill();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      c.save();
      c.rotate(a);
      c.beginPath();
      c.ellipse(R * 0.42, 0, R * 0.3, R * 0.2, 0, 0, Math.PI * 2);
      c.fillStyle = 'rgba(255,200,120,.65)';
      c.fill();
      c.fillStyle = 'rgba(255,240,170,.9)';
      for (let k = 0; k < 3; k++) c.fillRect(R * (0.3 + k * 0.1), (k - 1) * R * 0.06, R * 0.04, R * 0.04);
      c.restore();
    }
    c.beginPath();
    c.arc(0, 0, R * 0.16, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,230,205,.85)';
    c.fill();
  },
  basil(c, R, rng) {
    shadowOn(c, R);
    c.beginPath();
    c.moveTo(-R, 0);
    c.bezierCurveTo(-R * 0.5, -R * 0.75, R * 0.5, -R * 0.75, R, 0);
    c.bezierCurveTo(R * 0.5, R * 0.75, -R * 0.5, R * 0.75, -R, 0);
    c.fillStyle = radial(c, R, [[0, '#4f9d3c'], [1, '#2a6e2c']], -R * 0.1, -R * 0.1);
    c.fill();
    shadowOff(c);
    c.strokeStyle = 'rgba(190,230,150,.75)';
    c.lineWidth = R * 0.05;
    c.beginPath();
    c.moveTo(-R * 0.9, 0);
    c.lineTo(R * 0.9, 0);
    c.stroke();
    c.lineWidth = R * 0.03;
    for (let i = -3; i <= 3; i++) {
      if (!i) continue;
      c.beginPath();
      c.moveTo(i * R * 0.22, 0);
      c.lineTo(i * R * 0.34, -R * 0.4 + rng() * R * 0.04);
      c.moveTo(i * R * 0.22, 0);
      c.lineTo(i * R * 0.34, R * 0.4 - rng() * R * 0.04);
      c.stroke();
    }
  },
  spinach(c, R, rng) {
    shadowOn(c, R);
    blob(c, R * 0.85, 0.12, rng, 9, 1.1, 0.85);
    c.fillStyle = radial(c, R, [[0, '#3a7a35'], [1, '#235a26']], -R * 0.1, -R * 0.1);
    c.fill();
    shadowOff(c);
    c.strokeStyle = 'rgba(160,210,120,.55)';
    c.lineWidth = R * 0.05;
    c.beginPath();
    c.moveTo(-R * 1.1, 0);
    c.lineTo(R * 0.6, 0);
    c.stroke();
  },
  jalapeno(c, R, rng) {
    shadowOn(c, R);
    c.beginPath();
    c.arc(0, 0, R, 0, Math.PI * 2);
    c.fillStyle = radial(c, R, [[0.5, '#6aa832'], [1, '#3f7a20']]);
    c.fill();
    shadowOff(c);
    c.beginPath();
    c.arc(0, 0, R * 0.72, 0, Math.PI * 2);
    c.fillStyle = '#d7e9a2';
    c.fill();
    speckle(c, R * 0.6, 'rgba(240,235,170,.95)', 6, R * 0.1, rng);
    c.strokeStyle = 'rgba(210,235,150,.4)';
    c.lineWidth = R * 0.07;
    c.beginPath();
    c.arc(0, 0, R * 0.92, Math.PI * 1.1, Math.PI * 1.5);
    c.stroke();
  },
  garlic(c, R, rng) {
    shadowOn(c, R * 0.6);
    blob(c, R * 0.9, 0.1, rng, 9, 1, 0.75);
    c.fillStyle = '#f5ecc9';
    c.fill();
    shadowOff(c);
    c.strokeStyle = 'rgba(210,170,80,.7)';
    c.lineWidth = R * 0.08;
    c.stroke();
  },
  broccoli(c, R, rng) {
    shadowOn(c, R);
    c.fillStyle = '#9bc27a';
    c.fillRect(-R * 0.14, R * 0.1, R * 0.28, R * 0.8);
    shadowOff(c);
    for (let i = 0; i < 9; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * R * 0.5;
      c.beginPath();
      c.arc(Math.cos(a) * d, -R * 0.15 + Math.sin(a) * d * 0.8, R * (0.28 + rng() * 0.12), 0, Math.PI * 2);
      c.fillStyle = radial(c, R * 0.4, [[0, '#4f9a3c'], [1, '#2e6a28']]);
      c.fill();
    }
    speckle(c, R * 0.7, 'rgba(160,220,120,.5)', 16, R * 0.05, rng);
  },
  arugula(c, R, rng) {
    shadowOn(c, R);
    c.beginPath();
    c.moveTo(-R, 0);
    const lobes = 5;
    for (let i = 0; i <= lobes; i++) {
      const x = -R + (2 * R * i) / lobes;
      const w = Math.sin((i / lobes) * Math.PI) * R * 0.5 + R * 0.08;
      c.quadraticCurveTo(x + R * 0.1, -w - rng() * R * 0.1, x + (R * 2) / lobes / 2, -w * 0.55);
    }
    c.lineTo(R, 0);
    for (let i = lobes; i >= 0; i--) {
      const x = -R + (2 * R * i) / lobes;
      const w = Math.sin((i / lobes) * Math.PI) * R * 0.5 + R * 0.08;
      c.quadraticCurveTo(x - R * 0.1, w + rng() * R * 0.1, x - (R * 2) / lobes / 2, w * 0.55);
    }
    c.closePath();
    c.fillStyle = radial(c, R, [[0, '#4a8a30'], [1, '#2b6226']]);
    c.fill();
    shadowOff(c);
    c.strokeStyle = 'rgba(200,235,160,.7)';
    c.lineWidth = R * 0.05;
    c.beginPath();
    c.moveTo(-R * 0.95, 0);
    c.lineTo(R * 0.95, 0);
    c.stroke();
  },
  sunDriedTomato(c, R, rng) {
    c.lineCap = 'round';
    const arc = () => {
      c.beginPath();
      c.arc(0, R * 0.3, R * 0.8, Math.PI * 1.15, Math.PI * 1.85);
    };
    shadowOn(c, R);
    arc();
    c.lineWidth = R * 0.5;
    c.strokeStyle = '#8f1f14';
    c.stroke();
    shadowOff(c);
    arc();
    c.lineWidth = R * 0.14;
    c.strokeStyle = 'rgba(230,110,80,.55)';
    c.stroke();
    speckle(c, R * 0.6, 'rgba(255,230,200,.5)', 5, R * 0.04, rng);
  },
  feta(c, R, rng) {
    shadowOn(c, R);
    c.beginPath();
    const s = R * 0.78;
    c.roundRect(-s, -s, s * 2, s * 2, R * 0.2);
    c.fillStyle = radial(c, R * 1.2, [[0, '#fffdf4'], [1, '#e9e2cb']], -R * 0.3, -R * 0.3);
    c.fill();
    shadowOff(c);
    speckle(c, R * 0.7, 'rgba(200,190,160,.5)', 8, R * 0.05, rng);
    c.strokeStyle = 'rgba(190,175,140,.6)';
    c.lineWidth = R * 0.05;
    c.stroke();
  },
  extraMozzarella(c, R, rng) {
    shadowOn(c, R * 0.6);
    blob(c, R, 0.12, rng, 11);
    c.fillStyle = radial(c, R, [[0, 'rgba(255,250,232,.97)'], [1, 'rgba(246,232,196,.95)']], -R * 0.2, -R * 0.2);
    c.fill();
    shadowOff(c);
    speckle(c, R * 0.8, 'rgba(225,175,95,.35)', 6, R * 0.1, rng);
    c.strokeStyle = 'rgba(255,255,255,.5)';
    c.lineWidth = R * 0.08;
    c.beginPath();
    c.arc(0, 0, R * 0.6, Math.PI * 1.1, Math.PI * 1.5);
    c.stroke();
  },
};

const cache = new Map<string, HTMLCanvasElement | HTMLImageElement>();

/** Returns a sprite (image asset if delivered, else procedural) for a topping variant. */
export function getSprite(id: ToppingId, variant: number, ppc: number): { img: CanvasImageSource; half: number } {
  const R = Math.max(3, Math.round(TOPPING_BY_ID[id].radius * ppc));
  const file = `toppings/${id}_${variant + 1}.webp`;
  const asset = getAsset(file);
  if (asset) return { img: asset, half: R * 1.25 };
  const key = `${id}:${variant}:${R}`;
  let c = cache.get(key) as HTMLCanvasElement | undefined;
  if (!c) {
    const half = Math.ceil(R * 1.5);
    c = makeCanvas(half * 2);
    const x = ctx2d(c);
    x.translate(half, half);
    DRAWERS[id](x, R, mulberry32(hash2(hashString(id), variant + 7)), variant);
    cache.set(key, c);
    if (cache.size > 400) {
      const first = cache.keys().next().value;
      if (first !== undefined) cache.delete(first);
    }
  }
  return { img: c, half: c.width / 2 };
}

/** Small icon (data URL) for the UI chips. */
const iconCache = new Map<string, string>();
export function toppingIcon(id: ToppingId, size = 64): string {
  const key = `${id}:${size}`;
  let url = iconCache.get(key);
  if (!url) {
    const c = makeCanvas(size);
    const x = ctx2d(c);
    x.translate(size / 2, size / 2);
    const R = size * 0.34;
    DRAWERS[id](x, R, mulberry32(hashString(id)), 0);
    url = c.toDataURL('image/png');
    iconCache.set(key, url);
  }
  return url;
}
