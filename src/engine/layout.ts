import { AMOUNT_MULT, CRUST_RIM, SIZE_RADIUS, TOPPINGS } from '../data/catalog';
import { hash2, mulberry32 } from './prng';
import type { Recipe, ToppingId } from './types';

export interface Placed {
  id: ToppingId;
  /** cm from pizza centre */
  x: number;
  y: number;
  rot: number;
  scale: number;
  variant: number;
}

export const SPRITE_VARIANTS = 4;
const MAX_SPRITES = 900;
const CANDIDATES = 6;

/** Usable topping radius in cm (inside the crust rim). */
export function innerRadius(r: Recipe): number {
  return SIZE_RADIUS[r.size] - CRUST_RIM[r.crust] - 0.2;
}

/**
 * Deterministic natural scatter. Uses best-candidate sampling so toppings spread out
 * instead of forming a regular grid or clustering in the centre. Same recipe => same result.
 */
export function layoutToppings(r: Recipe): Placed[] {
  const Rin = innerRadius(r);
  const area = Math.PI * Rin * Rin;
  const plan: { idx: number; def: (typeof TOPPINGS)[number]; count: number; side: string }[] = [];
  TOPPINGS.forEach((def, idx) => {
    const sel = r.toppings[def.id];
    if (!sel) return;
    const sideF = sel.side === 'whole' ? 1 : 0.5;
    const n = (def.coverage * area * sideF * AMOUNT_MULT[sel.amount]) / (Math.PI * def.radius * def.radius);
    plan.push({ idx, def, count: Math.max(1, Math.round(n)), side: sel.side });
  });
  const total = plan.reduce((a, p) => a + p.count, 0);
  const k = total > MAX_SPRITES ? MAX_SPRITES / total : 1;

  const placed: Placed[] = [];
  const radii: number[] = [];
  for (const p of plan) {
    const rng = mulberry32(hash2(r.seed, p.idx + 1));
    const count = Math.max(1, Math.floor(p.count * k));
    for (let n = 0; n < count; n++) {
      const scale = 0.9 + rng() * 0.22;
      const rr = p.def.radius * scale;
      const lim = Rin - rr * 0.8;
      if (lim <= 0) continue;
      let best: { x: number; y: number; score: number } | null = null;
      let valid = 0;
      for (let tries = 0; tries < 60 && valid < CANDIDATES; tries++) {
        const ang = rng() * Math.PI * 2;
        const rad = lim * Math.sqrt(rng());
        const x = Math.cos(ang) * rad;
        const y = Math.sin(ang) * rad;
        const gap = rr * 0.5 + 0.15;
        if (p.side === 'left' && x > -gap) continue;
        if (p.side === 'right' && x < gap) continue;
        valid++;
        let score = 10;
        for (let i = 0; i < placed.length; i++) {
          const d = Math.hypot(placed[i].x - x, placed[i].y - y) / (radii[i] + rr);
          if (d < score) score = d;
        }
        if (!best || score > best.score) best = { x, y, score };
      }
      if (!best) continue;
      placed.push({ id: p.def.id, x: best.x, y: best.y, rot: rng() * Math.PI * 2, scale, variant: Math.floor(rng() * SPRITE_VARIANTS) });
      radii.push(rr);
    }
  }
  const layerOf = new Map(TOPPINGS.map((t) => [t.id, t.layer]));
  return placed
    .map((p, i) => ({ p, i }))
    .sort((a, b) => layerOf.get(a.p.id)! - layerOf.get(b.p.id)! || a.i - b.i)
    .map((e) => e.p);
}
