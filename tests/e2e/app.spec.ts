import { expect, test, type Page } from '@playwright/test';

const readUtc = async (page: Page): Promise<number> => {
  const text = (await page.getByTestId('utc').textContent()) ?? '';
  return Date.parse(text.replace(' UTC', 'Z').replace(' ', 'T'));
};

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

test('visits every body', async ({ page }, info) => {
  await expect(page.getByRole('heading', { name: 'Earth' })).toBeVisible();
  for (const name of ['Earth', 'Moon', 'Sun']) {
    await page.getByRole('navigation').getByRole('button', { name }).click();
    await expect(page.getByRole('heading', { name })).toBeVisible();
    await page.waitForTimeout(2500);
    await page.screenshot({ path: info.outputPath(`${name}.png`) });
  }
});

test('pauses, accelerates and returns to now', async ({ page }) => {
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.waitForTimeout(200);
  const pausedAt = await readUtc(page);
  await page.waitForTimeout(1200);
  expect(await readUtc(page)).toBe(pausedAt);

  await page.getByRole('button', { name: 'Resume' }).click();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Faster' }).click();
  await expect(page.getByRole('status')).toHaveText('1 day/s');
  await page.waitForTimeout(1500);
  expect((await readUtc(page)) - pausedAt).toBeGreaterThan(86_400_000 / 2);

  await page.getByRole('button', { name: 'Now' }).click();
  await expect.poll(async () => Math.abs((await readUtc(page)) - Date.now())).toBeLessThan(3000);
});

test('orbits by dragging and zooms with wheel and keyboard', async ({ page }, info) => {
  const altitude = page.locator('dd').first();
  const start = await altitude.textContent();
  await page.mouse.move(720, 450);
  await page.mouse.wheel(0, 600);
  await expect(altitude).not.toHaveText(start ?? '');

  const beforeDrag = await page.locator('canvas').screenshot();
  await page.mouse.down();
  await page.mouse.move(1000, 380, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(1000);
  expect((await page.locator('canvas').screenshot()).equals(beforeDrag)).toBe(false);

  for (let i = 0; i < 12; i++) await page.keyboard.press('-');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: info.outputPath('earth-moon-system.png') });
  await page.keyboard.press('2');
  await expect(page.getByRole('heading', { name: 'Earth' })).toBeVisible();
});

test('reports frame statistics', async ({ page }) => {
  await page.keyboard.press('p');
  const readout = page.getByTestId('performance');
  await page.waitForTimeout(6000);
  // Stars and Earth; bodies outside the view are culled.
  await expect(readout).toContainText(/[2-4] draws/);
  const renderer = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'unknown';
  });
  console.log(`Performance: ${await readout.textContent()} | ${renderer}`);
});
