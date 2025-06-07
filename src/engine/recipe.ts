import {
  AMOUNTS, CHEESES, CRUSTS, SAUCES, SIDES, SIZES, SLICE_COUNTS, TOPPING_IDS,
  type BakeState, type Recipe, type ToppingMap, type ToppingSel,
} from './types';
import { randomSeed } from './prng';

export const BAKE_BANDS = { raw: 0, underbaked: 0.2, perfect: 0.5, overbaked: 0.7, burnt: 0.88 } as const;
/** Seconds to go from raw to fully burnt at 1x */
export const BAKE_DURATION_S = 24;

export function bakeStateOf(p: number): BakeState {
  if (p >= BAKE_BANDS.burnt) return 'burnt';
  if (p >= BAKE_BANDS.overbaked) return 'overbaked';
  if (p >= BAKE_BANDS.perfect) return 'perfect';
  if (p >= BAKE_BANDS.underbaked) return 'underbaked';
  return 'raw';
}

export function makeRecipe(partial: Partial<Recipe> = {}): Recipe {
  return {
    size: 'M', crust: 'classic', sauce: 'tomato', cheese: 'mozzarella',
    toppings: {}, slices: 8, seed: randomSeed(), bake: 0, ...partial,
  };
}

function oneOf<T extends string | number>(list: readonly T[], v: unknown, fallback: T): T {
  return (list as readonly unknown[]).includes(v) ? (v as T) : fallback;
}

/** Validates unknown data into a Recipe, or null if clearly not a recipe. */
export function normalizeRecipe(raw: unknown): Recipe | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!SIZES.includes(r.size as never) || !CRUSTS.includes(r.crust as never)) return null;
  if (!SAUCES.includes(r.sauce as never) || !CHEESES.includes(r.cheese as never)) return null;
  const toppings: ToppingMap = {};
  const tm = r.toppings;
  if (tm && typeof tm === 'object') {
    for (const id of TOPPING_IDS) {
      const s = (tm as Record<string, unknown>)[id] as { amount?: unknown; side?: unknown } | undefined;
      if (!s || typeof s !== 'object') continue;
      if (!AMOUNTS.includes(s.amount as never) || s.amount === 'none') continue;
      toppings[id] = { amount: s.amount as ToppingSel['amount'], side: oneOf(SIDES, s.side, 'whole') };
    }
  } else if (tm !== undefined) return null;
  const seed = typeof r.seed === 'number' && Number.isFinite(r.seed) ? r.seed >>> 0 : randomSeed();
  const bake = typeof r.bake === 'number' && Number.isFinite(r.bake) ? Math.min(1, Math.max(0, r.bake)) : 0;
  return {
    size: r.size as Recipe['size'], crust: r.crust as Recipe['crust'], sauce: r.sauce as Recipe['sauce'],
    cheese: r.cheese as Recipe['cheese'], toppings, slices: oneOf(SLICE_COUNTS, r.slices, 8), seed, bake,
  };
}

/** Cache key of everything that changes the static layers (bake excluded). */
export function layerKey(r: Recipe): string {
  const t = TOPPING_IDS.filter((id) => r.toppings[id])
    .map((id) => `${id}:${r.toppings[id]!.amount}:${r.toppings[id]!.side}`).join(',');
  return `${r.size}|${r.crust}|${r.sauce}|${r.cheese}|${r.seed}|${t}`;
}

export function toppingCount(r: Recipe): number {
  return TOPPING_IDS.filter((id) => r.toppings[id]).length;
}
