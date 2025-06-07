import { CRUST_RIM, SIZE_RADIUS } from '../data/catalog';
import { layoutToppings, type Placed } from '../engine/layout';
import { hash2, mulberry32 } from '../engine/prng';
import type { CheeseId, CrustId, Recipe, SauceId, SizeId } from '../engine/types';
import { getAsset } from './assets';
import { blob, ctx2d, getSprite, makeCanvas } from './sprites';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

export interface Layers {
  crustRaw: HTMLCanvasElement;
  crustBaked: HTMLCanvasElement;
  crustChar: HTMLCanvasElement;
  sauce: HTMLCanvasElement;
  cheeseShred: HTMLCanvasElement;
  cheeseMelt: HTMLCanvasElement;
  toppings: HTMLCanvasElement;
  spriteCount: number;
}

interface Geo {
  N: number;
  ppc: number;
  R: number;
  rim: number;
  seed: number;
}

const geo = (n: number, ppc: number, size: SizeId, crust: CrustId, seed: number): Geo => ({
  N: n, ppc, R: SIZE_RADIUS[size] * ppc, rim: CRUST_RIM[crust] * ppc, seed,
});

const centred = (n: number): [HTMLCanvasElement, Ctx] => {
  const c = makeCanvas(n);
  const x = ctx2d(c);
  x.translate(n / 2, n / 2);
  return [c, x];
};

function circlePath(c: Ctx, r: number, rng: () => number, wob: number, pts = 36): void {
  blob(c, r, wob, rng, pts);
}

interface CrustPalette {
  core: string; mid: string; hi: string; edge: string; dark: string; speck: string; light: string;
}
const RAW: CrustPalette = {
  core: '#ecd8ae', mid: '#f0dfb9', hi: '#f8ecd0', edge: '#d9bf8c', dark: 'rgba(160,125,70,.35)', speck: 'rgba(255,248,225,.55)', light: '#f4e6c4',
};
const BAKED: CrustPalette = {
  core: '#e0b06a', mid: '#dca255', hi: '#efc985', edge: '#b9722f', dark: 'rgba(110,55,15,.45)', speck: 'rgba(250,215,150,.5)', light: '#e8be78',
};

function drawCrust(g: Geo, p: CrustPalette, rawFile: string, salt: number): HTMLCanvasElement {
  const [cv, c] = centred(g.N);
  const asset = getAsset(rawFile);
  if (asset) {
    c.drawImage(asset, -g.R, -g.R, g.R * 2, g.R * 2);
    return cv;
  }
  const rng = mulberry32(hash2(g.seed, salt));
  const { R, rim, ppc } = g;
  // outer dough disc
  circlePath(c, R, rng, 0.008);
  const base = c.createRadialGradient(0, 0, R - rim * 1.1, 0, 0, R);
  base.addColorStop(0, p.core);
  base.addColorStop(0.45, p.hi);
  base.addColorStop(0.8, p.mid);
  base.addColorStop(1, p.edge);
  c.fillStyle = base;
  c.fill();
  c.save();
  c.clip();
  // puffy rim: soft lobes of highlight/shadow around the circumference
  const lobes = Math.round(R / (rim * 0.55));
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * TAU + rng() * 0.1;
    const rr = R - rim * 0.52;
    const lx = Math.cos(a) * rr;
    const ly = Math.sin(a) * rr;
    const lr = rim * (0.38 + rng() * 0.18);
    const g1 = c.createRadialGradient(lx - Math.cos(a) * lr * 0.2, ly - Math.sin(a) * lr * 0.2, 0, lx, ly, lr);
    g1.addColorStop(0, p.hi);
    g1.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g1;
    c.beginPath();
    c.arc(lx, ly, lr, 0, TAU);
    c.fill();
  }
  // inner shadow where rim meets the flat dough
  const ring = c.createRadialGradient(0, 0, R - rim * 1.15, 0, 0, R - rim * 0.55);
  ring.addColorStop(0, 'rgba(0,0,0,0)');
  ring.addColorStop(0.55, p.dark);
  ring.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = ring;
  c.fillRect(-R, -R, R * 2, R * 2);
  // outer edge shading
  const eg = c.createRadialGradient(0, 0, R - rim * 0.3, 0, 0, R);
  eg.addColorStop(0, 'rgba(0,0,0,0)');
  eg.addColorStop(1, p.dark);
  c.fillStyle = eg;
  c.fillRect(-R, -R, R * 2, R * 2);
  // flour/dough texture
  const n = Math.round(R * R * 0.012);
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU;
    const d = Math.sqrt(rng()) * R;
    c.fillStyle = rng() < 0.5 ? p.speck : p.dark;
    c.beginPath();
    c.arc(Math.cos(a) * d, Math.sin(a) * d, ppc * (0.04 + rng() * 0.09), 0, TAU);
    c.fill();
  }
  c.restore();
  return cv;
}

/** Charred spots and darkened edge; faded in during overbake/burn. */
function drawChar(g: Geo): HTMLCanvasElement {
  const [cv, c] = centred(g.N);
  const asset = getAsset('baking/char_overlay.webp');
  if (asset) {
    c.drawImage(asset, -g.R, -g.R, g.R * 2, g.R * 2);
    return cv;
  }
  const rng = mulberry32(hash2(g.seed, 91));
  const { R, rim, ppc } = g;
  circlePath(c, R, mulberry32(hash2(g.seed, 11)), 0.008);
  c.save();
  c.clip();
  const eg = c.createRadialGradient(0, 0, R - rim * 0.9, 0, 0, R);
  eg.addColorStop(0, 'rgba(30,14,6,0)');
  eg.addColorStop(1, 'rgba(25,10,4,.75)');
  c.fillStyle = eg;
  c.fillRect(-R, -R, R * 2, R * 2);
  const spots = Math.round(R * 0.55);
  for (let i = 0; i < spots; i++) {
    const a = rng() * TAU;
    const onRim = rng() < 0.78;
    const d = onRim ? R - rim * (0.1 + rng() * 0.9) : rng() * (R - rim);
    const sr = ppc * (0.12 + rng() * (onRim ? 0.4 : 0.25));
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const sg = c.createRadialGradient(x, y, 0, x, y, sr);
    sg.addColorStop(0, 'rgba(22,9,3,.85)');
    sg.addColorStop(0.6, 'rgba(50,22,8,.5)');
    sg.addColorStop(1, 'rgba(60,30,10,0)');
    c.fillStyle = sg;
    c.beginPath();
    c.arc(x, y, sr, 0, TAU);
    c.fill();
  }
  c.restore();
  return cv;
}

const SAUCE_STYLE: Record<SauceId, { a: string; b: string; swirl: string; gloss: string }> = {
  tomato: { a: '#d23a26', b: '#a8231a', swirl: 'rgba(110,15,10,.35)', gloss: 'rgba(255,190,150,.25)' },
  bbq: { a: '#7a3a1c', b: '#4e2210', swirl: 'rgba(25,8,2,.45)', gloss: 'rgba(255,200,140,.3)' },
  pesto: { a: '#6a9a34', b: '#4b7a26', swirl: 'rgba(30,70,15,.4)', gloss: 'rgba(235,245,150,.3)' },
};

function drawSauce(g: Geo, sauce: SauceId): HTMLCanvasElement {
  const [cv, c] = centred(g.N);
  const asset = getAsset(`sauces/${sauce}.webp`);
  if (asset) {
    c.drawImage(asset, -g.R, -g.R, g.R * 2, g.R * 2);
    return cv;
  }
  const rng = mulberry32(hash2(g.seed, 31));
  const { R, rim, ppc } = g;
  const Rs = R - rim * 0.88;
  const st = SAUCE_STYLE[sauce];
  c.save();
  circlePath(c, Rs, rng, 0.03, 28);
  c.shadowColor = 'rgba(60,20,5,.35)';
  c.shadowBlur = ppc * 0.5;
  c.fillStyle = st.a;
  c.fill();
  c.shadowColor = 'transparent';
  c.clip();
  const gr = c.createRadialGradient(-Rs * 0.2, -Rs * 0.25, 0, 0, 0, Rs);
  gr.addColorStop(0, st.a);
  gr.addColorStop(1, st.b);
  c.fillStyle = gr;
  c.fillRect(-R, -R, R * 2, R * 2);
  // spiral swirl, like ladled sauce
  c.strokeStyle = st.swirl;
  c.lineWidth = ppc * 0.5;
  c.lineCap = 'round';
  c.beginPath();
  for (let t = 0; t < 22; t += 0.15) {
    const r = (t / 22) * Rs * 0.95;
    const x = Math.cos(t) * r + (rng() - 0.5) * ppc * 0.08;
    const y = Math.sin(t) * r + (rng() - 0.5) * ppc * 0.08;
    if (t === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
  for (let i = 0; i < Rs * 0.9; i++) {
    const a = rng() * TAU;
    const d = Math.sqrt(rng()) * Rs;
    c.fillStyle = rng() < 0.5 ? st.swirl : st.gloss;
    c.beginPath();
    c.ellipse(Math.cos(a) * d, Math.sin(a) * d, ppc * (0.1 + rng() * 0.35), ppc * (0.07 + rng() * 0.2), rng() * 3, 0, TAU);
    c.fill();
  }
  if (sauce === 'pesto') {
    for (let i = 0; i < 90; i++) {
      const a = rng() * TAU;
      const d = Math.sqrt(rng()) * Rs;
      c.fillStyle = rng() < 0.4 ? 'rgba(250,235,190,.85)' : 'rgba(35,80,20,.7)';
      c.beginPath();
      c.ellipse(Math.cos(a) * d, Math.sin(a) * d, ppc * 0.11, ppc * 0.07, rng() * 3, 0, TAU);
      c.fill();
    }
  }
  c.restore();
  return cv;
}

interface CheeseStyle { cols: string[]; len: number; wid: number; density: number }
const CHEESE_STYLE: Record<CheeseId, CheeseStyle> = {
  mozzarella: { cols: ['#fbf3d8', '#f2e5bd', '#fffaea'], len: 1.5, wid: 0.2, density: 1.1 },
  cheddar: { cols: ['#f3a838', '#e88f24', '#f8c35e'], len: 1.4, wid: 0.2, density: 1.0 },
  parmesan: { cols: ['#f4e6ad', '#e9d58f', '#fbf1c9'], len: 0.7, wid: 0.12, density: 1.6 },
  fourCheese: { cols: ['#fbf3d8', '#f3a838', '#f4e6ad', '#fffaea', '#e7d9a8'], len: 1.2, wid: 0.18, density: 1.2 },
};

function cheeseRadius(g: Geo): number {
  return (g.R - g.rim * 0.88) * 0.95;
}

function drawShreds(g: Geo, cheese: CheeseId): HTMLCanvasElement {
  const [cv, c] = centred(g.N);
  const asset = getAsset(`cheeses/${cheese}_shred.webp`);
  if (asset) {
    c.drawImage(asset, -g.R, -g.R, g.R * 2, g.R * 2);
    return cv;
  }
  const rng = mulberry32(hash2(g.seed, 53));
  const st = CHEESE_STYLE[cheese];
  const Rc = cheeseRadius(g);
  const n = Math.round(((Math.PI * Rc * Rc) / (g.ppc * g.ppc)) * 0.55 * st.density);
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU;
    const d = Math.sqrt(rng()) * Rc * 0.97;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const ang = rng() * TAU;
    const L = g.ppc * st.len * (0.5 + rng() * 0.7);
    const bend = (rng() - 0.5) * L * 0.9;
    const x2 = x + Math.cos(ang) * L;
    const y2 = y + Math.sin(ang) * L;
    if (Math.hypot(x2, y2) > Rc) continue;
    const mx = (x + x2) / 2 - Math.sin(ang) * bend;
    const my = (y + y2) / 2 + Math.cos(ang) * bend;
    c.strokeStyle = 'rgba(120,70,20,.28)';
    c.lineWidth = g.ppc * st.wid * 1.25;
    c.beginPath();
    c.moveTo(x, y + g.ppc * 0.05);
    c.quadraticCurveTo(mx, my + g.ppc * 0.05, x2, y2 + g.ppc * 0.05);
    c.stroke();
    c.strokeStyle = st.cols[Math.floor(rng() * st.cols.length)];
    c.lineWidth = g.ppc * st.wid * (0.8 + rng() * 0.5);
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(mx, my, x2, y2);
    c.stroke();
  }
  return cv;
}

function drawMelt(g: Geo, cheese: CheeseId): HTMLCanvasElement {
  const [cv, c] = centred(g.N);
  const asset = getAsset(`cheeses/${cheese}_melted.webp`);
  if (asset) {
    c.drawImage(asset, -g.R, -g.R, g.R * 2, g.R * 2);
    return cv;
  }
  const rng = mulberry32(hash2(g.seed, 77));
  const st = CHEESE_STYLE[cheese];
  const Rc = cheeseRadius(g) * 0.985;
  const { ppc } = g;
  c.save();
  circlePath(c, Rc, rng, 0.035, 30);
  c.shadowColor = 'rgba(90,40,5,.3)';
  c.shadowBlur = ppc * 0.35;
  const base = c.createRadialGradient(-Rc * 0.2, -Rc * 0.25, 0, 0, 0, Rc);
  base.addColorStop(0, st.cols[0]);
  base.addColorStop(1, st.cols[1]);
  c.fillStyle = base;
  c.globalAlpha = 0.8;
  c.fill();
  c.shadowColor = 'transparent';
  c.globalAlpha = 1;
  c.clip();
  // pooled colour variation (four-cheese gets the most variety)
  for (let i = 0; i < 60; i++) {
    const a = rng() * TAU;
    const d = Math.sqrt(rng()) * Rc;
    const r = ppc * (0.8 + rng() * 1.8);
    const col = st.cols[Math.floor(rng() * st.cols.length)];
    const gr = c.createRadialGradient(Math.cos(a) * d, Math.sin(a) * d, 0, Math.cos(a) * d, Math.sin(a) * d, r);
    gr.addColorStop(0, col);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr;
    c.globalAlpha = 0.55;
    c.beginPath();
    c.arc(Math.cos(a) * d, Math.sin(a) * d, r, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
  // holes where sauce shows through
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < Rc * 0.16; i++) {
    const a = rng() * TAU;
    const d = Math.sqrt(rng()) * Rc * 0.95;
    c.fillStyle = 'rgba(0,0,0,.9)';
    c.beginPath();
    c.ellipse(Math.cos(a) * d, Math.sin(a) * d, ppc * (0.2 + rng() * 0.8), ppc * (0.12 + rng() * 0.5), rng() * 3, 0, TAU);
    c.fill();
  }
  c.globalCompositeOperation = 'source-over';
  // golden blisters
  for (let i = 0; i < Rc * 0.28; i++) {
    const a = rng() * TAU;
    const d = Math.sqrt(rng()) * Rc * 0.95;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const r = ppc * (0.2 + rng() * 0.6);
    const gr = c.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(190,110,35,.55)');
    gr.addColorStop(1, 'rgba(190,110,35,0)');
    c.fillStyle = gr;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
  }
  // glossy highlights
  for (let i = 0; i < Rc * 0.2; i++) {
    const a = rng() * TAU;
    const d = Math.sqrt(rng()) * Rc * 0.95;
    c.fillStyle = 'rgba(255,255,240,.22)';
    c.beginPath();
    c.ellipse(Math.cos(a) * d, Math.sin(a) * d, ppc * (0.2 + rng() * 0.5), ppc * 0.12, rng() * 3, 0, TAU);
    c.fill();
  }
  c.restore();
  return cv;
}

function drawToppings(g: Geo, placed: Placed[]): HTMLCanvasElement {
  const [cv, c] = centred(g.N);
  for (const p of placed) {
    const s = getSprite(p.id, p.variant, g.ppc);
    c.save();
    c.translate(p.x * g.ppc, p.y * g.ppc);
    c.rotate(p.rot);
    c.scale(p.scale, p.scale);
    c.drawImage(s.img, -s.half, -s.half);
    c.restore();
  }
  return cv;
}

function release(c: HTMLCanvasElement | undefined): void {
  if (c) {
    c.width = 0;
    c.height = 0;
  }
}

/** Caches each layer by only the recipe fields that affect it. */
export class LayerCache {
  private crust: { key: string; raw: HTMLCanvasElement; baked: HTMLCanvasElement; char: HTMLCanvasElement } | null = null;
  private sauce: { key: string; cv: HTMLCanvasElement } | null = null;
  private cheese: { key: string; shred: HTMLCanvasElement; melt: HTMLCanvasElement } | null = null;
  private top: { key: string; cv: HTMLCanvasElement; count: number } | null = null;
  builds = 0;

  get(r: Recipe, N: number, ppc: number, toppingKey: string): Layers {
    const g = geo(N, ppc, r.size, r.crust, r.seed);
    const base = `${N}|${r.size}|${r.crust}|${r.seed}`;
    if (this.crust?.key !== base) {
      this.dropCrust();
      this.crust = {
        key: base,
        raw: drawCrust(g, RAW, `crusts/${r.crust}_raw.webp`, 1),
        baked: drawCrust(g, BAKED, `crusts/${r.crust}_baked.webp`, 1),
        char: drawChar(g),
      };
      this.builds++;
    }
    const sk = `${base}|${r.sauce}`;
    if (this.sauce?.key !== sk) {
      release(this.sauce?.cv);
      this.sauce = { key: sk, cv: drawSauce(g, r.sauce) };
      this.builds++;
    }
    const ck = `${base}|${r.cheese}`;
    if (this.cheese?.key !== ck) {
      release(this.cheese?.shred);
      release(this.cheese?.melt);
      this.cheese = { key: ck, shred: drawShreds(g, r.cheese), melt: drawMelt(g, r.cheese) };
      this.builds++;
    }
    const tk = `${base}|${toppingKey}`;
    if (this.top?.key !== tk) {
      release(this.top?.cv);
      const placed = layoutToppings(r);
      this.top = { key: tk, cv: drawToppings(g, placed), count: placed.length };
      this.builds++;
    }
    return {
      crustRaw: this.crust.raw, crustBaked: this.crust.baked, crustChar: this.crust.char,
      sauce: this.sauce.cv, cheeseShred: this.cheese.shred, cheeseMelt: this.cheese.melt,
      toppings: this.top.cv, spriteCount: this.top.count,
    };
  }

  private dropCrust(): void {
    if (!this.crust) return;
    release(this.crust.raw);
    release(this.crust.baked);
    release(this.crust.char);
    this.crust = null;
  }

  dispose(): void {
    this.dropCrust();
    release(this.sauce?.cv);
    release(this.cheese?.shred);
    release(this.cheese?.melt);
    release(this.top?.cv);
    this.sauce = this.cheese = this.top = null;
  }
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export interface BakeVisual {
  golden: number;
  melt: number;
  char: number;
}

export function bakeVisual(p: number): BakeVisual {
  return { golden: smooth(0.08, 0.6, p), melt: smooth(0.1, 0.5, p), char: smooth(0.66, 1, p) };
}

/** Composites the layers for bake progress p onto ctx (origin top-left, N x N). */
export function composePizza(ctx: Ctx, L: Layers, N: number, p: number, R: number): void {
  const v = bakeVisual(p);
  ctx.clearRect(0, 0, N, N);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(L.crustRaw, 0, 0);
  if (v.golden > 0) {
    ctx.globalAlpha = v.golden;
    ctx.drawImage(L.crustBaked, 0, 0);
    ctx.globalAlpha = 1;
  }
  ctx.drawImage(L.sauce, 0, 0);
  // sauce darkens/caramelises slightly as it bakes
  ctx.globalAlpha = 1 - v.melt * 0.85;
  ctx.drawImage(L.cheeseShred, 0, 0);
  ctx.globalAlpha = v.melt;
  ctx.drawImage(L.cheeseMelt, 0, 0);
  ctx.globalAlpha = 1;
  ctx.drawImage(L.toppings, 0, 0);
  // heat tint on everything painted so far
  const a0 = 0.09 * v.golden + 0.3 * v.char;
  const a1 = 0.2 * v.golden + 0.55 * v.char;
  if (a1 > 0.001) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    const g = ctx.createRadialGradient(N / 2, N / 2, R * 0.2, N / 2, N / 2, R);
    g.addColorStop(0, `rgba(120,70,20,${a0})`);
    g.addColorStop(1, `rgba(90,45,12,${a1})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, N, N);
    ctx.restore();
  }
  if (v.char > 0) {
    ctx.globalAlpha = v.char;
    ctx.drawImage(L.crustChar, 0, 0);
    ctx.globalAlpha = 1;
  }
}
