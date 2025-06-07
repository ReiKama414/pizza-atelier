import type { ActiveAmount, CheeseId, CrustId, SauceId, SizeId, ToppingId } from '../engine/types';

/** Central price table, TWD. */
export const PRICES = {
  currency: 'TWD',
  base: { S: 160, M: 230, L: 300 } as Record<SizeId, number>,
  /** multiplier applied to crust/sauce/cheese/topping prices */
  sizeFactor: { S: 0.8, M: 1, L: 1.3 } as Record<SizeId, number>,
  crust: { classic: 0, thin: 0, thick: 30 } as Record<CrustId, number>,
  sauce: { tomato: 0, bbq: 15, pesto: 25 } as Record<SauceId, number>,
  cheese: { mozzarella: 0, cheddar: 15, parmesan: 20, fourCheese: 40 } as Record<CheeseId, number>,
  topping: {
    pepperoni: 50, bacon: 55, ham: 45, chicken: 50, beef: 60, sausage: 50, shrimp: 75, mushroom: 30,
    onion: 20, redOnion: 25, bellPepper: 25, olive: 25, corn: 20, pineapple: 30, tomato: 25, basil: 25,
    spinach: 25, jalapeno: 25, garlic: 20, broccoli: 30, arugula: 35, sunDriedTomato: 40, feta: 45,
    extraMozzarella: 40,
  } as Record<ToppingId, number>,
  amountFactor: { light: 0.6, normal: 1, extra: 1.7 } as Record<ActiveAmount, number>,
  halfFactor: 0.55,
};
