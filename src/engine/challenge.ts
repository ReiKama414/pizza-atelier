import {
  CHEESES, CRUSTS, SAUCES, SIZES, TOPPING_IDS,
  type CheeseId, type CrustId, type SauceId, type SizeId, type ToppingId, type ToppingMap,
  type ActiveAmount, type SideId, type Recipe,
} from './types';
import { mulberry32 } from './prng';
import { BAKE_BANDS } from './recipe';

export type BakeTarget = 'underbaked' | 'perfect' | 'overbaked';

export interface Order {
  id: string;
  seed: number;
  customer: number;
  size: SizeId;
  crust: CrustId;
  sauce: SauceId;
  cheese: CheeseId;
  toppings: ToppingMap;
  bake: BakeTarget;
  limitSec: number;
}

export const CUSTOMER_COUNT = 6;

export const BAKE_RANGE: Record<BakeTarget, [number, number]> = {
  underbaked: [BAKE_BANDS.underbaked, BAKE_BANDS.perfect],
  perfect: [BAKE_BANDS.perfect, BAKE_BANDS.overbaked],
  overbaked: [BAKE_BANDS.overbaked, BAKE_BANDS.burnt],
};

export function generateOrder(seed: number): Order {
  const rng = mulberry32(seed);
  const pick = <T,>(l: readonly T[]) => l[Math.floor(rng() * l.length)];
  const n = 2 + Math.floor(rng() * 4);
  const pool: ToppingId[] = [...TOPPING_IDS];
  const toppings: ToppingMap = {};
  for (let i = 0; i < n; i++) {
    const id = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    const ra = rng();
    const rs = rng();
    const amount: ActiveAmount = ra < 0.6 ? 'normal' : ra < 0.8 ? 'light' : 'extra';
    const side: SideId = rs < 0.6 ? 'whole' : rs < 0.8 ? 'left' : 'right';
    toppings[id] = { amount, side };
  }
  const rb = rng();
  return {
    id: `o${seed.toString(36)}`, seed, customer: Math.floor(rng() * CUSTOMER_COUNT),
    size: pick(SIZES), crust: pick(CRUSTS), sauce: pick(SAUCES), cheese: pick(CHEESES), toppings,
    bake: rb < 0.65 ? 'perfect' : rb < 0.85 ? 'underbaked' : 'overbaked',
    limitSec: 90 + 20 * n,
  };
}

export type DetailKind =
  | 'size' | 'crust' | 'sauce' | 'cheese'
  | 'toppingMissing' | 'toppingExtra' | 'toppingAmount' | 'toppingSide'
  | 'bake' | 'burnt' | 'time';

export interface ScoreDetail {
  kind: DetailKind;
  /** topping id or option id */
  subject?: string;
  expected?: string;
  actual?: string;
  /** points lost out of 100 */
  lost: number;
}

export interface ScoreResult {
  total: number;
  recipePct: number;
  bakePct: number;
  timePct: number;
  recipePoints: number;
  bakePoints: number;
  timePoints: number;
  burnt: boolean;
  details: ScoreDetail[];
}

const LEVEL = { light: 1, normal: 2, extra: 3 } as const;
const W = { size: 10, crust: 7, sauce: 7, cheese: 6 };
const BASE_W = W.size + W.crust + W.sauce + W.cheese; // 30
const TOP_W = 70;

export function scoreOrder(order: Order, recipe: Recipe, bakeP: number, timeSec: number): ScoreResult {
  const details: ScoreDetail[] = [];
  let recipePts = 0;
  const base = (kind: 'size' | 'crust' | 'sauce' | 'cheese', exp: string, act: string) => {
    if (exp === act) recipePts += W[kind];
    else details.push({ kind, expected: exp, actual: act, lost: W[kind] * 0.6 });
  };
  base('size', order.size, recipe.size);
  base('crust', order.crust, recipe.crust);
  base('sauce', order.sauce, recipe.sauce);
  base('cheese', order.cheese, recipe.cheese);

  const wanted = TOPPING_IDS.filter((id) => order.toppings[id]);
  const perTop = TOP_W / Math.max(1, wanted.length);
  let topPts = 0;
  for (const id of wanted) {
    const want = order.toppings[id]!;
    const got = recipe.toppings[id];
    if (!got) {
      details.push({ kind: 'toppingMissing', subject: id, expected: want.amount, lost: perTop * 0.6 });
      continue;
    }
    const aDiff = Math.abs(LEVEL[want.amount] - LEVEL[got.amount]);
    const amountScore = aDiff === 0 ? 1 : aDiff === 1 ? 0.5 : 0;
    const sideScore = want.side === got.side ? 1 : want.side === 'whole' || got.side === 'whole' ? 0.4 : 0;
    const credit = amountScore * 0.55 + sideScore * 0.45;
    topPts += perTop * credit;
    if (amountScore < 1) {
      details.push({ kind: 'toppingAmount', subject: id, expected: want.amount, actual: got.amount, lost: perTop * 0.55 * (1 - amountScore) * 0.6 });
    }
    if (sideScore < 1) {
      details.push({ kind: 'toppingSide', subject: id, expected: want.side, actual: got.side, lost: perTop * 0.45 * (1 - sideScore) * 0.6 });
    }
  }
  const extras = TOPPING_IDS.filter((id) => recipe.toppings[id] && !order.toppings[id]);
  const extraPenalty = Math.min(TOP_W * 0.5, extras.length * 8);
  for (const id of extras) details.push({ kind: 'toppingExtra', subject: id, actual: recipe.toppings[id]!.amount, lost: 8 * 0.6 });
  topPts = Math.max(0, topPts - extraPenalty);
  recipePts += topPts;
  const recipePct = Math.max(0, Math.min(1, recipePts / (BASE_W + TOP_W)));

  const [lo, hi] = BAKE_RANGE[order.bake];
  const burnt = bakeP >= BAKE_BANDS.burnt;
  const d = bakeP < lo ? lo - bakeP : bakeP >= hi ? bakeP - hi : 0;
  const bakePct = burnt ? 0 : Math.max(0, 1 - d / 0.25);
  if (bakePct < 1) details.push({ kind: 'bake', expected: order.bake, actual: String(Math.round(bakeP * 100)), lost: (1 - bakePct) * 25 });

  const full = order.limitSec * 0.4;
  const timePct = timeSec <= full ? 1 : Math.max(0, 1 - (timeSec - full) / (order.limitSec - full));
  if (timePct < 1) details.push({ kind: 'time', actual: String(Math.round(timeSec)), expected: String(order.limitSec), lost: (1 - timePct) * 15 });

  const raw = 100 * (0.6 * recipePct + 0.25 * bakePct + 0.15 * timePct);
  if (burnt) details.push({ kind: 'burnt', lost: raw * 0.3 });
  const total = Math.round(raw * (burnt ? 0.7 : 1));
  return {
    total, recipePct, bakePct, timePct, burnt, details: details.filter((x) => x.lost > 0.05 || x.kind === 'burnt'),
    recipePoints: Math.round(recipePct * 60), bakePoints: Math.round(bakePct * 25), timePoints: Math.round(timePct * 15),
  };
}
