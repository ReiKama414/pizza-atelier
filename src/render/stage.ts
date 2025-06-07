import { MAX_RADIUS, SIZE_RADIUS } from '../data/catalog';
import { layerKey } from '../engine/recipe';
import { TOPPING_IDS, type Recipe } from '../engine/types';
import { hitSlice, makeSlices, restOffset, sliceMid, sliceRange, type SliceState } from '../engine/slices';
import { getAsset } from './assets';
import { LayerCache, composePizza, type Layers } from './layers';
import { ctx2d, makeCanvas } from './sprites';

type Theme = 'dark' | 'light';

export interface StageState {
  recipe: Recipe;
  bake: number;
  sliced: boolean;
  theme: Theme;
  baking: boolean;
  reducedMotion: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  spark: boolean;
  bubble?: boolean;
}

interface Drop {
  img: CanvasImageSource;
  x: number;
  y: number;
  sx: number;
  sy: number;
  rot: number;
  t: number;
  dur: number;
  size: number;
}

interface Drag {
  i: number;
  px: number;
  py: number;
  sox: number;
  soy: number;
  moved: boolean;
  id: number;
}

const BG: Record<Theme, string> = { dark: '#171717', light: '#F6F0E6' };

/**
 * Imperative Canvas 2D stage. React only pushes state in via `update`; pointer drags and
 * animation frames never touch React. Draws only when something changed or is animating.
 */
export class Stage {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private buffer: HTMLCanvasElement;
  private bctx: CanvasRenderingContext2D;
  private layers = new LayerCache();
  private st: StageState;
  private N = 0;
  private ppc = 1;
  private R = 1;
  private dpr = 1;
  private slices: SliceState[] = [];
  private order: number[] = [];
  private drag: Drag | null = null;
  private particles: Particle[] = [];
  private raf = 0;
  private last = 0;
  private dirtyBuffer = true;
  private dirty = true;
  private burstT = 0;
  private cutT = 0;
  private spawnAcc = 0;
  private steamSprite: HTMLCanvasElement;
  private drops: Drop[] = [];
  private icons = new Map<string, HTMLImageElement>();
  private wasAnim = false;
  private bubbleAcc = 0;
  private popX = 0;
  private popV = 0;
  private lastKey = '';
  private lastSliceCount = -1;
  private lastSliced = false;
  private destroyed = false;
  draws = 0;
  bufferRenders = 0;

  constructor(canvas: HTMLCanvasElement, initial: StageState) {
    this.canvas = canvas;
    this.ctx = ctx2d(canvas);
    this.buffer = makeCanvas(1);
    this.bctx = ctx2d(this.buffer);
    this.st = initial;
    if (!initial.reducedMotion) this.popX = -0.32;
    this.steamSprite = makeCanvas(64);
    const s = ctx2d(this.steamSprite);
    const g = s.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    s.fillStyle = g;
    s.fillRect(0, 0, 64, 64);
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onUp);
  }

  resize(cssSize: number, dpr: number): void {
    if (this.destroyed) return;
    const d = Math.min(dpr, 2.5);
    const N = Math.max(64, Math.round(cssSize * d));
    if (N === this.N) return;
    this.N = N;
    this.dpr = d;
    this.canvas.width = N;
    this.canvas.height = N;
    this.buffer.width = N;
    this.buffer.height = N;
    this.ppc = N / (2 * MAX_RADIUS * 1.18);
    this.R = SIZE_RADIUS[this.st.recipe.size] * this.ppc;
    this.layers.dispose();
    this.lastKey = '';
    this.dirtyBuffer = true;
    this.syncSlices(true);
    this.invalidate();
  }

  update(next: StageState): void {
    if (this.destroyed) return;
    const prev = this.st;
    this.st = next;
    const prevR = SIZE_RADIUS[prev.recipe.size] * this.ppc;
    this.R = SIZE_RADIUS[next.recipe.size] * this.ppc;
    if (next.reducedMotion) {
      this.popX = this.popV = 0;
      this.drops = [];
    } else if (layerKey(prev.recipe) !== layerKey(next.recipe)) {
      if (prev.recipe.size !== next.recipe.size && prevR > 0) {
        this.popX = prevR / this.R - 1;
        this.popV = 0;
      } else {
        this.popX = Math.min(this.popX, 0) - 0.022;
        this.popV += 0.35;
      }
    }
    if (prev.bake !== next.bake || layerKey(prev.recipe) !== layerKey(next.recipe) || prev.theme !== next.theme) {
      this.dirtyBuffer = true;
    }
    if (prev.baking && !next.baking) this.particles = this.particles.filter((p) => p.spark);
    this.syncSlices(false);
    this.invalidate();
  }

  burst(): void {
    if (this.st.reducedMotion) return;
    this.burstT = 1;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      this.particles.push({
        x: this.N / 2 + Math.cos(a) * this.R * 0.5, y: this.N / 2 + Math.sin(a) * this.R * 0.5,
        vx: Math.cos(a) * this.R * 0.5, vy: Math.sin(a) * this.R * 0.5 - this.R * 0.2,
        life: 0, max: 0.9, size: this.ppc * (0.25 + Math.random() * 0.25), spark: true,
      });
    }
    this.invalidate();
  }

  /** Sprinkle a few topping sprites from above; the real layer is already composited underneath. */
  dropToppings(id: string, url: string, amount: 'light' | 'normal' | 'extra', side: 'whole' | 'left' | 'right'): void {
    if (this.st.reducedMotion || !this.N || this.st.sliced) return;
    let img = this.icons.get(id);
    if (!img) {
      img = new Image();
      img.src = url;
      this.icons.set(id, img);
    }
    const n = amount === 'light' ? 3 : amount === 'normal' ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * this.R * 0.72;
      let x = Math.cos(a) * d;
      if (side === 'left') x = -Math.abs(x);
      if (side === 'right') x = Math.abs(x);
      const y = Math.sin(a) * d;
      this.drops.push({
        img,
        x: this.N / 2 + x,
        y: this.N / 2 + y,
        sx: this.N / 2 + x * 0.6 + (Math.random() - 0.5) * this.R * 0.3,
        sy: this.N / 2 - this.R * (1.05 + Math.random() * 0.25),
        rot: (Math.random() - 0.5) * 2.4,
        t: -i * 0.045,
        dur: 0.42 + Math.random() * 0.12,
        size: this.ppc * 4.4,
      });
    }
    this.invalidate();
  }

  /** Small PNG data URL of the current plate (for the fly-to-cart effect). */
  thumb(px: number): string {
    const out = makeCanvas(px);
    const x = ctx2d(out);
    x.beginPath();
    x.arc(px / 2, px / 2, px / 2, 0, Math.PI * 2);
    x.clip();
    x.fillStyle = BG[this.st.theme];
    x.fillRect(0, 0, px, px);
    const c = this.N / 2;
    const r = this.R * 1.08;
    x.drawImage(this.canvas, c - r, c - r, r * 2, r * 2, 0, 0, px, px);
    return out.toDataURL('image/png');
  }

  resetSlices(): void {
    this.slices = makeSlices(this.st.recipe.slices, this.R * 0.045);
    this.slices.forEach((s) => {
      const o = restOffset(this.st.recipe.slices, s.index, this.R * 0.045);
      s.ox = s.oy = 0;
      s.tx = o.x;
      s.ty = o.y;
    });
    this.order = this.slices.map((s) => s.index);
    this.cutT = this.st.reducedMotion ? 0 : 1;
    this.invalidate();
  }

  /** Send every slice back to its resting place (animated). */
  returnAll(): void {
    const n = this.st.recipe.slices;
    for (const s of this.slices) {
      const o = restOffset(n, s.index, this.R * 0.045);
      s.tx = o.x;
      s.ty = o.y;
      s.trot = 0;
      s.lifted = false;
      s.dragging = false;
    }
    this.order = this.slices.map((s) => s.index);
    this.invalidate();
  }

  private syncSlices(force: boolean): void {
    const n = this.st.recipe.slices;
    if (this.st.sliced && (force || n !== this.lastSliceCount || !this.lastSliced)) this.resetSlices();
    this.lastSliceCount = n;
    this.lastSliced = this.st.sliced;
  }

  private invalidate(): void {
    this.dirty = true;
    if (!this.raf && !this.destroyed) this.raf = requestAnimationFrame(this.frame);
  }

  private animating(): boolean {
    if (this.burstT > 0 || this.cutT > 0 || this.particles.length || this.drops.length) return true;
    if (Math.abs(this.popX) > 0.0004 || Math.abs(this.popV) > 0.004) return true;
    if (this.st.baking && !this.st.reducedMotion) return true;
    return this.slices.some((s) => !s.dragging && (Math.abs(s.tx - s.ox) > 0.3 || Math.abs(s.ty - s.oy) > 0.3 || Math.abs(s.trot - s.rot) > 0.002));
  }

  private frame = (t: number): void => {
    this.raf = 0;
    if (this.destroyed || !this.N) return;
    const dt = Math.min(0.05, this.last ? (t - this.last) / 1000 : 0.016);
    this.last = t;
    this.step(dt);
    const anim = this.animating();
    if (this.dirty || anim || this.wasAnim) this.draw();
    this.wasAnim = anim;
    this.dirty = false;
    if (anim) this.raf = requestAnimationFrame(this.frame);
    else this.last = 0;
  };

  private step(dt: number): void {
    const k = 1 - Math.exp(-dt * 14);
    for (const s of this.slices) {
      if (s.dragging) continue;
      if (Math.abs(s.tx - s.ox) <= 0.3 && Math.abs(s.ty - s.oy) <= 0.3 && Math.abs(s.trot - s.rot) <= 0.002) {
        s.ox = s.tx;
        s.oy = s.ty;
        s.rot = s.trot;
        continue;
      }
      s.ox += (s.tx - s.ox) * k;
      s.oy += (s.ty - s.oy) * k;
      s.rot += (s.trot - s.rot) * k;
    }
    if (Math.abs(this.popX) > 0.0004 || Math.abs(this.popV) > 0.004) {
      this.popV += (-230 * this.popX - 15 * this.popV) * dt;
      this.popX += this.popV * dt;
    }
    if (Math.abs(this.popX) <= 0.0004 && Math.abs(this.popV) <= 0.004) this.popX = this.popV = 0;
    if (this.drops.length) {
      for (const d of this.drops) {
        const was = d.t < d.dur;
        d.t += dt;
        if (was && d.t >= d.dur) {
          for (let i = 0; i < 3; i++) {
            const a = Math.random() * Math.PI * 2;
            this.particles.push({
              x: d.x, y: d.y, vx: Math.cos(a) * this.ppc * 3, vy: Math.sin(a) * this.ppc * 3 - this.ppc * 2,
              life: 0, max: 0.4, size: this.ppc * 0.22, spark: true,
            });
          }
        }
      }
      this.drops = this.drops.filter((d) => d.t < d.dur + 0.18);
    }
    if (this.cutT > 0) this.cutT = Math.max(0, this.cutT - dt * 2.5);
    if (this.burstT > 0) this.burstT = Math.max(0, this.burstT - dt * 1.2);
    if (this.st.baking && !this.st.reducedMotion) {
      this.spawnAcc += dt * 16;
      while (this.spawnAcc > 1) {
        this.spawnAcc -= 1;
        const a = Math.random() * Math.PI * 2;
        const d = Math.sqrt(Math.random()) * this.R * 0.8;
        this.particles.push({
          x: this.N / 2 + Math.cos(a) * d, y: this.N / 2 + Math.sin(a) * d,
          vx: (Math.random() - 0.5) * this.ppc * 1.2, vy: -this.ppc * (2 + Math.random() * 2.5),
          life: 0, max: 1.6 + Math.random(), size: this.ppc * (1.2 + Math.random() * 1.4), spark: false,
        });
      }
    }
    if (this.st.baking && !this.st.reducedMotion && this.st.bake > 0.2 && this.st.bake < 0.85) {
      this.bubbleAcc += dt * 7;
      while (this.bubbleAcc > 1) {
        this.bubbleAcc -= 1;
        const a = Math.random() * Math.PI * 2;
        const d = Math.sqrt(Math.random()) * this.R * 0.78;
        this.particles.push({
          x: this.N / 2 + Math.cos(a) * d, y: this.N / 2 + Math.sin(a) * d, vx: 0, vy: 0,
          life: 0, max: 0.55 + Math.random() * 0.3, size: this.ppc * (0.35 + Math.random() * 0.45), spark: false, bubble: true,
        });
      }
    }
    for (const p of this.particles) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.spark) p.vy += this.R * 0.9 * dt;
    }
    this.particles = this.particles.filter((p) => p.life < p.max);
  }

  private renderBuffer(): Layers {
    const r = this.st.recipe;
    const tKey = TOPPING_IDS.filter((id) => r.toppings[id])
      .map((id) => `${id}:${r.toppings[id]!.amount}:${r.toppings[id]!.side}`).join(',');
    const L = this.layers.get(r, this.N, this.ppc, tKey);
    composePizza(this.bctx, L, this.N, this.st.bake, this.R);
    this.bufferRenders++;
    return L;
  }

  private draw(): void {
    const { ctx, N } = this;
    if (this.dirtyBuffer || !this.lastKey) {
      const sprites = this.renderBuffer().spriteCount;
      this.dirtyBuffer = false;
      this.lastKey = layerKey(this.st.recipe);
      this.canvas.dataset.sprites = String(sprites);
    }
    ctx.clearRect(0, 0, N, N);
    this.drawPlate();
    if (!this.st.sliced) {
      const k = 1 + this.popX;
      ctx.save();
      ctx.translate(N / 2, N / 2);
      ctx.scale(k, k);
      ctx.translate(-N / 2, -N / 2);
      this.drawShadow(0, 0, 1);
      ctx.drawImage(this.buffer, 0, 0);
      ctx.restore();
    } else {
      this.drawSlices();
    }
    this.drawFx();
    this.draws++;
    const d = this.canvas.dataset;
    d.draws = String(this.draws);
    d.buffers = String(this.bufferRenders);
    d.builds = String(this.layers.builds);
    d.bake = this.st.bake.toFixed(3);
    d.sliced = String(this.st.sliced);
    d.slices = JSON.stringify(
      this.slices.map((s) => {
        const o = restOffset(this.st.recipe.slices, s.index, this.R * 0.045);
        return { i: s.index, dx: Math.round(s.tx - o.x), dy: Math.round(s.ty - o.y), lifted: s.lifted };
      }),
    );
  }

  private drawPlate(): void {
    const { ctx, N } = this;
    const c = N / 2;
    const Rp = MAX_RADIUS * 1.12 * this.ppc;
    const asset = getAsset(`backgrounds/plate_${this.st.theme}.webp`);
    if (asset) {
      ctx.drawImage(asset, c - Rp, c - Rp, Rp * 2, Rp * 2);
      return;
    }
    const dark = this.st.theme === 'dark';
    ctx.save();
    ctx.shadowColor = dark ? 'rgba(0,0,0,.6)' : 'rgba(80,50,20,.28)';
    ctx.shadowBlur = this.ppc * 1.6;
    ctx.shadowOffsetY = this.ppc * 0.5;
    ctx.beginPath();
    ctx.arc(c, c, Rp, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(c - Rp * 0.3, c - Rp * 0.35, Rp * 0.2, c, c, Rp);
    g.addColorStop(0, dark ? '#34343a' : '#ffffff');
    g.addColorStop(1, dark ? '#202024' : '#e8dfcf');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(c, c, Rp * 0.9, 0, Math.PI * 2);
    ctx.fillStyle = dark ? 'rgba(0,0,0,.28)' : 'rgba(120,90,50,.07)';
    ctx.fill();
    ctx.lineWidth = this.ppc * 0.12;
    ctx.strokeStyle = dark ? 'rgba(255,255,255,.1)' : 'rgba(255,255,255,.9)';
    ctx.beginPath();
    ctx.arc(c, c, Rp * 0.985, Math.PI * 1.05, Math.PI * 1.6);
    ctx.stroke();
  }

  private drawShadow(ox: number, oy: number, strength: number): void {
    const { ctx, N, R } = this;
    const c = N / 2;
    const g = ctx.createRadialGradient(c + ox, c + oy + R * 0.06, R * 0.7, c + ox, c + oy + R * 0.06, R * 1.08);
    g.addColorStop(0, `rgba(0,0,0,${0.4 * strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c + ox, c + oy + R * 0.06, R * 1.08, 0, Math.PI * 2);
    ctx.fill();
  }

  private wedge(ctx: CanvasRenderingContext2D, i: number, r: number): void {
    const [a0, a1] = sliceRange(this.st.recipe.slices, i);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, a0, a1);
    ctx.closePath();
  }

  private drawSlices(): void {
    const { ctx, N, R } = this;
    const c = N / 2;
    const n = this.st.recipe.slices;
    for (const idx of this.order) {
      const s = this.slices[idx];
      if (!s) continue;
      const o = restOffset(n, idx, R * 0.045);
      const d = Math.hypot(s.ox - o.x, s.oy - o.y);
      const lift = Math.min(1, d / (R * 0.25));
      ctx.save();
      ctx.translate(c + s.ox, c + s.oy);
      ctx.rotate(s.rot);
      if (lift > 0.02 || s.dragging) {
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,.5)';
        ctx.shadowBlur = this.ppc * (0.8 + lift * 1.6);
        ctx.shadowOffsetY = this.ppc * (0.3 + lift * 0.9);
        this.wedge(ctx, idx, R);
        ctx.fillStyle = '#2a1a0c';
        ctx.fill();
        ctx.restore();
      }
      this.wedge(ctx, idx, R + 1);
      ctx.save();
      ctx.clip();
      ctx.drawImage(this.buffer, -c, -c);
      ctx.restore();
      const [a0, a1] = sliceRange(n, idx);
      ctx.strokeStyle = 'rgba(255,238,200,.28)';
      ctx.lineWidth = Math.max(1, this.ppc * 0.07);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * R, Math.sin(a0) * R);
      ctx.lineTo(0, 0);
      ctx.lineTo(Math.cos(a1) * R, Math.sin(a1) * R);
      ctx.stroke();
      ctx.restore();
      this.drawStrands(s, idx, o, d);
    }
    if (this.cutT > 0) {
      ctx.save();
      ctx.translate(c, c);
      ctx.strokeStyle = `rgba(255,250,235,${this.cutT * 0.85})`;
      ctx.lineWidth = this.ppc * 0.18;
      ctx.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const a = sliceRange(n, i)[0];
        const len = R * (1 - this.cutT * 0.4);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /** Stretched cheese between a lifted slice and the pizza it left. Fades with distance. */
  private drawStrands(s: SliceState, idx: number, rest: { x: number; y: number }, d: number): void {
    const { ctx, R, N } = this;
    if (d < this.ppc * 0.8 || d > R * 0.75) return;
    const c = N / 2;
    const n = this.st.recipe.slices;
    const [a0, a1] = sliceRange(n, idx);
    const cs = Math.cos(s.rot);
    const sn = Math.sin(s.rot);
    const fade = 1 - d / (R * 0.75);
    ctx.save();
    ctx.lineCap = 'round';
    for (const a of [a0, a1]) {
      for (const f of [0.35, 0.62, 0.88]) {
        const lx = Math.cos(a) * R * f;
        const ly = Math.sin(a) * R * f;
        const x1 = c + s.ox + lx * cs - ly * sn;
        const y1 = c + s.oy + lx * sn + ly * cs;
        const x0 = c + rest.x + lx;
        const y0 = c + rest.y + ly;
        const sag = d * 0.18 * (1 - f * 0.4);
        const mx = (x0 + x1) / 2;
        const my = (y0 + y1) / 2 + sag;
        ctx.strokeStyle = `rgba(246,224,150,${0.75 * fade})`;
        ctx.lineWidth = Math.max(0.8, this.ppc * 0.22 * fade);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(mx, my, x1, y1);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255,248,215,${0.45 * fade})`;
        ctx.lineWidth = Math.max(0.5, this.ppc * 0.08 * fade);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawFx(): void {
    const { ctx, N } = this;
    if (this.st.reducedMotion) return;
    for (const p of this.particles) {
      const f = p.life / p.max;
      if (p.bubble) {
        // cheese bubble: swells, then pops into a thin ring
        const r = p.size * (f < 0.8 ? 0.4 + f : 1.3 + (f - 0.8) * 2);
        ctx.globalAlpha = f < 0.8 ? 0.35 : (1 - f) * 1.4;
        ctx.strokeStyle = 'rgba(255,240,190,.9)';
        ctx.fillStyle = f < 0.8 ? 'rgba(255,226,150,.35)' : 'transparent';
        ctx.lineWidth = Math.max(0.8, this.ppc * 0.08);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.spark) {
        ctx.globalAlpha = (1 - f) * 0.9;
        ctx.fillStyle = '#ffd98a';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - f * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = Math.sin(f * Math.PI) * 0.16;
        const s = p.size * (1 + f * 1.2);
        ctx.drawImage(this.steamSprite, p.x - s, p.y - s, s * 2, s * 2);
      }
    }
    ctx.globalAlpha = 1;
    for (const d of this.drops) {
      if (d.t < 0) continue;
      const p = Math.min(1, d.t / d.dur);
      const e = p * p * p;
      const x = d.sx + (d.x - d.sx) * e;
      const y = d.sy + (d.y - d.sy) * e;
      const land = d.t > d.dur ? 1 - (d.t - d.dur) / 0.18 : 1;
      const sc = (1.7 - 0.7 * e) * (d.t > d.dur ? 1 + (1 - land) * 0.25 : 1);
      ctx.save();
      ctx.globalAlpha = Math.min(1, p * 5) * land * 0.95;
      ctx.translate(x, y);
      ctx.rotate(d.rot * (1 - e));
      ctx.scale(sc, sc);
      ctx.drawImage(d.img, -d.size / 2, -d.size / 2, d.size, d.size);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (this.burstT > 0) {
      const t = 1 - this.burstT;
      const g = ctx.createRadialGradient(N / 2, N / 2, this.R * (0.6 + t * 0.5), N / 2, N / 2, this.R * (0.9 + t * 0.4));
      g.addColorStop(0, 'rgba(255,214,140,0)');
      g.addColorStop(0.5, `rgba(255,214,140,${this.burstT * 0.4})`);
      g.addColorStop(1, 'rgba(255,214,140,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, N, N);
    }
  }

  private pointer(e: PointerEvent): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    const k = this.N / r.width;
    return { x: (e.clientX - r.left) * k - this.N / 2, y: (e.clientY - r.top) * k - this.N / 2 };
  }

  private bringToFront(i: number): void {
    this.order = this.order.filter((x) => x !== i);
    this.order.push(i);
  }

  private onDown = (e: PointerEvent): void => {
    if (!this.st.sliced || this.drag) return;
    const p = this.pointer(e);
    const i = hitSlice(this.slices, this.st.recipe.slices, p.x, p.y, this.R, this.order);
    if (i < 0) return;
    const s = this.slices[i];
    this.canvas.setPointerCapture(e.pointerId);
    this.drag = { i, px: p.x, py: p.y, sox: s.ox, soy: s.oy, moved: false, id: e.pointerId };
    this.bringToFront(i);
    this.invalidate();
  };

  private onMove = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const p = this.pointer(e);
    const dx = p.x - d.px;
    const dy = p.y - d.py;
    if (!d.moved && Math.hypot(dx, dy) < 6 * this.dpr) return;
    d.moved = true;
    const s = this.slices[d.i];
    const lim = this.N / 2 - this.R * 0.3;
    s.dragging = true;
    s.lifted = true;
    s.ox = Math.max(-lim, Math.min(lim, d.sox + dx));
    s.oy = Math.max(-lim, Math.min(lim, d.soy + dy));
    s.tx = s.ox;
    s.ty = s.oy;
    s.rot = s.trot = Math.max(-0.35, Math.min(0.35, (dx / this.R) * 0.25));
    this.invalidate();
  };

  private onUp = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    this.drag = null;
    const s = this.slices[d.i];
    const n = this.st.recipe.slices;
    const rest = restOffset(n, d.i, this.R * 0.045);
    s.dragging = false;
    const home = () => {
      s.tx = rest.x;
      s.ty = rest.y;
      s.trot = 0;
      s.lifted = false;
    };
    if (d.moved) {
      if (Math.hypot(s.ox - rest.x, s.oy - rest.y) < this.R * 0.12) home();
      else s.lifted = true;
    } else if (s.lifted || Math.hypot(s.tx - rest.x, s.ty - rest.y) > 2) {
      home();
    } else {
      const m = sliceMid(n, d.i);
      s.tx = rest.x + Math.cos(m) * this.R * 0.22;
      s.ty = rest.y + Math.sin(m) * this.R * 0.22;
      s.trot = Math.cos(m) >= 0 ? 0.08 : -0.08;
      s.lifted = true;
    }
    this.invalidate();
  };

  toBlob(): Promise<Blob | null> {
    const out = makeCanvas(this.N);
    const x = ctx2d(out);
    x.fillStyle = BG[this.st.theme];
    x.fillRect(0, 0, this.N, this.N);
    x.drawImage(this.canvas, 0, 0);
    return new Promise((res) => out.toBlob(res, 'image/png'));
  }

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointercancel', this.onUp);
    this.layers.dispose();
    this.buffer.width = 0;
    this.buffer.height = 0;
    this.steamSprite.width = 0;
    this.particles = [];
    this.drops = [];
  }
}
