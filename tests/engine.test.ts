import { describe, expect, it } from 'vitest';
import { SIZE_RADIUS, TOPPINGS, TOPPING_BY_ID } from '../src/data/catalog';
import { generateOrder, scoreOrder, type Order } from '../src/engine/challenge';
import { innerRadius, layoutToppings } from '../src/engine/layout';
import { priceRecipe } from '../src/engine/pricing';
import { mulberry32 } from '../src/engine/prng';
import { BAKE_BANDS, bakeStateOf, layerKey, makeRecipe, normalizeRecipe } from '../src/engine/recipe';
import { decodeRecipe, encodeRecipe, recipeFromHash, shareUrl } from '../src/engine/share';
import { hitSlice, makeSlices, restOffset, sliceMid, sliceRange } from '../src/engine/slices';
import { TOPPING_IDS, type Recipe, type ToppingMap } from '../src/engine/types';

const allToppings = (side: 'whole' | 'left' | 'right' = 'whole', amount: 'light' | 'normal' | 'extra' = 'normal'): ToppingMap =>
  Object.fromEntries(TOPPING_IDS.map((id) => [id, { amount, side }]));

describe('catalog', () => {
  it('has at least 24 unique toppings', () => {
    expect(TOPPINGS.length).toBeGreaterThanOrEqual(24);
    expect(new Set(TOPPINGS.map((t) => t.id)).size).toBe(TOPPINGS.length);
  });
});

describe('seeded PRNG and layout', () => {
  it('same seed gives same sequence', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('layout is reproducible for the same recipe', () => {
    const r = makeRecipe({ seed: 1234, toppings: allToppings() });
    expect(layoutToppings(r)).toEqual(layoutToppings({ ...r }));
  });

  it('different seeds give different layouts', () => {
    const t: ToppingMap = { pepperoni: { amount: 'normal', side: 'whole' } };
    expect(layoutToppings(makeRecipe({ seed: 1, toppings: t }))).not.toEqual(layoutToppings(makeRecipe({ seed: 2, toppings: t })));
  });

  it.each(['S', 'M', 'L'] as const)('keeps every topping inside the crust on size %s', (size) => {
    for (const crust of ['classic', 'thin', 'thick'] as const) {
      const r = makeRecipe({ seed: 99, size, crust, toppings: allToppings('whole', 'extra') });
      const lim = innerRadius(r);
      for (const p of layoutToppings(r)) {
        const rr = TOPPING_BY_ID[p.id].radius * p.scale;
        expect(Math.hypot(p.x, p.y) + rr * 0.8).toBeLessThanOrEqual(lim + 1e-6);
      }
    }
  });

  it('respects left and right halves', () => {
    const left = layoutToppings(makeRecipe({ seed: 5, toppings: allToppings('left') }));
    const right = layoutToppings(makeRecipe({ seed: 5, toppings: allToppings('right') }));
    expect(left.length).toBeGreaterThan(0);
    expect(left.every((p) => p.x < 0)).toBe(true);
    expect(right.every((p) => p.x > 0)).toBe(true);
  });

  it('scatters across the pizza instead of clustering in the centre or in a grid', () => {
    const r = makeRecipe({ seed: 7, size: 'L', toppings: { pepperoni: { amount: 'normal', side: 'whole' } } });
    const pts = layoutToppings(r);
    const R = innerRadius(r);
    const meanR = pts.reduce((a, p) => a + Math.hypot(p.x, p.y) / R, 0) / pts.length;
    expect(meanR).toBeGreaterThan(0.5);
    expect(meanR).toBeLessThan(0.85);
    expect(new Set(pts.map((p) => Math.round(p.x))).size).toBeGreaterThan(6);
  });

  it('avoids heavy overlap for a normal single topping', () => {
    const r = makeRecipe({ seed: 11, size: 'L', toppings: { pepperoni: { amount: 'normal', side: 'whole' } } });
    const pts = layoutToppings(r);
    let bad = 0;
    let pairs = 0;
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++) {
        pairs++;
        const rr = (pts[i].scale + pts[j].scale) * TOPPING_BY_ID.pepperoni.radius;
        if (Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) < rr * 0.5) bad++;
      }
    expect(bad / pairs).toBeLessThan(0.02);
  });

  it('size changes density: larger pizza has more toppings', () => {
    const t: ToppingMap = { mushroom: { amount: 'normal', side: 'whole' } };
    const n = (size: 'S' | 'M' | 'L') => layoutToppings(makeRecipe({ seed: 3, size, toppings: t })).length;
    expect(n('S')).toBeLessThan(n('M'));
    expect(n('M')).toBeLessThan(n('L'));
    expect(SIZE_RADIUS.S).toBeLessThan(SIZE_RADIUS.L);
  });

  it('amount changes count: light < normal < extra', () => {
    const n = (amount: 'light' | 'normal' | 'extra') =>
      layoutToppings(makeRecipe({ seed: 3, toppings: { olive: { amount, side: 'whole' } } })).length;
    expect(n('light')).toBeLessThan(n('normal'));
    expect(n('normal')).toBeLessThan(n('extra'));
  });

  it('half has fewer than whole', () => {
    const n = (side: 'whole' | 'left') => layoutToppings(makeRecipe({ seed: 3, toppings: { corn: { amount: 'normal', side } } })).length;
    expect(n('left')).toBeLessThan(n('whole'));
  });

  it('caps sprite count so heavy pizzas stay playable', () => {
    const r = makeRecipe({ seed: 3, size: 'L', crust: 'thin', toppings: allToppings('whole', 'extra') });
    expect(layoutToppings(r).length).toBeLessThanOrEqual(900);
  });
});

describe('bake state', () => {
  it('maps progress to the five states', () => {
    expect(bakeStateOf(0)).toBe('raw');
    expect(bakeStateOf(BAKE_BANDS.underbaked)).toBe('underbaked');
    expect(bakeStateOf(0.6)).toBe('perfect');
    expect(bakeStateOf(0.75)).toBe('overbaked');
    expect(bakeStateOf(0.95)).toBe('burnt');
  });
});

describe('pricing', () => {
  const base = makeRecipe({ seed: 1 });
  it('rises with size', () => {
    const p = (size: 'S' | 'M' | 'L') => priceRecipe({ ...base, size }).total;
    expect(p('S')).toBeLessThan(p('M'));
    expect(p('M')).toBeLessThan(p('L'));
  });
  it('sums its own lines and counts options and amounts', () => {
    const r: Recipe = { ...base, size: 'M', crust: 'thick', sauce: 'pesto', cheese: 'fourCheese', toppings: { pepperoni: { amount: 'extra', side: 'whole' } } };
    const b = priceRecipe(r);
    expect(b.total).toBe(b.lines.reduce((a, l) => a + l.price, 0));
    expect(b.total).toBeGreaterThan(priceRecipe(base).total);
    const light = priceRecipe({ ...base, toppings: { pepperoni: { amount: 'light', side: 'whole' } } }).total;
    const extra = priceRecipe({ ...base, toppings: { pepperoni: { amount: 'extra', side: 'whole' } } }).total;
    expect(light).toBeLessThan(extra);
    const half = priceRecipe({ ...base, toppings: { pepperoni: { amount: 'normal', side: 'left' } } }).total;
    const whole = priceRecipe({ ...base, toppings: { pepperoni: { amount: 'normal', side: 'whole' } } }).total;
    expect(half).toBeLessThan(whole);
  });
  it('exact known price: M classic tomato mozzarella with normal whole pepperoni is 280', () => {
    expect(priceRecipe({ ...base, toppings: { pepperoni: { amount: 'normal', side: 'whole' } } }).total).toBe(280);
  });
});

describe('share URL', () => {
  it('round-trips every field', () => {
    const r: Recipe = {
      size: 'L', crust: 'thin', sauce: 'bbq', cheese: 'parmesan', slices: 6, seed: 4000000000, bake: 0.612,
      toppings: { pepperoni: { amount: 'extra', side: 'left' }, basil: { amount: 'light', side: 'right' }, extraMozzarella: { amount: 'normal', side: 'whole' } },
    };
    const back = decodeRecipe(encodeRecipe(r));
    expect(back).toEqual(r);
    expect(layerKey(back!)).toBe(layerKey(r));
    expect(layoutToppings(back!)).toEqual(layoutToppings(r));
  });
  it('builds a URL that can be read back from a hash', () => {
    const r = makeRecipe({ seed: 77, toppings: { corn: { amount: 'normal', side: 'whole' } } });
    const url = shareUrl(r, 'https://example.com/');
    const hash = url.slice(url.indexOf('#'));
    expect(recipeFromHash(hash)).toEqual(r);
  });
  it('rejects garbage', () => {
    expect(decodeRecipe('not-valid!!')).toBeNull();
    expect(decodeRecipe(btoa('{"v":9}'))).toBeNull();
    expect(recipeFromHash('#r=')).toBeNull();
  });
});

describe('normalizeRecipe', () => {
  it('rejects invalid data and strips unknown toppings', () => {
    expect(normalizeRecipe(null)).toBeNull();
    expect(normalizeRecipe({ size: 'XL' })).toBeNull();
    const r = normalizeRecipe({ size: 'M', crust: 'classic', sauce: 'tomato', cheese: 'mozzarella', toppings: { pepperoni: { amount: 'normal', side: 'whole' }, nope: { amount: 'extra' }, bacon: { amount: 'none' } }, bake: 5 });
    expect(Object.keys(r!.toppings)).toEqual(['pepperoni']);
    expect(r!.bake).toBe(1);
  });
});

describe('slices geometry', () => {
  it.each([4, 6, 8])('%i slices tile the full circle', (n) => {
    let total = 0;
    for (let i = 0; i < n; i++) {
      const [a0, a1] = sliceRange(n, i);
      total += a1 - a0;
      if (i > 0) expect(a0).toBeCloseTo(sliceRange(n, i - 1)[1], 9);
    }
    expect(total).toBeCloseTo(Math.PI * 2, 9);
  });

  it('hits the right slice at rest and after moving one', () => {
    const n = 8;
    const R = 100;
    const slices = makeSlices(n, 4);
    slices.forEach((s) => {
      s.ox = s.tx;
      s.oy = s.ty;
    });
    const order = slices.map((s) => s.index);
    for (let i = 0; i < n; i++) {
      const m = sliceMid(n, i);
      expect(hitSlice(slices, n, Math.cos(m) * 60 + slices[i].ox, Math.sin(m) * 60 + slices[i].oy, R, order)).toBe(i);
    }
    const s = slices[2];
    const m = sliceMid(n, 2);
    s.ox += 300;
    s.oy += 20;
    expect(hitSlice(slices, n, Math.cos(m) * 60 + 4, Math.sin(m) * 60, R, order)).not.toBe(2);
    expect(hitSlice(slices, n, Math.cos(m) * 60 + s.ox, Math.sin(m) * 60 + s.oy, R, order)).toBe(2);
    expect(hitSlice(slices, n, 5000, 5000, R, order)).toBe(-1);
  });

  it('rest offsets point outwards', () => {
    const o = restOffset(6, 0, 10);
    expect(Math.hypot(o.x, o.y)).toBeCloseTo(10, 6);
  });
});

describe('challenge scoring', () => {
  const order: Order = {
    id: 't', seed: 1, customer: 0, size: 'M', crust: 'thin', sauce: 'bbq', cheese: 'cheddar',
    toppings: { pepperoni: { amount: 'normal', side: 'whole' }, mushroom: { amount: 'extra', side: 'left' }, olive: { amount: 'light', side: 'right' } },
    bake: 'perfect', limitSec: 150,
  };
  const exact = (): Recipe => makeRecipe({ size: 'M', crust: 'thin', sauce: 'bbq', cheese: 'cheddar', toppings: JSON.parse(JSON.stringify(order.toppings)) });

  it('generates deterministic, valid orders', () => {
    expect(generateOrder(5)).toEqual(generateOrder(5));
    for (let s = 1; s < 50; s++) {
      const n = Object.keys(generateOrder(s).toppings).length;
      expect(n).toBeGreaterThanOrEqual(2);
      expect(n).toBeLessThanOrEqual(5);
    }
  });
  it('scores a perfect pizza 100', () => {
    const r = scoreOrder(order, exact(), 0.6, 10);
    expect(r.total).toBe(100);
    expect(r.details).toHaveLength(0);
  });
  it('penalises wrong size', () => {
    const r = scoreOrder(order, { ...exact(), size: 'L' }, 0.6, 10);
    expect(r.total).toBeLessThan(100);
    expect(r.details.some((d) => d.kind === 'size')).toBe(true);
  });
  it('penalises missing, extra, amount and side errors', () => {
    const rec = exact();
    delete rec.toppings.pepperoni;
    rec.toppings.bacon = { amount: 'normal', side: 'whole' };
    rec.toppings.mushroom = { amount: 'light', side: 'right' };
    const r = scoreOrder(order, rec, 0.6, 10);
    const kinds = r.details.map((d) => d.kind);
    expect(kinds).toEqual(expect.arrayContaining(['toppingMissing', 'toppingExtra', 'toppingAmount', 'toppingSide']));
    expect(r.recipePoints).toBeLessThan(40);
  });
  it('left vs right is worse than whole vs half', () => {
    const a = exact();
    a.toppings.mushroom = { amount: 'extra', side: 'right' };
    const b = exact();
    b.toppings.mushroom = { amount: 'extra', side: 'whole' };
    expect(scoreOrder(order, a, 0.6, 10).total).toBeLessThan(scoreOrder(order, b, 0.6, 10).total);
  });
  it('scores bake accuracy by distance from the target band', () => {
    const at = (p: number) => scoreOrder(order, exact(), p, 10).bakePoints;
    expect(at(0.6)).toBe(25);
    expect(at(0.45)).toBeLessThan(25);
    expect(at(0.1)).toBeLessThan(at(0.45));
    expect(at(0.75)).toBeLessThan(25);
  });
  it('burnt pizza loses bake points and 30% of the total', () => {
    const ok = scoreOrder(order, exact(), 0.6, 10);
    const burnt = scoreOrder(order, exact(), 0.95, 10);
    expect(burnt.burnt).toBe(true);
    expect(burnt.bakePoints).toBe(0);
    expect(burnt.total).toBeLessThan(ok.total * 0.7 + 1);
    expect(burnt.details.some((d) => d.kind === 'burnt')).toBe(true);
  });
  it('slower is worse, bounded at zero', () => {
    const t = (s: number) => scoreOrder(order, exact(), 0.6, s).timePoints;
    expect(t(5)).toBe(15);
    expect(t(100)).toBeLessThan(15);
    expect(t(10000)).toBe(0);
  });
  it('weights are 60/25/15', () => {
    const r = scoreOrder(order, exact(), 0.6, 0);
    expect(r.recipePoints + r.bakePoints + r.timePoints).toBe(100);
    expect(r.recipePoints).toBe(60);
    expect(r.bakePoints).toBe(25);
    expect(r.timePoints).toBe(15);
  });
});
