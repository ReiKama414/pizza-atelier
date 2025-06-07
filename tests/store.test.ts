import { beforeEach, describe, expect, it } from 'vitest';
import * as db from '../src/store/db';
import { BAKE_DURATION_S, makeRecipe } from '../src/engine/recipe';
import { useStore, cartTotal } from '../src/store/useStore';
import { priceRecipe } from '../src/engine/pricing';
import en from '../src/i18n/en';
import zh from '../src/i18n/zh';
import ja from '../src/i18n/ja';

beforeEach(() => {
  useStore.getState().newPizza();
  useStore.getState().clearCart();
});

describe('recipe editing', () => {
  it('adds, changes and removes toppings with sides', () => {
    const s = useStore.getState();
    s.setTopping('pepperoni', 'normal');
    expect(useStore.getState().recipe.toppings.pepperoni).toEqual({ amount: 'normal', side: 'whole' });
    s.setTopping('pepperoni', 'extra', 'left');
    expect(useStore.getState().recipe.toppings.pepperoni).toEqual({ amount: 'extra', side: 'left' });
    s.setToppingSide('pepperoni', 'right');
    expect(useStore.getState().recipe.toppings.pepperoni?.side).toBe('right');
    s.setTopping('pepperoni', 'none');
    expect(useStore.getState().recipe.toppings.pepperoni).toBeUndefined();
  });
});

describe('baking', () => {
  it('progress follows time, pauses, resumes and finishes at 1', () => {
    const s = useStore.getState();
    s.startBake();
    expect(useStore.getState().bake.status).toBe('running');
    s.advanceBake(BAKE_DURATION_S / 2);
    expect(useStore.getState().bake.progress).toBeCloseTo(0.5, 5);
    s.pauseBake();
    s.advanceBake(5);
    expect(useStore.getState().bake.progress).toBeCloseTo(0.5, 5);
    s.startBake();
    s.advanceBake(BAKE_DURATION_S);
    expect(useStore.getState().bake).toEqual({ progress: 1, status: 'done' });
    s.resetBake();
    expect(useStore.getState().bake.progress).toBe(0);
  });
});

describe('cart', () => {
  it('adds, merges, changes quantity, removes, clears and totals', () => {
    const s = useStore.getState();
    s.setTopping('corn', 'normal');
    s.addToCart();
    s.addToCart();
    expect(useStore.getState().cart).toHaveLength(1);
    expect(useStore.getState().cart[0].qty).toBe(2);
    const unit = priceRecipe(useStore.getState().cart[0].recipe).total;
    expect(cartTotal(useStore.getState().cart)).toBe(unit * 2);
    s.setSize('L');
    s.addToCart();
    expect(useStore.getState().cart).toHaveLength(2);
    const id = useStore.getState().cart[0].id;
    s.changeQty(id, 1);
    expect(useStore.getState().cart[0].qty).toBe(3);
    s.changeQty(id, -3);
    expect(useStore.getState().cart).toHaveLength(1);
    s.removeFromCart(useStore.getState().cart[0].id);
    expect(useStore.getState().cart).toHaveLength(0);
    s.addToCart();
    s.clearCart();
    expect(cartTotal(useStore.getState().cart)).toBe(0);
  });
});

describe('challenge flow', () => {
  it('starts, scores on submit, saves a run and a best score', async () => {
    useStore.getState().startChallenge(123);
    expect(useStore.getState().challenge.phase).toBe('active');
    await useStore.getState().submitChallenge();
    const ch = useStore.getState().challenge;
    expect(ch.phase).toBe('result');
    expect(ch.result!.total).toBeGreaterThanOrEqual(0);
    expect(ch.result!.total).toBeLessThan(60);
    const runs = await db.listRuns();
    expect(runs.length).toBeGreaterThan(0);
    expect(await db.bestScore()).toBe(Math.max(...runs.map((r) => r.score)));
    await db.clearRuns();
    expect(await db.listRuns()).toHaveLength(0);
  });
});

describe('recipe storage (IndexedDB)', () => {
  it('saves, lists, renames, duplicates, deletes', async () => {
    const r = makeRecipe({ seed: 5, toppings: { bacon: { amount: 'light', side: 'left' } } });
    const a = await db.saveRecipe('  Bacon Left ', r);
    expect(a.name).toBe('Bacon Left');
    await db.updateRecipe(a.id, { name: 'Renamed' });
    const copy = await db.duplicateRecipe(a.id, 'copy');
    expect(copy!.name).toBe('Renamed (copy)');
    let list = await db.listRecipes();
    expect(list.map((x) => x.name).sort()).toEqual(['Renamed', 'Renamed (copy)']);
    expect(list.find((x) => x.id === a.id)!.recipe).toEqual(r);
    await db.deleteRecipe(a.id);
    await db.deleteRecipe(copy!.id);
    list = await db.listRecipes();
    expect(list).toHaveLength(0);
  });

  it('exports and imports JSON, skipping invalid entries', async () => {
    const r = makeRecipe({ seed: 9, size: 'S' });
    const text = db.buildExport([{ name: 'One', recipe: r }]);
    expect(await db.importRecipes(text)).toEqual({ added: 1, skipped: 0 });
    const mixed = JSON.stringify({ app: 'pizza-atelier', version: 1, recipes: [{ name: 'ok', recipe: r }, { name: 'bad', recipe: { size: 'Z' } }, 42] });
    expect(await db.importRecipes(mixed)).toEqual({ added: 1, skipped: 2 });
    const list = await db.listRecipes();
    expect(list.map((x) => x.name).sort()).toEqual(['One', 'ok']);
    for (const x of list) await db.deleteRecipe(x.id);
  });

  it('rejects invalid files and newer versions', async () => {
    await expect(db.importRecipes('{nope')).rejects.toBeInstanceOf(db.ImportError);
    await expect(db.importRecipes('{"app":"other","version":1,"recipes":[]}')).rejects.toBeInstanceOf(db.ImportError);
    await expect(db.importRecipes('{"app":"pizza-atelier","version":99,"recipes":[]}')).rejects.toBeInstanceOf(db.ImportError);
    await expect(db.importRecipes('{"app":"pizza-atelier","version":1,"recipes":[]}')).rejects.toBeInstanceOf(db.ImportError);
  });
});

describe('i18n', () => {
  it('has identical keys in all languages and no empty strings or simplified-only characters', () => {
    const keys = Object.keys(en).sort();
    expect(Object.keys(zh).sort()).toEqual(keys);
    expect(Object.keys(ja).sort()).toEqual(keys);
    for (const d of [en, zh, ja]) for (const k of keys) expect((d as Record<string, string>)[k].length).toBeGreaterThan(0);
    const simplified = /[订单这个为开关设选项载编复删导还没内汉饼]/;
    for (const v of Object.values(zh)) expect(simplified.test(v)).toBe(false);
  });
  it('placeholders match across languages', () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const k of Object.keys(en) as (keyof typeof en)[]) {
      expect(ph(zh[k])).toBe(ph(en[k]));
      expect(ph(ja[k])).toBe(ph(en[k]));
    }
  });
});
