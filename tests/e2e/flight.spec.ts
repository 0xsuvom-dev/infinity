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
/** Starts again with this progress saved. */
const withProgress = async (page: Page, progress: object) => {
  await page.evaluate((value) => {
    window.localStorage.setItem('infinity.flights', JSON.stringify({ version: 2, ...value }));
  }, progress);
  // WebKit reports downloads that a reload cuts off as errors.
  await page.waitForLoadState('networkidle');
  await page.reload();
};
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
  // The clock is redrawn once more after the pause.
  await page.waitForTimeout(200);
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
  await expect(page.getByText(/^\+\d{3} points$/)).toBeVisible();
  await expect(page.getByRole('list', { name: 'New' })).toContainText('Mission: The far side');

  await page.getByRole('button', { name: 'Watch replay' }).click();
  await expect(page.getByText('Replay', { exact: true })).toBeVisible();
  await expect(result).toBeHidden();
  await expect.poll(() => flightTime(page)).toBeGreaterThan(0.5);
  await page.getByRole('button', { name: 'Skip replay' }).click();
  await expect(result).toBeVisible();
  await expect(page.getByTestId('gates')).toHaveText('8 / 8');

  // The time is still there after a reload, and Play now opens the list.
  await page.reload();
  await play(page);
  const first = page.getByRole('region', { name: 'Choose a mission' }).getByRole('listitem').first();
  await expect(first).toContainText(/\d+\.\d s/);
  await expect(first.getByRole('img').first()).not.toHaveAccessibleName('0 of 3 stars');

  // The next attempt races against this one, unless the player wants to be alone.
  await first.getByRole('button').first().click();
  await expect(page.getByText(/Race the blue ship: your flight of \d+\.\d s/)).toBeVisible();
  await page.getByRole('button', { name: 'Fly alone' }).click();
  await expect(page.getByText('You fly alone.')).toBeVisible();
});

test('opens every mission, and leaves to explore', async ({ page }) => {
  await withProgress(page, { best: { 'first-flight': 30, 'far-side': 30, 'broken-moon': 30 } });
  await play(page);
  await page.getByRole('button', { name: /^First flight/ }).first().click();
  for (const name of ['The far side', 'Broken moon', 'Ring dive', 'Jupiter run', 'Outrun the storm']) {
    await page.getByRole('button', { name: 'All missions' }).click();
    await page.getByRole('button', { name: new RegExp(`^${name}`) }).first().click();
    await expect(page.getByRole('heading', { name })).toBeVisible();
  }
  await page.getByRole('button', { name: 'All missions' }).click();
  await page.getByRole('button', { name: 'Explore instead' }).click();
  await expect(page.getByRole('heading', { name: 'Mercury' })).toBeVisible();
  await expect(page.getByRole('navigation').getByRole('button', { name: 'Earth', exact: true })).toBeVisible();
});

test('a new player finds later missions closed', async ({ page }) => {
  await play(page);
  await page.getByRole('button', { name: 'All missions' }).click();
  await expect(page.getByRole('button', { name: /^First flight/ })).toBeEnabled();
  await expect(page.getByRole('button', { name: /^The far side/ })).toBeDisabled();
  await expect(page.getByText('Opens with 1 star', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Your ship/ }).click();
  await expect(page.getByTestId('points')).toHaveText('0');
  await expect(page.getByRole('button', { name: 'Buy Engine for 200 points' })).toBeDisabled();
  await expect(page.getByRole('button', { name: /^Night/ })).toBeDisabled();
});

test('buys upgrades, paints the ship and flies a hard mission', async ({ page }) => {
  test.setTimeout(100_000);
  await withProgress(page, { best: { 'first-flight': 30, 'broken-moon': 30 }, earned: 900 });
  await play(page);
  await page.getByRole('button', { name: /^Your ship/ }).click();
  await page.getByRole('button', { name: 'Buy Armour for 200 points' }).click();
  await page.getByRole('button', { name: 'Buy Armour for 600 points' }).click();
  await expect(page.getByTestId('points')).toHaveText('100');
  await expect(page.getByRole('img', { name: 'Level 2 of 3' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Buy Engine for 200 points' })).toBeDisabled();
  await page.getByRole('button', { name: /^Night/ }).click();

  await page.waitForLoadState('networkidle');
  await page.reload();
  await play(page);
  await page.getByRole('button', { name: /^Your ship/ }).click();
  await expect(page.getByTestId('points')).toHaveText('100');
  await expect(page.getByRole('button', { name: /^Night/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('region', { name: 'Your ship' }).getByRole('button', { name: 'Missions' }).click();

  await page.getByRole('button', { name: 'Broken moon, hard' }).click();
  await expect(page.getByRole('heading', { name: 'Broken moon, hard' })).toBeVisible();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByText('■■')).toBeVisible();
  // Armour does not help against the ground, and a crash still pays.
  await page.keyboard.down('ArrowDown');
  await expect.poll(() => flightTime(page), { timeout: 30_000 }).toBeGreaterThan(1);
  await expect(page.getByRole('region', { name: 'Result' })).toBeVisible({ timeout: 65_000 });
  await page.keyboard.up('ArrowDown');
  await expect(page.getByText(/^\+\d+ points$/)).toBeVisible();
  // A crash can be watched again, and Escape goes back.
  await page.getByRole('button', { name: 'Watch replay' }).click();
  await expect(page.getByText('Replay', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('region', { name: 'Result' })).toBeVisible();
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

const toTheMoon = async (page: Page) => {
  await play(page);
  await page.getByRole('button', { name: 'All missions' }).click();
  await page.getByRole('button', { name: /^To the Moon/ }).click();
  await expect(page.getByRole('form', { name: 'Plan your trip' })).toBeVisible();
};

test('plans a trip to the Moon, brakes into orbit and keeps the stars', async ({ page }, info) => {
  test.setTimeout(150_000);
  await toTheMoon(page);
  const forecast = page.getByRole('status');
  await expect(forecast).toContainText('Too weak');
  await page.getByLabel('How hard to push', { exact: true }).fill('3.15');
  await page.getByLabel('Where to start', { exact: true }).fill('46');
  await expect(forecast).toContainText('You hit the Moon');
  await page.getByLabel('Where to start', { exact: true }).fill('47.4');
  await page.getByRole('button', { name: 'Where to start: a little more' }).click();
  await expect(forecast).toContainText('Good to go');
  await page.screenshot({ path: info.outputPath('moon-plan.png') });
  await page.getByRole('button', { name: 'Go', exact: true }).click();

  await expect(forecast).toContainText('Hold Space', { timeout: 100_000 });
  await page.keyboard.down('Space');
  await expect(forecast).toContainText('Let go', { timeout: 30_000 });
  await page.keyboard.up('Space');
  const result = page.getByRole('region', { name: 'Result' });
  await expect(result).toContainText('You are in orbit around the Moon');
  await expect(result).toContainText('3.8 days');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: info.outputPath('moon-orbit.png') });

  await page.waitForLoadState('networkidle');
  await page.reload();
  await play(page);
  await expect(page.getByRole('heading', { name: /^Missions/ })).toContainText('/39');
  await expect(page.getByRole('button', { name: /^To the Moon.*[123] of 3 stars/ })).toBeVisible();
});

test('goes back to the same plan, and leaves the trip', async ({ page }) => {
  await toTheMoon(page);
  await page.getByLabel('How hard to push', { exact: true }).fill('3.2');
  await page.getByRole('button', { name: 'Go anyway' }).click();
  await expect(page.getByText('Day 1')).toBeVisible();
  await page.keyboard.press('r');
  await expect(page.getByLabel('How hard to push', { exact: true })).toHaveValue('3.2');
  await page.getByRole('button', { name: 'All missions' }).click();
  await page.getByRole('button', { name: /^First flight/ }).first().click();
  await expect(page.getByRole('heading', { name: 'First flight' })).toBeVisible();
});
