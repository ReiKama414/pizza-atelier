import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { info, open, trackErrors } from './helpers';

async function controlled(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // first load is not controlled; a reload hands control to the worker
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}

test.describe('PWA (production build)', () => {
  test('manifest, icons and iOS meta tags are valid', async ({ page, request }) => {
    await open(page);
    const href = await page.locator('link[rel=manifest]').getAttribute('href');
    expect(href).toBeTruthy();
    const res = await request.get(new URL(href!, page.url()).toString());
    expect(res.ok()).toBe(true);
    const m = await res.json();
    expect(m.name).toBe('Pizza Atelier');
    expect(m.display).toBe('standalone');
    expect(m.theme_color).toBe('#171717');
    expect(m.start_url).toBeTruthy();
    const sizes = m.icons.map((i: { sizes: string; purpose?: string }) => `${i.sizes}${i.purpose ? ':' + i.purpose : ''}`);
    expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512', '512x512:maskable']));
    for (const icon of m.icons) {
      const r = await request.get(new URL(icon.src, new URL(href!, page.url())).toString());
      expect(r.status()).toBe(200);
      expect(r.headers()['content-type']).toContain('image/png');
      const buf = await r.body();
      const w = buf.readUInt32BE(16);
      expect(`${w}x${w}`).toBe(icon.sizes);
    }
    await expect(page.locator('link[rel=apple-touch-icon]')).toHaveCount(1);
    const touch = await request.get(new URL((await page.locator('link[rel=apple-touch-icon]').getAttribute('href'))!, page.url()).toString());
    expect(touch.status()).toBe(200);
    await expect(page.locator('meta[name=apple-mobile-web-app-capable]')).toHaveAttribute('content', 'yes');
    await expect(page.locator('meta[name=apple-mobile-web-app-title]')).toHaveAttribute('content', 'Pizza Atelier');
    await expect(page.locator('meta[name=theme-color]')).toHaveCount(1);
  });

  test('works fully offline after the first visit', async ({ page, context }) => {
    const errors = trackErrors(page);
    await open(page);
    await controlled(page);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByTestId('pizza-canvas')).toBeVisible();
    await expect.poll(async () => (await info(page)).draws).toBeGreaterThan(0);
    // core features offline: build, bake, slice, save, cart, challenge
    await page.getByTestId('topping-pepperoni').click();
    await expect.poll(async () => (await info(page)).sprites).toBeGreaterThan(3);
    await page.getByTestId('tab-oven').click();
    await page.getByTestId('bake-start').click();
    await expect.poll(async () => (await info(page)).bake, { timeout: 8000 }).toBeGreaterThan(0.1);
    await page.getByTestId('bake-pause').click();
    await page.getByTestId('slice-toggle').click();
    await expect.poll(async () => (await info(page)).slices.length).toBe(8);
    await page.getByTestId('add-to-cart').click();
    await expect(page.getByTestId('cart-badge')).toHaveText('1');
    await page.getByTestId('quick-save').click();
    await page.getByTestId('tab-saved').click();
    await expect(page.getByTestId('recipe-item')).toHaveCount(1);
    await page.getByTestId('tab-orders').click();
    await page.getByTestId('challenge-new').click();
    await expect(page.getByTestId('ticket')).toBeVisible();
    // a fresh navigation (new tab) is served from the cache too
    await page.waitForTimeout(500);
    const p2 = await context.newPage();
    await p2.goto('/');
    await expect(p2.getByTestId('pizza-canvas')).toBeVisible();
    await expect(p2.getByTestId('cart-badge')).toHaveText('1');
    await p2.close();
    await context.setOffline(false);
    expect(errors.filter((e) => !/net::ERR_INTERNET_DISCONNECTED/.test(e))).toEqual([]);
  });

  test('a new service worker version triggers the update prompt, and updating reloads', async ({ page }) => {
    await open(page);
    await controlled(page);
    await expect(page.getByTestId('update-prompt')).toHaveCount(0);
    const swPath = 'dist/sw.js';
    const original = readFileSync(swPath, 'utf8');
    try {
      writeFileSync(swPath, `${original}\n// e2e update simulation ${Date.now()}\n`);
      await page.evaluate(async () => {
        const reg = await navigator.serviceWorker.getRegistration();
        await reg?.update();
      });
      await expect(page.getByTestId('update-prompt')).toBeVisible({ timeout: 15000 });
      await page.getByTestId('update-now').click();
      await page.waitForLoadState('load');
      await expect(page.getByTestId('pizza-canvas')).toBeVisible();
      await expect(page.getByTestId('update-prompt')).toHaveCount(0);
    } finally {
      writeFileSync(swPath, original);
    }
  });

  test('settings reports offline readiness', async ({ page }) => {
    await open(page);
    await controlled(page);
    await page.getByTestId('open-settings').click();
    await expect(page.getByTestId('offline-status')).toContainText('offline');
    await expect(page.getByTestId('offline-status')).toContainText('Ready');
  });
});
