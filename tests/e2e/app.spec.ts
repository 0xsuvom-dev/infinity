import { expect, test, type Page } from '@playwright/test';

const BODIES = ['Sun', 'Mercury', 'Venus', 'Earth', 'Moon', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];

const readUtc = async (page: Page): Promise<number> => {
  const text = (await page.getByTestId('utc').textContent()) ?? '';
  return Date.parse(text.replace(',', ''));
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

/** Skips the start screen and the first-minute guide. */
const explore = async (page: Page, path = '/') => {
  await page.addInitScript(() => window.localStorage.setItem('infinity.guide', 'done'));
  await page.goto(path);
  if (path === '/') await page.getByRole('button', { name: 'Explore freely' }).first().click();
  await expect(destination(page, 'Earth')).toBeVisible();
};
const openMenu = async (page: Page, item: string) => {
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('region', { name: 'Menu' }).getByRole('button', { name: item }).click();
};
const pickDate = async (page: Page, value: string) => {
  await page.getByRole('button', { name: 'Pick a date' }).click();
  await page.getByLabel('Date and time (UTC)').fill(value);
  await page.getByRole('button', { name: 'Go', exact: true }).click();
};
const moreFacts = (page: Page) => page.getByRole('button', { name: 'More facts' }).click();

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
});

test('works without the sunspot and flare record', async ({ page }) => {
  await page.route('**/data/solar/**', (route) => route.abort());
  await explore(page);
  await destination(page, 'Sun').click();
  await moreFacts(page);
  await expect(page.getByText('records could not be loaded')).toBeVisible();
  await expect(page.locator('canvas')).toBeVisible();
});

test.describe('explorer', () => {
  test.beforeEach(async ({ page }) => {
    await explore(page);
    await expect(page.locator('canvas')).toBeVisible();
  });

  test.afterEach(() => {
    expect(errors).toEqual([]);
  });

  test('plays a recorded solar flare', async ({ page }) => {
    await openMenu(page, 'Time travel');
    await destination(page, 'Sun').click();
    await moreFacts(page);
    const next = page.getByRole('button', { name: 'Next big flare' });
    const previous = page.getByRole('button', { name: 'Previous big flare' });
    await expect(next).toBeVisible();
    await pickDate(page, '2003-11-04T00:00');
    await expect(page.getByText('No strong flare now')).toBeVisible();
    await next.click();
    await expect(page.getByText('X28.0, peak 19:50 UTC')).toBeVisible();
    await expect.poll(() => readUtc(page)).toBeGreaterThanOrEqual(Date.parse('2003-11-04T19:29:00Z'));
    await previous.click();
    await expect.poll(() => readUtc(page)).toBeLessThan(Date.parse('2003-11-04T00:00:00Z'));
    await expect(page.getByText(/^X\d.*peak/)).toBeVisible();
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
    await expect(page.getByRole('search').getByRole('listitem')).toHaveCount(1);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Neptune' })).toBeVisible();
    // Letters typed in the finder must not trigger shortcuts.
    await expect(page.getByTestId('utc')).toBeHidden();
    await page.keyboard.press('/');
    await page.keyboard.type('xyz');
    await expect(page.getByText('No match')).toBeVisible();
  });

  test('pauses, accelerates and returns to now', async ({ page }) => {
    await expect(page.getByTestId('utc')).toBeHidden();
    await openMenu(page, 'Time travel');
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.waitForTimeout(200);
    const pausedAt = await readUtc(page);
    await page.waitForTimeout(1200);
    expect(await readUtc(page)).toBe(pausedAt);

    await page.getByRole('button', { name: 'Resume' }).click();
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Faster' }).click();
    await expect(page.getByText('1 day every second')).toBeVisible();
    await page.waitForTimeout(1500);
    expect((await readUtc(page)) - pausedAt).toBeGreaterThan(86_400_000 / 2);

    await page.getByRole('button', { name: 'Back to now' }).click();
    await expect(page.getByTestId('utc')).toBeHidden();
    await openMenu(page, 'Time travel');
    await expect.poll(async () => Math.abs((await readUtc(page)) - Date.now())).toBeLessThan(3000);
  });

  test('sets a date and stops at the end of coverage', async ({ page }) => {
    await openMenu(page, 'Time travel');
    await pickDate(page, '2049-12-31T23:59');
    await expect(page.getByTestId('utc')).toHaveText('31 Dec 2049, 23:59:00 UTC');
    await page.getByRole('button', { name: 'Resume' }).click();
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Faster' }).click();
    await expect(page.getByText('only covers 1950 to 2050')).toBeVisible();
    await expect(page.getByTestId('utc')).toHaveText('1 Jan 2050, 00:00:00 UTC');
  });

  test('switches to the map and back', async ({ page }, info) => {
    await destination(page, 'Mars').click();
    await openMenu(page, 'Map');
    await expect(page.getByText('not to scale')).toBeVisible();
    await page.waitForTimeout(2800);
    await page.screenshot({ path: info.outputPath('map.png') });
    await destination(page, 'Earth').click();
    await page.waitForTimeout(2300);
    await page.screenshot({ path: info.outputPath('map-earth.png') });
    await page.getByRole('button', { name: 'Leave the map' }).click();
    await expect(page.getByText('not to scale')).toBeHidden();
  });

  test('goes to eclipses from the calendar', async ({ page }, info) => {
    await openMenu(page, 'Time travel');
    await pickDate(page, '2026-06-01T00:00');
    await openMenu(page, 'Eclipses and events');
    await page.screenshot({ path: info.outputPath('events.png') });
    await page.getByRole('button', { name: /Total solar eclipse/ }).click();
    await expect(page.getByTestId('utc')).toContainText('12 Aug 2026, 17:4');
    await page.waitForTimeout(2300);
    await page.screenshot({ path: info.outputPath('solar-eclipse.png') });
    await page.getByRole('button', { name: /Partial lunar eclipse/ }).click();
    await expect(page.getByTestId('utc')).toContainText('28 Aug 2026, 04:1');
    await page.waitForTimeout(2300);
    await page.screenshot({ path: info.outputPath('lunar-eclipse.png') });
    const [red = 0, , blue = 0] = await centerPixel(page);
    expect(red).toBeGreaterThan(25);
    expect(red).toBeGreaterThan(blue * 2);
    expect(red).toBeLessThan(140);
  });

  test('saves, reopens and deletes a view', async ({ page }) => {
    await destination(page, 'Jupiter').click();
    await openMenu(page, 'Saved views');
    await page.getByLabel('Name for the current view').fill('Giant');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.reload();
    await page.getByRole('button', { name: 'Explore freely' }).first().click();
    await openMenu(page, 'Saved views');
    await page.getByRole('button', { name: /^Giant/ }).click();
    await expect(destination(page, 'Jupiter')).toHaveAttribute('aria-current', 'location');
    await page.getByRole('button', { name: 'Delete Giant' }).click();
    await expect(page.getByText('to come back to it later')).toBeVisible();
  });

  test('orbits by dragging and zooms with wheel and keyboard', async ({ page }, info) => {
    await moreFacts(page);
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
      if (view === 'Map') await openMenu(page, 'Map');
      await page.waitForTimeout(8000);
      console.log(`Performance, ${view}: ${await readout.textContent()}`);
    }
    await expect(readout).toContainText(/\d+ draws/);
  });
});

test('changes and keeps graphics settings', async ({ page }) => {
  await explore(page);
  await openMenu(page, 'Picture quality');
  const canvasWidth = () => page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.width);
  await expect(page.getByRole('button', { name: 'High', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(canvasWidth).toBe(2880);
  await page.getByRole('button', { name: 'Low', exact: true }).click();
  await expect.poll(canvasWidth).toBe(1440);
  await page.getByLabel('Atmosphere').selectOption('Off');
  await expect(page.getByText('Custom settings')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Explore freely' }).first().click();
  await openMenu(page, 'Picture quality');
  await expect(page.getByLabel('Atmosphere')).toHaveValue('0');
  await expect(page.getByLabel('Resolution limit')).toHaveValue('1');
  expect(errors).toEqual([]);
});

test('says when a map cannot be loaded', async ({ page }) => {
  await page.route('**/mars-*.jpg', (route) => route.abort());
  await explore(page);
  await destination(page, 'Mars').click();
  await expect(page.getByText('The map of Mars could not be loaded')).toBeVisible();
});

test('copies a link that reproduces the view', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium lets a test read the clipboard');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await explore(page);
  await destination(page, 'Saturn').click();
  await openMenu(page, 'Time travel');
  await page.getByRole('button', { name: 'Pause' }).click();
  await openMenu(page, 'Copy a link');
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
  await expect(page.getByRole('alert').first()).toContainText('could not be loaded');
  await page.unroute('**/*.bin');
  await page.route('**/*.bin', (route) => route.fulfill({ body: Buffer.alloc(1_144_932) }));
  await page.getByRole('button', { name: 'Reload' }).click();
  await expect(page.getByRole('alert').first()).toContainText('could not be loaded');
});

test('flies with Voyager 2', async ({ page }, info) => {
  await explore(page);
  await openMenu(page, 'Voyager 2');
  const panel = page.getByRole('region', { name: 'Missions' });
  await panel.getByRole('button', { name: /^Jupiter/ }).click();
  await expect(page.getByTestId('utc')).toHaveText('9 Jul 1979, 20:29:00 UTC');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: info.outputPath('voyager-jupiter.png') });

  await panel.getByRole('button', { name: 'Play the 5-minute tour' }).click();
  await expect(page.locator('.caption')).toContainText('Launch');
  const [start, later] = [Date.UTC(1977, 7, 20, 15, 43), Date.UTC(1978, 0, 1)];
  await expect.poll(async () => {
    const now = await readUtc(page);
    return now > start && now < later;
  }).toBe(true);
  await expect(panel).toBeHidden();
  await page.getByRole('button', { name: 'Stop the tour' }).click();
  await expect(page.locator('.caption')).toBeHidden();

  await openMenu(page, 'Voyager 2');
  await panel.getByRole('button', { name: 'Close up' }).click();
  await panel.getByText('Details and sources').click();
  await expect(panel.getByRole('link', { name: /^Source for/ })).toHaveCount(7);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await moreFacts(page);
  await page.getByText('Details', { exact: true }).click();
  await expect(page.getByRole('region', { name: 'Voyager 2 information' })).toContainText('721.9 kg');
  expect(errors).toEqual([]);
});

test('opens a link to Voyager 2 and leaves it before launch', async ({ page }) => {
  await page.goto('/#v=1&data=x&body=voyager-2&t=1989-08-25T02:00:00.000Z&yaw=1&pitch=0.2&km=0.02&scale=true');
  await expect(page.getByRole('heading', { name: 'Voyager 2' })).toBeVisible();
  await expect(page.getByTestId('utc')).toHaveText('25 Aug 1989, 02:00:00 UTC');
  await pickDate(page, '1970-01-01T00:00');
  await expect(page.getByText('launched on 20 August 1977')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Earth' })).toBeVisible();
});

test('says when the Voyager 2 path cannot be loaded', async ({ page }) => {
  await page.route('**/data/missions/**', (route) => route.abort());
  await explore(page);
  await openMenu(page, 'Voyager 2');
  await expect(page.getByText('The path could not be loaded.')).toBeVisible();
  await page.unroute('**/data/missions/**');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: 'Play the 5-minute tour' })).toBeVisible();
});

test('starts with clear choices and guides the first minute', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Fly with Voyager 2' }).first()).toBeVisible();
  await expect(page.getByRole('navigation')).toBeHidden();
  await page.getByRole('button', { name: 'Explore freely' }).first().click();
  const guide = page.getByRole('region', { name: 'Guide' });
  await expect(guide).toContainText('Drag to look around');
  // Doing something else does not skip ahead.
  await page.mouse.move(720, 400);
  await page.mouse.wheel(0, 200);
  await expect(guide).toContainText('Drag to look around');
  await page.mouse.down();
  await page.mouse.move(860, 420, { steps: 6 });
  await page.mouse.up();
  await expect(guide).toContainText('Scroll to zoom');
  await page.mouse.wheel(0, 200);
  await expect(guide).toContainText('Pick a planet');
  await destination(page, 'Saturn').click();
  await guide.getByRole('button', { name: 'Got it' }).click();
  await expect(guide).toBeHidden();

  await openMenu(page, 'Start screen');
  await page.getByRole('button', { name: 'Explore freely' }).first().click();
  await expect(guide).toBeHidden();
  await openMenu(page, 'How to move');
  await expect(guide).toContainText('Drag to look around');
  expect(errors).toEqual([]);
});

test('starts the tour from the start screen, or says why not', async ({ page }) => {
  await page.route('**/data/missions/**', (route) => route.abort());
  await page.goto('/');
  await page.getByRole('button', { name: 'Fly with Voyager 2' }).first().click();
  await expect(page.getByRole('alert').first()).toContainText('could not be loaded');
  await page.unroute('**/data/missions/**');
  await page.getByRole('button', { name: 'Fly with Voyager 2' }).first().click();
  await expect(page.locator('.caption')).toContainText('Launch');
  await expect(page.getByRole('navigation')).toBeHidden();
});

test('collects stamps in the passport and keeps them', async ({ page }, info) => {
  await explore(page);
  await expect(page.getByText(/^New stamps?: .*Earth/)).toBeVisible();
  await destination(page, 'Saturn').click();
  await expect(page.getByText(/^New stamps?: .*Saturn/)).toBeVisible({ timeout: 10_000 });
  await page.screenshot({ path: info.outputPath('stamp-notice.png') });
  await page.getByRole('button', { name: /^Passport/ }).click();
  const passport = page.getByRole('region', { name: 'Passport' });
  await expect(passport).toContainText('2 of 22 stamps');

  await passport.getByRole('button', { name: 'Lunar eclipse, not stamped yet' }).click();
  await expect(passport).toContainText('See Earth’s shadow fall on the Moon.');
  await passport.getByRole('button', { name: 'Take me there' }).click();
  await expect(page.getByText(/^New stamps?: .*Lunar eclipse/)).toBeVisible({ timeout: 15_000 });

  await page.reload();
  await page.getByRole('button', { name: 'Explore freely' }).first().click();
  await page.getByRole('button', { name: /^Passport/ }).click();
  await expect(passport.getByRole('button', { name: 'Lunar eclipse, stamped' })).toBeVisible();
  await passport.getByRole('button', { name: 'City lights, not stamped yet' }).click();
  await expect(passport).toContainText('find yourself');
  await passport.getByRole('button', { name: 'Uranus flyby, not stamped yet' }).click();
  await passport.getByRole('button', { name: 'Take me there' }).click();
  await expect(page.getByText(/^New stamps?: .*Uranus flyby/)).toBeVisible({ timeout: 15_000 });
  expect(errors).toEqual([]);
});

test('scrolls from Earth out to the whole Solar System', async ({ page }, info) => {
  await page.goto('/');
  const start = page.getByRole('region', { name: 'Start' });
  const scrollTo = async (stop: number, name: string) => {
    await start.evaluate((e, part) => e.scrollTo(0, (e.scrollHeight - e.clientHeight) * part), stop / 5);
    await expect(start).toHaveAttribute('data-stop', name, { timeout: 15_000 });
  };
  // The page has focus, so the keyboard scrolls it.
  await expect(start).toBeFocused();
  await page.keyboard.press('PageDown');
  // Page Down covers half the way. The page finishes it, so scrolling never ends between texts.
  await expect
    .poll(() => start.evaluate((e) => (e.scrollTop / (e.scrollHeight - e.clientHeight)) * 5))
    .toBeCloseTo(1, 2);
  await expect(page.getByRole('heading', { name: 'This is Earth right now' })).toBeVisible();

  await scrollTo(2, 'moon');
  await expect(page.getByText(/^You are 1,[23]\d\d,\d00 km from Earth$/)).toBeVisible({ timeout: 10_000 });
  await scrollTo(4, 'planets');
  await expect(page.getByText(/^You are 1[23]\.\d+ billion km from Earth$/)).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('.label-name', { hasText: 'Neptune' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('journey-planets.png') });

  await scrollTo(5, 'saturn');
  await start.getByRole('button', { name: 'Explore freely' }).click();
  await expect(destination(page, 'Saturn')).toHaveAttribute('aria-current', /.+/);

  await openMenu(page, 'Start screen');
  await scrollTo(3, 'sun');
  await page.getByRole('button', { name: 'Skip to the game' }).click();
  await expect(destination(page, 'Earth')).toHaveAttribute('aria-current', /.+/);
  expect(errors).toEqual([]);
});

test('shows every stop even when one swipe scrolls to the end', async ({ page }) => {
  await page.goto('/');
  const start = page.getByRole('region', { name: 'Start' });
  await start.evaluate((e) => e.scrollTo(0, e.scrollHeight));
  for (const stop of ['earth', 'moon', 'sun', 'planets', 'saturn']) {
    await expect(start).toHaveAttribute('data-stop', stop);
  }
  await expect(page.getByRole('button', { name: 'Explore freely' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('cuts between views instead of flying when motion is reduced', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const start = page.getByRole('region', { name: 'Start' });
  await start.evaluate((e) => e.scrollTo(0, ((e.scrollHeight - e.clientHeight) * 1.7) / 5));
  await expect(page.getByText(/^You are 1,[23]\d\d,\d00 km from Earth$/)).toBeVisible({ timeout: 1500 });
  expect(errors).toEqual([]);
});
