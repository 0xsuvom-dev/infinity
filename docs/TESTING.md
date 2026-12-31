# Testing

`npm run check` runs everything.

| Suite | Location | Covers |
| --- | --- | --- |
| Unit (Vitest) | `tests/unit` | Kepler solver, positions against JPL Horizons, time conversion and limits, render precision, camera, frame statistics, seeded random |
| Browser (Playwright, Chrome) | `tests/e2e` | Startup, visiting each body, time controls, drag, wheel and keyboard, performance readout. Any console error fails the test |

Browser tests run against the production build and save screenshots in `test-results/` for visual review.

## Latest result: 2026-12-31

29 unit tests and 4 browser tests pass. Lint, type check and production build pass. Screenshots of each body and of the Earth-Moon system were reviewed.

Not covered: Safari, Firefox and Edge; graphics context loss; long sessions; the date-limit message.
