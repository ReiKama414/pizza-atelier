import { expect, test, type Page } from '@playwright/test';
import { open, segment, settle, trackErrors } from './helpers';

const SIZES = [
  { w: 320, h: 568 },
  { w: 360, h: 640 },
  { w: 390, h: 844 },
  { w: 430, h: 932 },
  { w: 768, h: 1024 },
  { w: 1024, h: 768 },
  { w: 1440, h: 900 },
];

interface Problem {
  what: string;
  detail: string;
}

/** Layout audit run inside the page. */
async function audit(page: Page): Promise<Problem[]> {
  return page.evaluate(() => {
    const problems: { what: string; detail: string }[] = [];
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const doc = document.documentElement;
    if (doc.scrollWidth > vw + 1) problems.push({ what: 'page scrolls horizontally', detail: `${doc.scrollWidth} > ${vw}` });
    if (document.body.scrollWidth > vw + 1) problems.push({ what: 'body scrolls horizontally', detail: `${document.body.scrollWidth} > ${vw}` });

    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
    };
    const name = (el: Element) => `${el.tagName.toLowerCase()}.${(el.className as string).toString().split(' ')[0]}[${(el.textContent ?? '').trim().slice(0, 24)}]`;

    // nothing may poke out of the viewport horizontally
    for (const el of document.querySelectorAll('button, input, h1, h2, h3, .seg, .tgrid, .tchip, .editor, .actionbar, .modal, .ticket, .recipe, .lines li')) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.left < -1 || r.right > vw + 1) problems.push({ what: 'outside viewport', detail: `${name(el)} ${Math.round(r.left)}..${Math.round(r.right)} of ${vw}` });
    }
    // text must not be clipped
    for (const el of document.querySelectorAll('button, .tchip__name, h1, h2, h3, .lines li span, .recipe__info b, .recipe__info span, .ticket__list li, .toast, .hint')) {
      if (!visible(el)) continue;
      const h = el as HTMLElement;
      if (h.scrollWidth > h.clientWidth + 1 && getComputedStyle(h).overflow !== 'visible') problems.push({ what: 'text clipped', detail: `${name(el)} ${h.scrollWidth}>${h.clientWidth}` });
      const r = h.getBoundingClientRect();
      const parent = h.parentElement?.getBoundingClientRect();
      if (parent && h.tagName !== 'LI' && (r.right > parent.right + 2 || r.left < parent.left - 2)) problems.push({ what: 'text overflows its container', detail: name(el) });
    }
    // buttons must not overlap each other
    const btns = [...document.querySelectorAll('.actionbar button, .tabs button, .header button')].filter(visible);
    for (let i = 0; i < btns.length; i++)
      for (let j = i + 1; j < btns.length; j++) {
        const a = btns[i].getBoundingClientRect();
        const b = btns[j].getBoundingClientRect();
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) problems.push({ what: 'buttons overlap', detail: `${name(btns[i])} / ${name(btns[j])}` });
      }
    // pizza fully visible, not covered by the panel, and large enough
    const canvas = document.querySelector('[data-testid=pizza-canvas]')!.getBoundingClientRect();
    const panel = document.querySelector('.panel')!.getBoundingClientRect();
    if (canvas.top < -1 || canvas.bottom > vh + 1 || canvas.left < -1 || canvas.right > vw + 1) problems.push({ what: 'pizza outside viewport', detail: JSON.stringify(canvas) });
    const overlapX = canvas.left < panel.right - 1 && panel.left < canvas.right - 1;
    const overlapY = canvas.top < panel.bottom - 1 && panel.top < canvas.bottom - 1;
    if (overlapX && overlapY) problems.push({ what: 'panel covers the pizza', detail: `canvas ${Math.round(canvas.bottom)} panel ${Math.round(panel.top)}` });
    if (canvas.width < 200) problems.push({ what: 'pizza too small', detail: String(canvas.width) });
    // fixed price + add to cart
    const bar = document.querySelector('.actionbar')!.getBoundingClientRect();
    if (bar.bottom > vh + 1 || bar.top < 0) problems.push({ what: 'action bar not on screen', detail: `${bar.top}-${bar.bottom} of ${vh}` });
    const add = document.querySelector('[data-testid=add-to-cart]')!.getBoundingClientRect();
    if (add.width < 80) problems.push({ what: 'add to cart too narrow', detail: String(add.width) });
    // panel body leaves a usable amount of room
    const body = document.querySelector('.panel__body')!.getBoundingClientRect();
    if (body.height < 120) problems.push({ what: 'panel body too short', detail: String(body.height) });
    // touch targets
    for (const el of document.querySelectorAll('.seg__btn, .tabs__btn, .btn, .icon-btn')) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.height < 34 || r.width < 34) problems.push({ what: 'tiny touch target', detail: `${name(el)} ${Math.round(r.width)}x${Math.round(r.height)}` });
    }
    return problems;
  });
}

for (const vp of SIZES) {
  test.describe(`${vp.w}x${vp.h}`, () => {
    test.use({ viewport: { width: vp.w, height: vp.h } });

    test('no overflow, clipping or overlap on any tab', async ({ page }) => {
      const errors = trackErrors(page);
      await open(page);
      await settle(page);
      // populate so the editor and badges are on screen
      for (const id of ['pepperoni', 'mushroom', 'sunDriedTomato', 'extraMozzarella']) await page.getByTestId(`topping-${id}`).click();
      await page.getByTestId('side-left').click();
      expect(await audit(page)).toEqual([]);

      await page.getByTestId('tab-oven').click();
      await page.getByTestId('slice-toggle').click();
      await page.getByTestId('bake-start').click();
      await page.waitForTimeout(300);
      expect(await audit(page)).toEqual([]);

      await page.getByTestId('tab-saved').click();
      await page.getByTestId('recipe-name').fill('A very long recipe name that should wrap nicely instead of breaking the layout');
      await page.getByTestId('recipe-save').click();
      await expect(page.getByTestId('recipe-item')).toHaveCount(1);
      expect(await audit(page)).toEqual([]);

      await page.getByTestId('tab-orders').click();
      await page.getByTestId('challenge-new').click();
      expect(await audit(page)).toEqual([]);
      await page.getByTestId('tab-orders').click();
      expect(await audit(page)).toEqual([]);
      await page.getByTestId('challenge-submit').click();
      await expect(page.getByTestId('challenge-result')).toBeVisible();
      expect(await audit(page)).toEqual([]);

      await page.getByTestId('tab-build').click();
      await page.getByTestId('add-to-cart').click();
      for (const [open_, id] of [['open-cart', 'cart-modal'], ['open-settings', 'settings-modal'], ['open-share', 'share-modal']] as const) {
        await page.getByTestId(open_).click();
        await expect(page.getByTestId(id)).toBeVisible();
        if (id === 'cart-modal') {
          await page.getByTestId('cart-item').first().locator('summary').click();
        }
        expect(await audit(page)).toEqual([]);
        await page.keyboard.press('Escape');
        await expect(page.getByTestId(id)).toHaveCount(0);
      }
      expect(errors).toEqual([]);
    });
  });
}

for (const lang of ['ja', 'zh-TW']) {
  test(`320px layout holds in ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page);
    await page.getByTestId('open-settings').click();
    await page.getByTestId(`lang-${lang}`).click();
    await page.keyboard.press('Escape');
    for (const tab of ['build', 'oven', 'orders', 'saved']) {
      await page.getByTestId(`tab-${tab}`).click();
      if (tab === 'orders') {
        await page.getByTestId('challenge-new').click();
        await page.getByTestId('tab-orders').click();
      }
      expect(await audit(page)).toEqual([]);
    }
  });
}

test('short landscape phone keeps the pizza and the panel side by side', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await open(page);
  await settle(page);
  const c = (await page.getByTestId('pizza-canvas').boundingBox())!;
  const p = (await page.locator('.panel').boundingBox())!;
  expect(c.x + c.width).toBeLessThanOrEqual(p.x + 1);
  expect(c.height).toBeGreaterThan(200);
  expect(await audit(page)).toEqual([]);
});

test('safe-area padding is applied to the action bar and header', async ({ page }) => {
  await open(page);
  const css = await page.evaluate(() => {
    const sheets = [...document.styleSheets].flatMap((s) => [...s.cssRules]).map((r) => r.cssText).join('\n');
    return { ab: /actionbar[^}]*safe-b/.test(sheets), app: /\.app[^}]*safe-t/.test(sheets), vf: document.querySelector('meta[name=viewport]')!.getAttribute('content') };
  });
  expect(css.ab).toBe(true);
  expect(css.app).toBe(true);
  expect(css.vf).toContain('viewport-fit=cover');
  await segment(page, 'Size', /Large/).click();
});
