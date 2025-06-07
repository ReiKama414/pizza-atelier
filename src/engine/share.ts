import {
  TOPPING_IDS, SIZES, CRUSTS, SAUCES, CHEESES, SIDES, SLICE_COUNTS,
  type Recipe, type ToppingMap,
} from './types';
import { normalizeRecipe } from './recipe';

const AMT = ['light', 'normal', 'extra'] as const;

interface Packed {
  v: 1;
  z: number; c: number; s: number; h: number; n: number; e: number; b: number;
  t: [number, number, number][];
}

function toB64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function encodeRecipe(r: Recipe): string {
  const t: Packed['t'] = [];
  TOPPING_IDS.forEach((id, i) => {
    const s = r.toppings[id];
    if (s) t.push([i, AMT.indexOf(s.amount as (typeof AMT)[number]), SIDES.indexOf(s.side)]);
  });
  const p: Packed = {
    v: 1, z: SIZES.indexOf(r.size), c: CRUSTS.indexOf(r.crust), s: SAUCES.indexOf(r.sauce),
    h: CHEESES.indexOf(r.cheese), n: SLICE_COUNTS.indexOf(r.slices), e: r.seed, b: Math.round(r.bake * 1000), t,
  };
  return toB64(JSON.stringify(p));
}

export function decodeRecipe(code: string): Recipe | null {
  try {
    const p = JSON.parse(fromB64(code.trim())) as Packed;
    if (!p || p.v !== 1 || !Array.isArray(p.t)) return null;
    const toppings: ToppingMap = {};
    for (const [i, a, s] of p.t) {
      const id = TOPPING_IDS[i];
      if (!id || !AMT[a] || !SIDES[s]) return null;
      toppings[id] = { amount: AMT[a], side: SIDES[s] };
    }
    return normalizeRecipe({
      size: SIZES[p.z], crust: CRUSTS[p.c], sauce: SAUCES[p.s], cheese: CHEESES[p.h],
      slices: SLICE_COUNTS[p.n], seed: p.e, bake: p.b / 1000, toppings,
    });
  } catch {
    return null;
  }
}

export function shareUrl(r: Recipe, base = location.href.split('#')[0]): string {
  return `${base}#r=${encodeRecipe(r)}`;
}

export function recipeFromHash(hash: string): Recipe | null {
  const m = /[#&]r=([A-Za-z0-9_-]+)/.exec(hash);
  return m ? decodeRecipe(m[1]) : null;
}
