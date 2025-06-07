import { expect, type Page } from '@playwright/test';

export interface CanvasInfo {
  draws: number;
  buffers: number;
  builds: number;
  sprites: number;
  bake: number;
  sliced: boolean;
  slices: { i: number; dx: number; dy: number; lifted: boolean }[];
  width: number;
}

export async function info(page: Page): Promise<CanvasInfo> {
  return page.locator('[data-testid=pizza-canvas]').evaluate((c: HTMLCanvasElement) => ({
    draws: Number(c.dataset.draws ?? 0),
    buffers: Number(c.dataset.buffers ?? 0),
    builds: Number(c.dataset.builds ?? 0),
    sprites: Number(c.dataset.sprites ?? 0),
    bake: Number(c.dataset.bake ?? 0),
    sliced: c.dataset.sliced === 'true',
    slices: JSON.parse(c.dataset.slices ?? '[]'),
    width: c.width,
  }));
}

/** Opens the app in English with a clean profile (language only applied on the first visit). */
export async function open(page: Page, hash = ''): Promise<void> {
  await page.addInitScript(() => {
    if (!localStorage.getItem('pizza-atelier:v1')) {
      localStorage.setItem('pizza-atelier:v1', JSON.stringify({ lang: 'en', theme: 'dark' }));
    }
  });
  await page.goto(`/${hash}`);
  await expect(page.getByTestId('pizza-canvas')).toBeVisible();
  await expect.poll(async () => (await info(page)).draws).toBeGreaterThan(0);
}

/** Hash of the canvas pixels, to prove the picture really changed. */
export async function pixelHash(page: Page): Promise<string> {
  return page.locator('[data-testid=pizza-canvas]').evaluate((c: HTMLCanvasElement) => {
    const x = c.getContext('2d')!;
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let h = 0;
    for (let i = 0; i < d.length; i += 37) h = (Math.imul(h, 31) + d[i]) | 0;
    return String(h);
  });
}

export async function settle(page: Page): Promise<void> {
  let last = -1;
  await expect
    .poll(async () => {
      const d = (await info(page)).draws;
      const same = d === last;
      last = d;
      return same;
    }, { intervals: [250, 250, 250, 250, 250, 250, 250, 250] })
    .toBe(true);
}

export const segment = (page: Page, group: string, name: string | RegExp) =>
  page.getByRole('radiogroup', { name: group }).getByRole('radio', { name });

/** Collects uncaught page errors and console errors so specs can assert there were none. */
export function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  return errors;
}
