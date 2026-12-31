import { expect, test, type Page } from '@playwright/test';

const BODIES = ['Sun', 'Mercury', 'Venus', 'Earth', 'Moon', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];

const readUtc = async (page: Page): Promise<number> => {
  const text = (await page.getByTestId('utc').textContent()) ?? '';
  return Date.parse(text.replace(' UTC', 'Z').replace(' ', 'T'));
};
const destination = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('button', { name, exact: true });

/** Colour of the middle of the view, which the focused body covers. */
const centerPixel = async (page: Page): Promise<number[]> => {
  const png = (await page.locator('canvas').screenshot()).toString('base64');
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    context?.drawImage(image, 0, 0);
    const pixel = context?.getImageData(image.width / 2, image.height / 2, 1, 1).data;
    return Array.from(pixel ?? []);
  }, png);
};

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
});

test.describe('explorer', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('canvas')).toBeVisible();
    // A running clock means effects have run, so keyboard shortcuts work.
    await expect(page.getByTestId('utc')).toContainText('UTC');
  });

  test.afterEach(() => {
    expect(errors).toEqual([]);
  });

  test('visits every body', async ({ page }, info) => {
    test.setTimeout(60_000);
    for (const name of BODIES) {
      await destination(page, name).click();
      await expect(page.getByRole('heading', { name })).toBeVisible();
      await page.waitForTimeout(2300);
      await page.screenshot({ path: info.outputPath(`${name}.png`) });
    }
  });

  test('finds a body by typing', async ({ page }) => {
    await page.keyboard.press('/');
    await page.keyboard.type('nept');
    await expect(page.getByRole('navigation').getByRole('listitem')).toHaveCount(1);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Neptune' })).toBeVisible();
    // Letters typed in the finder must not trigger shortcuts.
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    await page.keyboard.press('/');
    await page.keyboard.type('xyz');
    await expect(page.getByText('No match')).toBeVisible();
  });

  test('pauses, accelerates and returns to now', async ({ page }) => {
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.waitForTimeout(200);
    const pausedAt = await readUtc(page);
    await page.waitForTimeout(1200);
    expect(await readUtc(page)).toBe(pausedAt);

    await page.getByRole('button', { name: 'Resume' }).click();
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Faster' }).click();
    await expect(page.getByText('1 day/s')).toBeVisible();
    await page.waitForTimeout(1500);
    expect((await readUtc(page)) - pausedAt).toBeGreaterThan(86_400_000 / 2);

    await page.getByRole('button', { name: 'Now' }).click();
    await expect.poll(async () => Math.abs((await readUtc(page)) - Date.now())).toBeLessThan(3000);
  });

  test('sets a date and stops at the end of coverage', async ({ page }) => {
    await page.getByRole('button', { name: 'Set date' }).click();
    await page.getByLabel('Date and time (UTC)').fill('2049-12-31T23:59');
    await page.getByRole('button', { name: 'Go', exact: true }).click();
    await expect(page.getByTestId('utc')).toHaveText('2049-12-31 23:59:00 UTC');
    await page.getByRole('button', { name: 'Resume' }).click();
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Faster' }).click();
    await expect(page.getByText('only supported from 1950 to 2050')).toBeVisible();
    await expect(page.getByTestId('utc')).toHaveText('2050-01-01 00:00:00 UTC');
  });

  test('switches to the map and back', async ({ page }, info) => {
    await destination(page, 'Mars').click();
    await page.getByRole('button', { name: 'Map', exact: true }).click();
    await expect(page.getByText('Not to scale')).toBeVisible();
    await page.waitForTimeout(2800);
    await page.screenshot({ path: info.outputPath('map.png') });
    await destination(page, 'Earth').click();
    await page.waitForTimeout(2300);
    await page.screenshot({ path: info.outputPath('map-earth.png') });
    await page.getByRole('button', { name: 'Map', exact: true }).click();
    await expect(page.getByText('True scale')).toBeVisible();
  });

  test('goes to eclipses from the calendar', async ({ page }, info) => {
    await page.getByRole('button', { name: 'Set date' }).click();
    await page.getByLabel('Date and time (UTC)').fill('2026-06-01T00:00');
    await page.getByRole('button', { name: 'Go', exact: true }).click();
    await page.getByRole('button', { name: 'Events' }).click();
    await page.screenshot({ path: info.outputPath('events.png') });
    await page.getByRole('button', { name: /Total solar eclipse/ }).click();
    await expect(page.getByTestId('utc')).toContainText('2026-08-12 17:4');
    await page.waitForTimeout(2300);
    await page.screenshot({ path: info.outputPath('solar-eclipse.png') });
    await page.getByRole('button', { name: /Partial lunar eclipse/ }).click();
    await expect(page.getByTestId('utc')).toContainText('2026-08-28 04:1');
    await page.waitForTimeout(2300);
    await page.screenshot({ path: info.outputPath('lunar-eclipse.png') });
    const [red = 0, , blue = 0] = await centerPixel(page);
    expect(red).toBeGreaterThan(25);
    expect(red).toBeGreaterThan(blue * 2);
    expect(red).toBeLessThan(140);
  });

  test('saves, reopens and deletes a view', async ({ page }) => {
    await destination(page, 'Jupiter').click();
    await page.getByRole('button', { name: 'Saved' }).click();
    await page.getByLabel('Name for the current view').fill('Giant');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Earth' })).toBeVisible();
    await page.getByRole('button', { name: 'Saved' }).click();
    await page.getByRole('button', { name: /^Giant/ }).click();
    await expect(destination(page, 'Jupiter')).toHaveAttribute('aria-current', 'location');
    await page.getByRole('button', { name: 'Delete Giant' }).click();
    await expect(page.getByText('to come back to it later')).toBeVisible();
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
  });

  test('reports frame statistics', async ({ page }) => {
    const readout = page.getByTestId('performance');
    await page.keyboard.press('p');
    for (const view of ['Earth', 'Map']) {
      if (view === 'Map') await page.getByRole('button', { name: 'Map', exact: true }).click();
      await page.waitForTimeout(8000);
      console.log(`Performance, ${view}: ${await readout.textContent()}`);
    }
    await expect(readout).toContainText(/\d+ draws/);
  });
});

test('changes and keeps graphics settings', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Graphics' }).click();
  const canvasWidth = () => page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.width);
  await expect(page.getByRole('button', { name: 'High', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(canvasWidth).toBe(2880);
  await page.getByRole('button', { name: 'Low', exact: true }).click();
  await expect.poll(canvasWidth).toBe(1440);
  await page.getByLabel('Atmosphere').selectOption('Off');
  await expect(page.getByText('Custom settings')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Graphics' }).click();
  await expect(page.getByLabel('Atmosphere')).toHaveValue('0');
  await expect(page.getByLabel('Resolution limit')).toHaveValue('1');
  expect(errors).toEqual([]);
});

test('says when a map cannot be loaded', async ({ page }) => {
  await page.route('**/mars-*.jpg', (route) => route.abort());
  await page.goto('/');
  await destination(page, 'Mars').click();
  await expect(page.getByText('The map of Mars could not be loaded')).toBeVisible();
});

test('copies a link that reproduces the view', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium lets a test read the clipboard');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await destination(page, 'Saturn').click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByText('Link to this view copied')).toBeVisible();
  const utc = await page.getByTestId('utc').textContent();
  const link = await page.evaluate(() => navigator.clipboard.readText());

  const other = await context.newPage();
  await other.goto(link);
  await expect(other.getByRole('heading', { name: 'Saturn' })).toBeVisible();
  await expect(other.getByTestId('utc')).toHaveText(utc ?? '');
  await expect(other.getByRole('button', { name: 'Resume' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('explains an invalid link', async ({ page }) => {
  await page.goto('/#v=1&body=krypton');
  await expect(page.getByText('That view link is not valid')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Earth' })).toBeVisible();
});

test('explains missing or damaged position data', async ({ page }) => {
  await page.route('**/*.bin', (route) => route.fulfill({ status: 503 }));
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('could not be loaded');
  await page.unroute('**/*.bin');
  await page.route('**/*.bin', (route) => route.fulfill({ body: Buffer.alloc(1_144_932) }));
  await page.getByRole('button', { name: 'Reload' }).click();
  await expect(page.getByRole('alert')).toContainText('could not be loaded');
});
