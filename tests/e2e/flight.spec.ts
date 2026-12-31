import { expect, test, type Page } from '@playwright/test';

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/');
});
test.afterEach(() => {
  expect(errors).toEqual([]);
});

const play = (page: Page) => page.getByRole('button', { name: /^Play/ }).first().click();
const flightTime = async (page: Page) => Number(await page.getByTestId('flight-time').textContent());

test('a new player flies, pauses, crashes and tries again', async ({ page }) => {
  test.setTimeout(90_000);
  await play(page);
  await expect(page.getByRole('heading', { name: 'First flight' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => flightTime(page)).toBeGreaterThan(0.2);

  await page.keyboard.press('Escape');
  await expect(page.getByRole('region', { name: 'Paused' })).toBeVisible();
  const paused = await flightTime(page);
  await page.waitForTimeout(400);
  expect(await flightTime(page)).toBe(paused);
  await page.getByRole('button', { name: 'Continue' }).click();

  // Nose down until Earth ends the flight, with a held key that must not press "Try again".
  await page.keyboard.down('Space');
  for (let i = 0; i < 60; i++) {
    const pointer = page.getByTestId('pointer');
    if (await pointer.isHidden()) break;
    await page.keyboard.down('ArrowDown');
    await page.waitForTimeout(120);
    await page.keyboard.up('ArrowDown');
    await page.waitForTimeout(300);
  }
  const retry = page.getByRole('button', { name: 'Try again' });
  await expect(retry).toBeVisible({ timeout: 70_000 });
  await page.waitForTimeout(1200);
  await page.keyboard.up('Space');
  await expect(retry).toBeVisible();
  await retry.click();
  await expect(retry).toBeHidden();
  await expect.poll(() => flightTime(page)).toBeGreaterThan(0);
  await expect(page.getByTestId('gates')).toHaveText('0 / 8');
});

test('a mission can be won by following the marker', async ({ page }) => {
  test.setTimeout(120_000);
  await play(page);
  // Steers with the arrow keys by looking only at the marker, as a player does.
  await page.evaluate(() => {
    const down = new Set<string>();
    const hold = (code: string, on: boolean) => {
      if (on === down.has(code)) return;
      if (on) down.add(code);
      else down.delete(code);
      window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, cancelable: true }));
    };
    const steer = () => {
      requestAnimationFrame(steer);
      const marker = document.querySelector<HTMLElement>('[data-testid="pointer"]');
      if (!marker || marker.hidden) return;
      const { x = '0', y = '0', ahead } = marker.dataset;
      const slack = ahead === 'true' ? 0.05 : 0;
      // The nose points above the middle, because the camera looks down a little.
      const [right, up] = [Number(x), Number(y) - 0.24];
      hold('ArrowRight', right > slack);
      hold('ArrowLeft', right < -slack);
      hold('ArrowUp', up > slack);
      hold('ArrowDown', up < -slack);
    };
    steer();
  });
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  const result = page.getByRole('region', { name: 'Result' });
  await expect(result).toBeVisible({ timeout: 100_000 });
  await expect(page.getByRole('heading', { name: 'First flight: done' })).toBeVisible();
  await expect(page.getByTestId('gates')).toHaveText('8 / 8');

  // The time is still there after a reload, and Play now opens the list.
  await page.reload();
  await play(page);
  const first = page.getByRole('region', { name: 'Choose a mission' }).getByRole('listitem').first();
  await expect(first).toContainText(/\d+\.\d s/);
  await expect(first.getByRole('img')).not.toHaveAccessibleName('0 of 3 stars');
});

test('opens every mission, and leaves to explore', async ({ page }) => {
  await play(page);
  for (const name of ['The far side', 'Broken moon', 'Ring dive', 'Jupiter run', 'Outrun the storm']) {
    await page.getByRole('button', { name: 'All missions' }).click();
    await page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
    await expect(page.getByRole('heading', { name })).toBeVisible();
  }
  await page.getByRole('button', { name: 'All missions' }).click();
  await page.getByRole('button', { name: 'Explore instead' }).click();
  await expect(page.getByRole('heading', { name: 'Mercury' })).toBeVisible();
  await expect(page.getByRole('navigation').getByRole('button', { name: 'Earth', exact: true })).toBeVisible();
});

test('works by touch on a small screen', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await play(page);
  const start = page.getByRole('button', { name: 'Start', exact: true });
  await start.scrollIntoViewIfNeeded();
  await start.click();
  await expect.poll(() => flightTime(page)).toBeGreaterThan(0.2);
  const before = Number(await page.getByTestId('pointer').getAttribute('data-x'));
  await page.mouse.move(300, 200);
  await page.mouse.down();
  await page.mouse.move(420, 200, { steps: 4 });
  // Turning right moves the marker to the left.
  await expect.poll(async () => Number(await page.getByTestId('pointer').getAttribute('data-x'))).toBeLessThan(before - 0.2);
  await page.mouse.up();
});

test('says so when the Voyager 2 model cannot be loaded', async ({ page }) => {
  await page.route('**/voyager.glb', (route) => route.abort());
  await page.getByRole('button', { name: 'Fly with Voyager 2' }).first().click();
  await expect(page.getByText('The picture of Voyager 2 could not be loaded.')).toBeVisible();
  errors = [];
});
