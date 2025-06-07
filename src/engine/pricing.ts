import { PRICES } from '../data/prices';
import { TOPPING_IDS, type Recipe } from './types';

export interface PriceLine {
  kind: 'base' | 'crust' | 'sauce' | 'cheese' | 'topping';
  id: string;
  amount?: string;
  side?: string;
  price: number;
}

export interface PriceBreakdown {
  lines: PriceLine[];
  total: number;
}

export function priceRecipe(r: Recipe): PriceBreakdown {
  const f = PRICES.sizeFactor[r.size];
  const lines: PriceLine[] = [{ kind: 'base', id: r.size, price: PRICES.base[r.size] }];
  const add = (kind: PriceLine['kind'], id: string, raw: number) => {
    if (raw > 0) lines.push({ kind, id, price: Math.round(raw * f) });
  };
  add('crust', r.crust, PRICES.crust[r.crust]);
  add('sauce', r.sauce, PRICES.sauce[r.sauce]);
  add('cheese', r.cheese, PRICES.cheese[r.cheese]);
  for (const id of TOPPING_IDS) {
    const s = r.toppings[id];
    if (!s) continue;
    const half = s.side === 'whole' ? 1 : PRICES.halfFactor;
    lines.push({
      kind: 'topping', id, amount: s.amount, side: s.side,
      price: Math.round(PRICES.topping[id] * PRICES.amountFactor[s.amount] * half * f),
    });
  }
  return { lines, total: lines.reduce((a, l) => a + l.price, 0) };
}
