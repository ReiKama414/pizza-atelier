import type { ToppingId, SizeId, CrustId } from '../engine/types';

export type ToppingCategory = 'meat' | 'veg' | 'herb' | 'fruit' | 'cheese';

export interface ToppingDef {
  id: ToppingId;
  category: ToppingCategory;
  /** sprite radius in cm */
  radius: number;
  /** area fraction covered at "normal" */
  coverage: number;
  /** draw order layer (lower first) */
  layer: number;
}

export const TOPPINGS: ToppingDef[] = [
  { id: 'pepperoni', category: 'meat', radius: 2.1, coverage: 0.3, layer: 3 },
  { id: 'bacon', category: 'meat', radius: 1.7, coverage: 0.16, layer: 3 },
  { id: 'ham', category: 'meat', radius: 1.7, coverage: 0.2, layer: 3 },
  { id: 'chicken', category: 'meat', radius: 1.0, coverage: 0.2, layer: 3 },
  { id: 'beef', category: 'meat', radius: 0.8, coverage: 0.16, layer: 3 },
  { id: 'sausage', category: 'meat', radius: 1.2, coverage: 0.22, layer: 3 },
  { id: 'shrimp', category: 'meat', radius: 1.5, coverage: 0.14, layer: 4 },
  { id: 'mushroom', category: 'veg', radius: 1.5, coverage: 0.24, layer: 3 },
  { id: 'onion', category: 'veg', radius: 1.3, coverage: 0.12, layer: 3 },
  { id: 'redOnion', category: 'veg', radius: 1.3, coverage: 0.12, layer: 3 },
  { id: 'bellPepper', category: 'veg', radius: 1.4, coverage: 0.14, layer: 3 },
  { id: 'olive', category: 'veg', radius: 0.8, coverage: 0.1, layer: 4 },
  { id: 'corn', category: 'veg', radius: 0.42, coverage: 0.08, layer: 3 },
  { id: 'pineapple', category: 'fruit', radius: 1.0, coverage: 0.2, layer: 3 },
  { id: 'tomato', category: 'veg', radius: 1.7, coverage: 0.24, layer: 3 },
  { id: 'basil', category: 'herb', radius: 1.7, coverage: 0.08, layer: 6 },
  { id: 'spinach', category: 'herb', radius: 1.4, coverage: 0.12, layer: 5 },
  { id: 'jalapeno', category: 'veg', radius: 0.9, coverage: 0.08, layer: 4 },
  { id: 'garlic', category: 'veg', radius: 0.8, coverage: 0.06, layer: 4 },
  { id: 'broccoli', category: 'veg', radius: 1.2, coverage: 0.14, layer: 4 },
  { id: 'arugula', category: 'herb', radius: 1.9, coverage: 0.14, layer: 7 },
  { id: 'sunDriedTomato', category: 'veg', radius: 1.1, coverage: 0.1, layer: 3 },
  { id: 'feta', category: 'cheese', radius: 0.8, coverage: 0.1, layer: 4 },
  { id: 'extraMozzarella', category: 'cheese', radius: 1.6, coverage: 0.2, layer: 2 },
];

export const TOPPING_BY_ID: Record<ToppingId, ToppingDef> = Object.fromEntries(
  TOPPINGS.map((t) => [t.id, t]),
) as Record<ToppingId, ToppingDef>;

/** Pizza radius in cm */
export const SIZE_RADIUS: Record<SizeId, number> = { S: 12.5, M: 15, L: 17.5 };
export const MAX_RADIUS = 17.5;

/** Crust rim width in cm */
export const CRUST_RIM: Record<CrustId, number> = { classic: 1.7, thin: 0.9, thick: 2.5 };

export const AMOUNT_MULT = { light: 0.5, normal: 1, extra: 1.6 } as const;
