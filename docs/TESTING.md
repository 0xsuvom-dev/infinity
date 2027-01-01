# Testing

`npm run check` runs everything.

| Suite | Location | Covers |
| --- | --- | --- |
| Unit (Vitest) | `tests/unit` | Positions, velocities and rotation against Horizons, events against NASA and USNO, time scales, orbits, axial tilts, map scale, camera, view links, saved views, formatting, exposure, graphics settings, ring profile, texture checksums, solar record, flare timing, spot layout, Voyager 2 path against Horizons, flyby times, tour, guide steps, what earns each stamp, passport storage, telescope view, scroll sequence, plain wording against the data, flight physics, crashes, near misses, points, upgrades, unlocks, progress storage and its migration, armour, recordings against the real path, their storage, replays, and every mission, normal and hard, flown to the end by a perfect and by a slow automatic pilot; the Moon trip's gravity against the real path of Artemis II, and every way to win or lose that trip |
| Browser (Playwright) | `tests/e2e` | Every body, finder, time controls, date limits, map, eclipses, saving, link sharing, invalid links, missing or damaged data, graphics settings, missing maps, playing a flare, missing solar record, Voyager 2 views, tour, link and failed download, start screen, scroll sequence with and without motion, first-minute guide, collecting stamps and keeping them after a reload, performance read-out, missions: start, pause, crash, retry, winning with arrow keys, saved times, closed missions, buying upgrades, paint, a hard mission, replays of a win and a crash, the race offer and touch steering, and the Moon trip from plan to orbit. Unexpected console errors fail the test |

Reference data is in `tests/fixtures`. The data pipeline never reads it, so the checks are independent of it. Browser tests run against the production build and save screenshots in `test-results/`.

`npm run check` uses the installed Chrome. `npm run test:browsers` runs the same tests in Firefox and WebKit, after `npx playwright install firefox webkit` once. WebKit is Safari's engine, not Safari itself.

## Latest result: 2027-01-01, trip to the Moon

246 unit tests and 34 Chrome tests pass, with lint, type check and production build. In WebKit 33 pass, over a full run and a repeat of the flight tests after a fix, and one is skipped, because only Chromium lets a test read the clipboard. The Moon trip was reviewed by eye at 1440 x 900, 1100 x 700 and 844 x 390. Every body, both eclipse types, the map and close-ups of Earth and Saturn, the whole Voyager 2 tour, the passport, the scroll sequence, a transit of Mercury, all six missions, the ship screen and its paints were reviewed by eye. Missions run at 60 fps on the development Mac at Retina resolution.

Set `TUNE=1` when running `flight.test.ts` to print the time and shield of each automatic flight, for setting star times.

Not covered: how missions feel to a person, whether sounds are pleasant, Firefox (its test build does not start on this Mac), Safari itself, Edge, graphics context loss, long sessions, screen readers.

## Version 0.1.0

58 unit tests and 12 browser tests pass, with lint, type check and production build. Screenshots of the map, both eclipse types, the calendar, Saturn and the Earth-Moon view were reviewed.

Not covered: Safari, Firefox and Edge; graphics context loss; long sessions; screen readers.
