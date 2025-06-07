import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { info, open, pixelHash, segment, settle, trackErrors } from './helpers';

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = trackErrors(page);
});
test.afterEach(() => {
  expect(errors).toEqual([]);
});

const toastOf = (p: Page) => p.getByTestId('toast').last();
const price = async (page: Page) => Number((await page.getByTestId('price-total').innerText()).replace(/[^\d]/g, ''));

test.describe('recipes (IndexedDB)', () => {
  test('save, reload, search, rename, duplicate, load, delete', async ({ page }) => {
    await open(page);
    await page.getByTestId('topping-bacon').click();
    await page.getByTestId('topping-feta').click();
    await segment(page, 'Size', /Large/).click();
    await page.getByTestId('tab-saved').click();
    await expect(page.getByTestId('recipes-empty')).toBeVisible();
    await page.getByTestId('recipe-name').fill('Bacon Feta Feast');
    await page.getByTestId('recipe-save').click();
    await expect(page.getByTestId('recipe-title')).toHaveText('Bacon Feta Feast');
    await page.getByTestId('tab-build').click();
    await page.getByTestId('clear-toppings').click();
    await page.getByTestId('tab-saved').click();
    await page.getByTestId('recipe-name').fill('Plain');
    await page.getByTestId('recipe-save').click();
    await expect(page.getByTestId('recipe-item')).toHaveCount(2);

    await page.reload();
    await page.getByTestId('tab-saved').click();
    await expect(page.getByTestId('recipe-item')).toHaveCount(2);

    await page.getByTestId('recipe-search').fill('feast');
    await expect(page.getByTestId('recipe-item')).toHaveCount(1);
    await page.getByTestId('recipe-search').fill('zzz');
    await expect(page.getByTestId('recipe-item')).toHaveCount(0);
    await page.getByTestId('recipe-search').fill('');

    const item = page.getByTestId('recipe-item').filter({ hasText: 'Bacon Feta Feast' });
    await item.getByTestId('recipe-edit').click();
    await page.getByTestId('recipe-edit-name').fill('Renamed Feast');
    await page.getByTestId('recipe-edit-save').click();
    await expect(page.getByTestId('recipe-title').filter({ hasText: 'Renamed Feast' })).toBeVisible();

    await page.getByTestId('recipe-item').filter({ hasText: 'Renamed Feast' }).getByTestId('recipe-duplicate').click();
    await expect(page.getByTestId('recipe-item')).toHaveCount(3);
    await expect(page.getByTestId('recipe-title').filter({ hasText: 'Renamed Feast (copy)' })).toBeVisible();

    // loading restores the recipe, price and picture
    await page.getByTestId('tab-saved').click();
    await page.getByTestId('recipe-item').filter({ hasText: 'Plain' }).getByTestId('recipe-load').click();
    await expect(page.getByTestId('tab-build')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('topping-count')).toContainText('0');
    await page.getByTestId('tab-saved').click();
    await page.getByTestId('recipe-item').filter({ has: page.getByTestId('recipe-title').getByText('Renamed Feast', { exact: true }) }).getByTestId('recipe-load').click();
    await expect(page.getByTestId('topping-bacon')).toHaveAttribute('data-amount', 'normal');
    await expect(segment(page, 'Size', /Large/)).toHaveAttribute('aria-checked', 'true');

    await page.getByTestId('tab-saved').click();
    await page.getByTestId('recipe-item').filter({ hasText: 'Plain' }).getByTestId('recipe-delete').click();
    await page.getByTestId('recipe-delete-confirm').click();
    await expect(page.getByTestId('recipe-item')).toHaveCount(2);
  });

  test('exports and imports JSON, rejects bad files', async ({ page }) => {
    await open(page);
    await page.getByTestId('topping-corn').click();
    await page.getByTestId('tab-saved').click();
    await page.getByTestId('recipe-name').fill('Corny');
    await page.getByTestId('recipe-save').click();
    await expect(page.getByTestId('recipe-item')).toHaveCount(1);

    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('recipes-export').click()]);
    const text = readFileSync((await dl.path())!, 'utf8');
    const json = JSON.parse(text);
    expect(json.app).toBe('pizza-atelier');
    expect(json.version).toBe(1);
    expect(json.recipes).toHaveLength(1);
    expect(json.recipes[0].recipe.toppings.corn.amount).toBe('normal');

    await page.getByTestId('recipes-import-input').setInputFiles({ name: 'r.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await expect(page.getByTestId('recipe-item')).toHaveCount(2);
    await expect(toastOf(page)).toContainText('Imported 1');

    await page.getByTestId('recipes-import-input').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{not json') });
    await expect(toastOf(page)).toContainText('not a valid');
    await expect(page.getByTestId('recipe-item')).toHaveCount(2);

    const partial = JSON.stringify({ app: 'pizza-atelier', version: 1, recipes: [json.recipes[0], { name: 'broken', recipe: { size: 'XXL' } }] });
    await page.getByTestId('recipes-import-input').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(partial) });
    await expect(toastOf(page)).toContainText('1 invalid');
    await expect(page.getByTestId('recipe-item')).toHaveCount(3);
  });

  test('quick-save heart in the action bar saves too', async ({ page }) => {
    await open(page);
    await page.getByTestId('quick-save').click();
    await page.getByTestId('tab-saved').click();
    await expect(page.getByTestId('recipe-item')).toHaveCount(1);
  });
});

test.describe('sharing', () => {
  test('share URL rebuilds the identical pizza in a fresh profile', async ({ page, browser }) => {
    await open(page);
    await segment(page, 'Size', /Large/).click();
    await segment(page, 'Crust', 'Thick Crust').click();
    await segment(page, 'Sauce', 'BBQ').click();
    await segment(page, 'Cheese', 'Parmesan').click();
    await page.getByTestId('topping-pepperoni').click();
    await page.getByTestId('amount-extra').click();
    await page.getByTestId('side-left').click();
    await page.getByTestId('topping-basil').click();
    await page.getByTestId('amount-light').click();
    await page.getByTestId('tab-oven').click();
    await segment(page, 'Pieces', /^6 slices/).click();
    await page.getByTestId('bake-start').click();
    await expect.poll(async () => (await info(page)).bake, { timeout: 8000 }).toBeGreaterThan(0.25);
    await page.getByTestId('bake-pause').click();
    await settle(page);
    const bake = (await info(page)).bake;
    const hash = await pixelHash(page);

    await page.getByTestId('open-share').click();
    const url = await page.getByTestId('share-url').inputValue();
    expect(url).toContain('#r=');

    const ctx = await browser.newContext({ viewport: page.viewportSize()! });
    const p2 = await ctx.newPage();
    const errs2 = trackErrors(p2);
    await p2.addInitScript(() => localStorage.setItem('pizza-atelier:v1', JSON.stringify({ lang: 'en', theme: 'dark' })));
    await p2.goto(url);
    await expect(toastOf(p2)).toContainText('Shared pizza loaded');
    await expect(segment(p2, 'Size', /Large/)).toHaveAttribute('aria-checked', 'true');
    await expect(segment(p2, 'Crust', 'Thick Crust')).toHaveAttribute('aria-checked', 'true');
    await expect(segment(p2, 'Sauce', 'BBQ')).toHaveAttribute('aria-checked', 'true');
    await expect(segment(p2, 'Cheese', 'Parmesan')).toHaveAttribute('aria-checked', 'true');
    await expect(p2.getByTestId('topping-pepperoni')).toHaveAttribute('data-amount', 'extra');
    await expect(p2.getByTestId('topping-pepperoni')).toHaveAttribute('data-side', 'left');
    await expect(p2.getByTestId('topping-basil')).toHaveAttribute('data-amount', 'light');
    await expect(p2.getByTestId('topping-count')).toContainText('2');
    await p2.getByTestId('tab-oven').click();
    await expect(segment(p2, 'Pieces', /^6 slices/)).toHaveAttribute('aria-checked', 'true');
    await expect.poll(async () => (await info(p2)).bake).toBeCloseTo(bake, 2);
    await settle(p2);
    expect(await pixelHash(p2)).toBe(hash);
    expect(await p2.evaluate(() => location.hash)).toBe('');
    expect(errs2).toEqual([]);
    await ctx.close();
  });

  test('invalid share link shows an error and keeps the app usable', async ({ page }) => {
    await open(page, '#r=garbage');
    await expect(toastOf(page)).toContainText('not valid');
    await page.getByTestId('topping-corn').click();
    await expect(page.getByTestId('topping-corn')).toHaveAttribute('data-amount', 'normal');
  });

  test('copy link, PNG and JSON downloads work', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page);
    await page.getByTestId('topping-ham').click();
    await page.getByTestId('open-share').click();
    await page.getByTestId('share-copy').click();
    await expect(toastOf(page)).toContainText('Link copied');
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toBe(await page.getByTestId('share-url').inputValue());

    const [png] = await Promise.all([page.waitForEvent('download'), page.getByTestId('share-png').click()]);
    expect(png.suggestedFilename()).toBe('pizza-atelier.png');
    const buf = readFileSync((await png.path())!);
    expect(buf.subarray(1, 4).toString()).toBe('PNG');
    expect(buf.length).toBeGreaterThan(10_000);

    const [js] = await Promise.all([page.waitForEvent('download'), page.getByTestId('share-json').click()]);
    const j = JSON.parse(readFileSync((await js.path())!, 'utf8'));
    expect(j.recipes[0].recipe.toppings.ham.amount).toBe('normal');
  });

  test('Web Share API is used when available', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __shared: unknown[] }).__shared = [];
      navigator.share = async (d) => {
        (window as unknown as { __shared: unknown[] }).__shared.push(d);
      };
    });
    await open(page);
    await page.getByTestId('open-share').click();
    await page.getByTestId('share-native').click();
    const shared = (await page.evaluate(() => (window as unknown as { __shared: { url: string }[] }).__shared))[0];
    expect(shared.url).toContain('#r=');
  });
});

test.describe('cart', () => {
  test('add, quantity, details, remove, clear, simulated checkout', async ({ page }) => {
    await open(page);
    await page.getByTestId('topping-pepperoni').click();
    const unit = await price(page);
    expect(unit).toBe(280);
    await page.getByTestId('add-to-cart').click();
    await expect(page.getByTestId('cart-badge')).toHaveText('1');
    await segment(page, 'Size', /Large/).click();
    const large = await price(page);
    await page.getByTestId('add-to-cart').click();
    await expect(page.getByTestId('cart-badge')).toHaveText('2');

    await page.getByTestId('open-cart').click();
    await expect(page.getByTestId('cart-item')).toHaveCount(2);
    await expect(page.getByTestId('cart-total')).toHaveText(`NT$${(unit + large).toLocaleString('en-US')}`);
    await page.getByTestId('cart-inc').first().click();
    await expect(page.getByTestId('cart-qty').first()).toHaveText('2');
    await expect(page.getByTestId('cart-total')).toHaveText(`NT$${(unit * 2 + large).toLocaleString('en-US')}`);
    await page.getByTestId('cart-item').first().locator('summary').click();
    await expect(page.getByTestId('cart-item').first()).toContainText('Pepperoni');
    await page.getByTestId('cart-dec').first().click();
    await page.getByTestId('cart-dec').first().click();
    await expect(page.getByTestId('cart-item')).toHaveCount(1);
    await page.getByTestId('cart-remove').click();
    await expect(page.getByTestId('cart-empty')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('cart-modal')).toHaveCount(0);

    await page.getByTestId('add-to-cart').click();
    await page.getByTestId('open-cart').click();
    await page.getByTestId('cart-clear').click();
    await expect(page.getByTestId('cart-empty')).toBeVisible();
    await page.getByTestId('modal-close').click();

    await page.getByTestId('add-to-cart').click();
    await page.getByTestId('open-cart').click();
    await page.getByTestId('cart-checkout').click();
    await expect(page.getByTestId('sim-banner')).toContainText('SIMULATION');
    await page.getByTestId('cart-place').click();
    await expect(page.getByTestId('order-done')).toContainText('Nothing was charged');
    await expect(page.getByTestId('order-done')).toContainText('SIMULATION');
    await page.getByRole('button', { name: 'Close' }).first().click();
    await expect(page.getByTestId('cart-badge')).toHaveCount(0);
  });

  test('cart survives a reload', async ({ page }) => {
    await open(page);
    await page.getByTestId('add-to-cart').click();
    await page.getByTestId('add-to-cart').click();
    await page.reload();
    await expect(page.getByTestId('cart-badge')).toHaveText('2');
  });
});

test.describe('persistence', () => {
  test('pizza, bake progress, language and theme survive a reload', async ({ page }) => {
    await open(page);
    await segment(page, 'Size', /Small/).click();
    await page.getByTestId('topping-shrimp').click();
    await page.getByTestId('side-right').click();
    await page.getByTestId('tab-oven').click();
    await page.getByTestId('bake-start').click();
    await expect.poll(async () => (await info(page)).bake, { timeout: 8000 }).toBeGreaterThan(0.2);
    await page.getByTestId('bake-pause').click();
    await settle(page);
    const bake = (await info(page)).bake;
    const hash = await pixelHash(page);
    await page.getByTestId('open-settings').click();
    await page.getByTestId('lang-ja').click();
    await page.getByTestId('theme-light').click();
    await page.getByTestId('modal-close').click();
    await page.waitForTimeout(500);
    const hashLight = await pixelHash(page);
    expect(hashLight).not.toBe(hash);
    await page.reload();
    await expect(page.getByTestId('tab-build')).toHaveText('作る');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect.poll(async () => (await info(page)).bake).toBeCloseTo(bake, 2);
    await page.getByTestId('tab-build').click();
    await expect(page.getByTestId('topping-shrimp')).toHaveAttribute('data-side', 'right');
    await expect(page.getByTestId('size-S')).toHaveAttribute('aria-checked', 'true');
    await page.getByTestId('tab-oven').click();
    await expect(page.getByTestId('bake-start')).toContainText('再開');
    await settle(page);
    expect(await pixelHash(page)).toBe(hashLight);
  });

  test('three languages translate the main UI, with no mixed-in English labels', async ({ page }) => {
    await open(page);
    const expected: Record<string, { build: string; oven: string; orders: string; saved: string; size: string; pepperoni: string; start: string }> = {
      'zh-TW': { build: '製作', oven: '烤箱', orders: '訂單', saved: '收藏', size: '尺寸', pepperoni: '義式臘腸', start: '開始烘烤' },
      ja: { build: '作る', oven: 'オーブン', orders: '注文', saved: '保存', size: 'サイズ', pepperoni: 'ペパロニ', start: '焼き始める' },
      en: { build: 'Build', oven: 'Oven', orders: 'Orders', saved: 'Saved', size: 'Size', pepperoni: 'Pepperoni', start: 'Start baking' },
    };
    for (const [lang, e] of Object.entries(expected)) {
      await page.getByTestId('open-settings').click();
      await page.getByTestId(`lang-${lang}`).click();
      await page.getByTestId('modal-close').click();
      await expect(page.getByTestId('tab-build')).toHaveText(e.build);
      await expect(page.getByTestId('tab-oven')).toHaveText(e.oven);
      await expect(page.getByTestId('tab-orders')).toHaveText(e.orders);
      await expect(page.getByTestId('tab-saved')).toHaveText(e.saved);
      await expect(page.getByTestId('build-panel').locator('h3').first()).toHaveText(e.size);
      await expect(page.getByTestId('topping-pepperoni')).toContainText(e.pepperoni);
      await page.getByTestId('tab-oven').click();
      await expect(page.getByTestId('bake-start')).toContainText(e.start);
      await page.getByTestId('tab-build').click();
    }
  });

  test('theme follows the system until chosen manually', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.addInitScript(() => localStorage.setItem('pizza-atelier:v1', JSON.stringify({ lang: 'en' })));
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.getByTestId('open-settings').click();
    await page.getByTestId('theme-dark').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe('rgb(23, 23, 23)');
    await page.getByTestId('theme-light').click();
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(246, 240, 230)');
  });
});

test.describe('order challenge', () => {
  const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

  /** Reads the ticket on the Orders tab, then builds and bakes exactly that. */
  async function fulfilTicket(page: Page): Promise<void> {
    await page.getByTestId('tab-orders').click();
    const val = async (id: string) => clean(await page.getByTestId(id).locator('b').first().innerText());
    const want = {
      size: await val('ticket-size'),
      crust: await val('ticket-crust'),
      sauce: await val('ticket-sauce'),
      cheese: await val('ticket-cheese'),
      bake: (await val('ticket-bake')).toLowerCase(),
      tops: await page.locator('[data-testid^=ticket-topping-]').evaluateAll((els) =>
        els.map((e) => {
          const text = (e.textContent ?? '').replace(/\s+/g, ' ').trim();
          return {
            id: e.getAttribute('data-testid')!.replace('ticket-topping-', ''),
            amount: (e.querySelector('b')?.textContent ?? '').trim().toLowerCase(),
            side: text.includes('Left Half') ? 'left' : text.includes('Right Half') ? 'right' : 'whole',
          };
        }),
      ),
    };
    await page.getByTestId('tab-build').click();
    await segment(page, 'Size', new RegExp(`^${want.size}`)).click();
    await segment(page, 'Crust', new RegExp(`^${want.crust}$`)).click();
    await segment(page, 'Sauce', new RegExp(`^${want.sauce}$`)).click();
    await segment(page, 'Cheese', new RegExp(`^${want.cheese}$`)).click();
    for (const t of want.tops) {
      await page.getByTestId(`topping-${t.id}`).click();
      await page.getByTestId(`amount-${t.amount}`).click();
      await page.getByTestId(`side-${t.side}`).click();
    }
    await page.getByTestId('tab-oven').click();
    await page.getByTestId('bake-start').click();
    await expect.poll(async () => page.getByTestId('bake-state').getAttribute('data-state'), { timeout: 40000, intervals: [30] }).toBe(want.bake);
    await page.getByTestId('bake-pause').click();
    await page.getByTestId('tab-orders').click();
  }

  test('full play-through: exact order scores high, retry with nothing scores low, records persist', async ({ page }) => {
    await open(page);
    await page.getByTestId('tab-orders').click();
    await expect(page.getByTestId('best-score')).toContainText('0');
    await page.getByTestId('challenge-new').click();
    await expect(page.getByTestId('ticket')).toBeVisible();
    await expect(page.getByTestId('challenge-timer')).toBeVisible();
    const size = clean(await page.getByTestId('ticket-size').innerText());

    await fulfilTicket(page);
    await page.getByTestId('challenge-submit').click();
    const total = Number(await page.getByTestId('score-total').innerText());
    expect(total).toBeGreaterThanOrEqual(95);
    await expect(page.getByTestId('score-recipe')).toHaveText('60/60');
    await expect(page.getByTestId('score-bake')).toHaveText('25/25');
    await expect(page.getByTestId('best-score')).toContainText(String(total));
    await expect(page.getByTestId('history-list').locator('li')).toHaveCount(1);

    // same order again, handed in empty: points are lost and every problem is listed
    await page.getByTestId('challenge-retry').click();
    expect(clean(await page.getByTestId('ticket-size').innerText())).toBe(size);
    await page.getByTestId('challenge-submit').click();
    const low = Number(await page.getByTestId('score-total').innerText());
    expect(low).toBeLessThan(total);
    expect(low).toBeLessThan(60);
    await expect(page.getByTestId('score-details')).toContainText('Missing');
    await expect(page.getByTestId('history-list').locator('li')).toHaveCount(2);
    await expect(page.getByTestId('best-score')).toContainText(String(total));

    await page.reload();
    await page.getByTestId('tab-orders').click();
    await expect(page.getByTestId('best-score')).toContainText(String(total));
    await expect(page.getByTestId('history-list').locator('li')).toHaveCount(2);
    await page.getByTestId('history-clear').click();
    await expect(page.getByTestId('history-list')).toHaveCount(0);
  });

  test('burnt pizza and wrong choices are penalised with a readable breakdown', async ({ page }) => {
    await open(page);
    await page.getByTestId('tab-orders').click();
    await page.getByTestId('challenge-new').click();
    await page.getByTestId('tab-oven').click();
    await page.getByTestId('bake-start').click();
    await expect.poll(async () => page.getByTestId('bake-state').getAttribute('data-state'), { timeout: 40000, intervals: [100] }).toBe('burnt');
    await page.getByTestId('tab-orders').click();
    await page.getByTestId('challenge-submit').click();
    await expect(page.getByTestId('score-bake')).toHaveText('0/25');
    await expect(page.getByTestId('score-details')).toContainText('Burnt');
    expect(Number(await page.getByTestId('score-total').innerText())).toBeLessThan(45);
  });
});
