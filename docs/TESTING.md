# Testing

`npm run check` runs everything.

| Suite | Location | Covers |
| --- | --- | --- |
| Unit (Vitest) | `tests/unit` | Positions, velocities and rotation against Horizons, events against NASA and USNO, time scales, orbits, axial tilts, map scale, camera, view links, saved views, formatting, exposure, graphics settings, ring profile, texture checksums, solar record, flare timing, spot layout, Voyager 2 path against Horizons, flyby times, tour, guide steps, what earns each stamp, passport storage, telescope view, plain wording against the data |
| Browser (Playwright) | `tests/e2e` | Every body, finder, time controls, date limits, map, eclipses, saving, link sharing, invalid links, missing or damaged data, graphics settings, missing maps, playing a flare, missing solar record, Voyager 2 views, tour, link and failed download, start screen, first-minute guide, collecting stamps and keeping them after a reload, performance read-out. Unexpected console errors fail the test |

Reference data is in `tests/fixtures`. The data pipeline never reads it, so the checks are independent of it. Browser tests run against the production build and save screenshots in `test-results/`.

`npm run check` uses the installed Chrome. `npm run test:browsers` runs the same tests in Firefox and WebKit, after `npx playwright install firefox webkit` once. WebKit is Safari's engine, not Safari itself.

## Latest result: 2026-12-31, Phase 2 with the passport

142 unit tests and 22 Chrome tests pass, with lint, type check and production build. In WebKit 21 pass and one is skipped, because only Chromium lets a test read the clipboard. Every body, both eclipse types, the map and close-ups of Earth and Saturn, the whole Voyager 2 tour, the passport and a transit of Mercury were reviewed by eye.

Not covered: Firefox (its test build does not start on this Mac), Safari itself, Edge, graphics context loss, long sessions, screen readers.

## Version 0.1.0

58 unit tests and 12 browser tests pass, with lint, type check and production build. Screenshots of the map, both eclipse types, the calendar, Saturn and the Earth-Moon view were reviewed.

Not covered: Safari, Firefox and Edge; graphics context loss; long sessions; screen readers.
