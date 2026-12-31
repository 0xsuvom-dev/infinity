# Testing

`npm run check` runs everything.

| Suite | Location | Covers |
| --- | --- | --- |
| Unit (Vitest) | `tests/unit` | Positions and velocities against Horizons, events against NASA and USNO, time scales, orbits, axial tilts, map scale, camera, view links, saved views, formatting |
| Browser (Playwright, Chrome) | `tests/e2e` | Every body, finder, time controls, date limits, map, eclipses, saving, link sharing, invalid links, missing or damaged data, performance read-out. Unexpected console errors fail the test |

Reference data is in `tests/fixtures`. The data pipeline never reads it, so the checks are independent of it. Browser tests run against the production build and save screenshots in `test-results/`.

## Latest result: 2026-12-31, version 0.1.0

58 unit tests and 12 browser tests pass, with lint, type check and production build. Screenshots of the map, both eclipse types, the calendar, Saturn and the Earth-Moon view were reviewed.

Not covered: Safari, Firefox and Edge; graphics context loss; long sessions; screen readers.
