import { expect, test, type Page } from '@playwright/test';
import { info, open, pixelHash, segment, settle } from './helpers';

test.describe('pizza builder', () => {
  test('renders a non-empty pizza and does not redraw while idle', async ({ page }) => {
    await open(page);
    await settle(page);
    const a = await info(page);
    expect(a.width).toBeGreaterThan(200);
    const centre = await page.getByTestId('pizza-canvas').evaluate((c: HTMLCanvasElement) => {
      const d = c.getContext('2d')!.getImageData(c.width / 2, c.height / 2, 1, 1).data;
      return d[3];
    });
    expect(centre).toBe(255);
    await page.waitForTimeout(1200);
    const b = await info(page);
    expect(b.draws).toBe(a.draws);
    expect(b.buffers).toBe(a.buffers);
  });

  test('adds, adjusts and removes toppings, each change repainting the canvas', async ({ page }) => {
    await open(page);
    await settle(page);
    const h0 = await pixelHash(page);
    await page.getByTestId('topping-pepperoni').click();
    await expect(page.getByTestId('topping-pepperoni')).toHaveAttribute('data-amount', 'normal');
    await expect.poll(() => pixelHash(page)).not.toBe(h0);
    const n1 = (await info(page)).sprites;
    expect(n1).toBeGreaterThan(5);

    await page.getByTestId('amount-extra').click();
    await expect(page.getByTestId('topping-pepperoni')).toHaveAttribute('data-amount', 'extra');
    await expect.poll(async () => (await info(page)).sprites).toBeGreaterThan(n1);
    await page.getByTestId('amount-light').click();
    await expect.poll(async () => (await info(page)).sprites).toBeLessThan(n1);

    await page.getByTestId('topping-mushroom').click();
    await page.getByTestId('topping-olive').click();
    await expect(page.getByTestId('topping-count')).toContainText('3');

    await page.getByTestId('side-left').click();
    await expect(page.getByTestId('topping-olive')).toHaveAttribute('data-side', 'left');
    await page.getByTestId('amount-none').click();
    await expect(page.getByTestId('topping-olive')).toHaveAttribute('data-amount', 'none');
    await expect(page.getByTestId('topping-count')).toContainText('2');

    await page.getByTestId('clear-toppings').click();
    await expect(page.getByTestId('topping-count')).toContainText('0');
    await expect.poll(async () => (await info(page)).sprites).toBe(0);
  });

  test('half toppings only paint one half of the canvas', async ({ page }) => {
    await open(page);
    await page.getByTestId('topping-olive').click();
    await page.getByTestId('side-left').click();
    await page.getByTestId('amount-extra').click();
    await settle(page);
    // count near-black olive pixels on each side of the pizza centre line
    const dark = await page.getByTestId('pizza-canvas').evaluate((c: HTMLCanvasElement) => {
      const x = c.getContext('2d')!;
      const d = x.getImageData(0, 0, c.width, c.height).data;
      let l = 0;
      let r = 0;
      for (let y = 0; y < c.height; y++)
        for (let px = 0; px < c.width; px++) {
          const i = (y * c.width + px) * 4;
          if (d[i] < 40 && d[i + 1] < 40 && d[i + 2] < 45 && d[i + 3] === 255) {
            const dist = Math.hypot(px - c.width / 2, y - c.height / 2);
            if (dist < c.width * 0.33) {
              if (px < c.width / 2) l++;
              else r++;
            }
          }
        }
      return { l, r };
    });
    expect(dark.l).toBeGreaterThan(100);
    expect(dark.l).toBeGreaterThan(dark.r * 3);
  });

  test('size changes the rendered diameter, topping density and price', async ({ page }) => {
    await open(page);
    await page.getByTestId('topping-mushroom').click();
    const price = async () => Number((await page.getByTestId('price-total').innerText()).replace(/[^\d]/g, ''));
    const radius = () =>
      page.getByTestId('pizza-canvas').evaluate((c: HTMLCanvasElement) => {
        // walk along the horizontal centre line and find the outermost pizza-coloured pixel
        const x = c.getContext('2d')!;
        const row = x.getImageData(0, Math.round(c.height / 2), c.width, 1).data;
        const bright = (i: number) => row[i] > 150 && row[i + 1] > 120 && row[i + 2] > 70 && row[i] > row[i + 2] + 40;
        let edge = 0;
        for (let px = Math.round(c.width / 2); px < c.width; px++) if (bright(px * 4)) edge = px - c.width / 2;
        return edge / c.width;
      });
    const out: Record<string, { price: number; sprites: number; r: number }> = {};
    for (const [label, key] of [['Small', 'S'], ['Medium', 'M'], ['Large', 'L']] as const) {
      await segment(page, 'Size', new RegExp(label)).click();
      await settle(page);
      out[key] = { price: await price(), sprites: (await info(page)).sprites, r: await radius() };
    }
    expect(out.S.price).toBeLessThan(out.M.price);
    expect(out.M.price).toBeLessThan(out.L.price);
    expect(out.S.sprites).toBeLessThan(out.M.sprites);
    expect(out.M.sprites).toBeLessThan(out.L.sprites);
    expect(out.S.r).toBeLessThan(out.M.r);
    expect(out.M.r).toBeLessThan(out.L.r);
  });

  test('crust, sauce and cheese choices repaint the pizza', async ({ page }) => {
    await open(page);
    await settle(page);
    let h = await pixelHash(page);
    for (const [group, name] of [['Crust', 'Thick Crust'], ['Crust', 'Thin Crust'], ['Sauce', 'Pesto'], ['Sauce', 'BBQ'], ['Cheese', 'Cheddar'], ['Cheese', 'Four Cheese']] as const) {
      await segment(page, group, name).click();
      await expect(segment(page, group, name)).toHaveAttribute('aria-checked', 'true');
      await expect.poll(() => pixelHash(page)).not.toBe(h);
      h = await pixelHash(page);
    }
  });

  test('the same recipe repaints identically (seeded layout)', async ({ page }) => {
    await open(page);
    await page.getByTestId('topping-pepperoni').click();
    await page.getByTestId('topping-basil').click();
    await settle(page);
    const a = await pixelHash(page);
    await segment(page, 'Size', /Large/).click();
    await settle(page);
    await segment(page, 'Size', /Medium/).click();
    await settle(page);
    expect(await pixelHash(page)).toBe(a);
  });
});

const rimLuma = (page: Page) =>
  page.getByTestId('pizza-canvas').evaluate((c: HTMLCanvasElement) => {
    const R = (15 * c.width) / (2 * 17.5 * 1.18);
    const d = c.getContext('2d')!.getImageData(Math.round(c.width / 2 - R * 0.94), Math.round(c.height / 2), 3, 3).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
    return sum / (d.length / 4);
  });

test.describe('oven', () => {
  test('bake progress is real, pauses, resumes, finishes and drives the picture', async ({ page }) => {
    await open(page);
    await page.getByTestId('topping-pepperoni').click();
    await page.getByTestId('tab-oven').click();
    await settle(page);
    const raw = await pixelHash(page);
    await expect(page.getByTestId('bake-state')).toContainText('Raw');

    await page.getByTestId('bake-start').click();
    await expect.poll(async () => (await info(page)).bake, { timeout: 8000 }).toBeGreaterThan(0.1);
    await expect.poll(() => pixelHash(page)).not.toBe(raw);

    await page.getByTestId('bake-pause').click();
    await settle(page);
    const p1 = (await info(page)).bake;
    await page.waitForTimeout(700);
    const p2 = (await info(page)).bake;
    expect(p2).toBe(p1);
    const bar = Number(await page.getByTestId('bake-progress').getAttribute('data-progress'));
    expect(Math.abs(bar - p2)).toBeLessThan(0.01);

    await page.getByTestId('bake-start').click();
    await expect.poll(async () => (await info(page)).bake, { timeout: 8000 }).toBeGreaterThan(p2 + 0.05);
    await expect(page.getByTestId('bake-state')).toHaveAttribute('data-state', /underbaked|perfect|overbaked/);

    await page.getByTestId('bake-finish').click();
    await expect(page.getByTestId('bake-done')).toBeVisible();
    const done = (await info(page)).bake;
    await page.waitForTimeout(500);
    expect((await info(page)).bake).toBe(done);

    await page.getByTestId('bake-reset').click();
    await expect.poll(async () => (await info(page)).bake).toBe(0);
    await expect(page.getByTestId('bake-state')).toContainText('Raw');
  });

  test('reaches every bake state through burnt and the state matches the picture', async ({ page }) => {
    await open(page);
    await page.getByTestId('topping-pepperoni').click();
    await page.getByTestId('tab-oven').click();
    await settle(page);
    const rawLuma = await rimLuma(page);
    await page.getByTestId('bake-start').click();
    const seen: string[] = [];
    await expect
      .poll(
        async () => {
          const s = await page.getByTestId('bake-state').getAttribute('data-state');
          if (s && seen[seen.length - 1] !== s) seen.push(s);
          return s;
        },
        { timeout: 40000, intervals: [100] },
      )
      .toBe('burnt');
    expect(seen).toEqual(['raw', 'underbaked', 'perfect', 'overbaked', 'burnt']);
    await expect(page.getByTestId('bake-done')).toBeVisible();
    await expect(page.getByTestId('bake-start')).toBeDisabled();
    // the crust rim is far darker than the raw one
    expect(await rimLuma(page)).toBeLessThan(rawLuma * 0.5);
  });

  test('works with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await page.getByTestId('tab-oven').click();
    await page.getByTestId('bake-start').click();
    await expect.poll(async () => (await info(page)).bake, { timeout: 8000 }).toBeGreaterThan(0.1);
  });
});

test.describe('slicing', () => {
  for (const n of [4, 6, 8]) {
    test(`cuts into ${n} slices`, async ({ page }) => {
      await open(page);
      await page.getByTestId('topping-pepperoni').click();
      await page.getByTestId('tab-oven').click();
      await segment(page, 'Pieces', new RegExp(`^${n} slices`)).click();
      await page.getByTestId('slice-toggle').click();
      await expect.poll(async () => (await info(page)).slices.length).toBe(n);
      expect((await info(page)).sliced).toBe(true);
    });
  }

  test('picks up a slice with its toppings, drags it away, puts it back and resets', async ({ page }) => {
    await open(page);
    for (const id of ['pepperoni', 'mushroom', 'olive']) await page.getByTestId(`topping-${id}`).click();
    await page.getByTestId('tab-oven').click();
    await page.getByTestId('slice-toggle').click();
    await settle(page);
    const box = (await page.getByTestId('pizza-canvas').boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const R = (15 * box.width) / (2 * 17.5 * 1.18);
    const grab = { x: cx, y: cy - R * 0.6 }; // slice 0 is centred at the top

    const before = await pixelHash(page);
    await page.mouse.move(grab.x, grab.y);
    await page.mouse.down();
    await page.mouse.move(grab.x + 10, grab.y - 40, { steps: 4 });
    await page.mouse.move(grab.x + 40, grab.y - 90, { steps: 6 });
    await page.mouse.up();
    await settle(page);
    const s0 = (await info(page)).slices[0];
    expect(Math.hypot(s0.dx, s0.dy)).toBeGreaterThan(40);
    expect(s0.lifted).toBe(true);
    expect((await info(page)).slices.slice(1).every((s) => s.dx === 0 && s.dy === 0)).toBe(true);
    expect(await pixelHash(page)).not.toBe(before);

    // the moved slice carries crust, sauce, cheese and toppings: its new spot is full of pizza colours
    const colours = await page.getByTestId('pizza-canvas').evaluate((c: HTMLCanvasElement, a: { gx: number; gy: number; bw: number; ox: number; oy: number; R: number }) => {
      const k = c.width / a.bw;
      const x = c.getContext('2d')!;
      const px = (a.gx + a.ox) * k;
      const py = (a.gy + a.oy) * k;
      const size = Math.round(a.R * k * 0.5);
      const d = x.getImageData(Math.round(px - size / 2), Math.round(py - size / 2), size, size).data;
      const seen = new Set<string>();
      for (let i = 0; i < d.length; i += 16) seen.add(`${d[i] >> 5},${d[i + 1] >> 5},${d[i + 2] >> 5}`);
      return seen.size;
    }, { gx: grab.x - box.x, gy: grab.y - box.y, bw: box.width, ox: 40, oy: -90, R });
    expect(colours).toBeGreaterThan(8);

    // tap the displaced slice to put it back
    await page.mouse.click(grab.x + 40, grab.y - 90);
    await expect.poll(async () => Math.hypot(...(([s]) => [s.dx, s.dy] as [number, number])((await info(page)).slices))).toBeLessThan(2);
    expect((await info(page)).slices[0].lifted).toBe(false);

    // tap lifts, then reset-all returns everything
    await page.mouse.click(grab.x, grab.y);
    await expect.poll(async () => (await info(page)).slices[0].lifted).toBe(true);
    await page.getByTestId('slice-reset').click();
    await expect.poll(async () => (await info(page)).slices.every((s) => s.dx === 0 && s.dy === 0 && !s.lifted)).toBe(true);
  });

  test('touch pointer events also drag slices', async ({ browser }) => {
    const ctx = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 }, isMobile: true });
    const page = await ctx.newPage();
    await open(page);
    await page.getByTestId('tab-oven').click();
    await page.getByTestId('slice-toggle').click();
    await settle(page);
    const box = (await page.getByTestId('pizza-canvas').boundingBox())!;
    const R = (15 * box.width) / (2 * 17.5 * 1.18);
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2 - R * 0.6;
    const cdp = await ctx.newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', px: number, py: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y: py }] });
    await touch('touchStart', x, y);
    for (let i = 1; i <= 8; i++) await touch('touchMove', x + i * 3, y - i * 6);
    await touch('touchEnd', 0, 0);
    await settle(page);
    const s0 = (await info(page)).slices[0];
    expect(Math.hypot(s0.dx, s0.dy)).toBeGreaterThan(20);
    await ctx.close();
  });
});

test.describe('performance guards', () => {
  test('dragging does not rebuild layers or re-render the React tree', async ({ page }) => {
    await open(page);
    await page.getByTestId('topping-pepperoni').click();
    await page.getByTestId('tab-oven').click();
    await page.getByTestId('slice-toggle').click();
    await settle(page);
    const before = await info(page);
    const box = (await page.getByTestId('pizza-canvas').boundingBox())!;
    const R = (15 * box.width) / (2 * 17.5 * 1.18);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - R * 0.6);
    await page.mouse.down();
    for (let i = 0; i < 20; i++) await page.mouse.move(box.x + box.width / 2 + i * 4, box.y + box.height / 2 - R * 0.6 - i * 4);
    await page.mouse.up();
    await settle(page);
    const after = await info(page);
    expect(after.builds).toBe(before.builds);
    expect(after.buffers).toBe(before.buffers);
    expect(after.draws).toBeGreaterThan(before.draws);
  });

  test('resize redraws once without piling up work and heavy pizzas stay interactive', async ({ page }) => {
    await open(page);
    await page.getByTestId('tab-build').click();
    await segment(page, 'Size', /Large/).click();
    const ids = ['pepperoni', 'bacon', 'ham', 'chicken', 'beef', 'sausage', 'shrimp', 'mushroom', 'onion', 'redOnion', 'bellPepper', 'olive', 'corn', 'pineapple', 'tomato', 'basil', 'spinach', 'jalapeno', 'garlic', 'broccoli', 'arugula', 'sunDriedTomato', 'feta', 'extraMozzarella'];
    for (const id of ids) {
      await page.getByTestId(`topping-${id}`).scrollIntoViewIfNeeded();
      await page.getByTestId(`topping-${id}`).click();
      await page.getByTestId('amount-extra').click();
    }
    await expect(page.getByTestId('topping-count')).toContainText('24');
    await settle(page);
    expect((await info(page)).sprites).toBeLessThanOrEqual(900);
    const t0 = Date.now();
    await segment(page, 'Crust', 'Thick Crust').click();
    await expect.poll(async () => (await info(page)).buffers).toBeGreaterThan(0);
    await settle(page);
    expect(Date.now() - t0).toBeLessThan(5000);
    const a = await info(page);
    await page.setViewportSize({ width: 800, height: 700 });
    await page.setViewportSize({ width: 900, height: 720 });
    await settle(page);
    const b = await info(page);
    expect(b.builds - a.builds).toBeLessThanOrEqual(8);
    await page.waitForTimeout(800);
    expect((await info(page)).draws).toBe(b.draws);
  });
});
