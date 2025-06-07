export const SIZES = ['S', 'M', 'L'] as const;
export const CRUSTS = ['classic', 'thin', 'thick'] as const;
export const SAUCES = ['tomato', 'bbq', 'pesto'] as const;
export const CHEESES = ['mozzarella', 'cheddar', 'parmesan', 'fourCheese'] as const;
export const AMOUNTS = ['none', 'light', 'normal', 'extra'] as const;
export const SIDES = ['whole', 'left', 'right'] as const;
export const SLICE_COUNTS = [4, 6, 8] as const;
export const TOPPING_IDS = [
  'pepperoni', 'bacon', 'ham', 'chicken', 'beef', 'sausage', 'shrimp', 'mushroom',
  'onion', 'redOnion', 'bellPepper', 'olive', 'corn', 'pineapple', 'tomato', 'basil',
  'spinach', 'jalapeno', 'garlic', 'broccoli', 'arugula', 'sunDriedTomato', 'feta', 'extraMozzarella',
] as const;

export type SizeId = (typeof SIZES)[number];
export type CrustId = (typeof CRUSTS)[number];
export type SauceId = (typeof SAUCES)[number];
export type CheeseId = (typeof CHEESES)[number];
export type AmountId = (typeof AMOUNTS)[number];
export type SideId = (typeof SIDES)[number];
export type SliceCount = (typeof SLICE_COUNTS)[number];
export type ToppingId = (typeof TOPPING_IDS)[number];
export type ActiveAmount = Exclude<AmountId, 'none'>;

export interface ToppingSel {
  amount: ActiveAmount;
  side: SideId;
}

export type ToppingMap = Partial<Record<ToppingId, ToppingSel>>;

export interface Recipe {
  size: SizeId;
  crust: CrustId;
  sauce: SauceId;
  cheese: CheeseId;
  toppings: ToppingMap;
  slices: SliceCount;
  seed: number;
  /** Bake progress 0..1 */
  bake: number;
}

export type BakeState = 'raw' | 'underbaked' | 'perfect' | 'overbaked' | 'burnt';

export interface SavedRecipe {
  id: string;
  name: string;
  recipe: Recipe;
  createdAt: number;
  updatedAt: number;
}
