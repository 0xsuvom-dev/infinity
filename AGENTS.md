# INFINITY: development instructions

Browser-based universe exploration game. [docs/PRD.md](docs/PRD.md) is the primary specification; other documents expand it and must not contradict it.

## Start of session

1. Read [docs/PROGRESS.md](docs/PROGRESS.md) for the active phase and next step.
2. Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), then the PRD sections and [backlog](docs/FEATURE_BACKLOG.md) entry for the feature at hand.
3. State a short plan, then implement the next milestone only.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run check` | Lint, unit tests, type check, production build and browser tests. Run before calling work done |
| `npm test` | Unit tests only |
| `npm run test:browsers` | Browser tests in Firefox and WebKit |

## Rules

- Authoritative positions are double-precision `Vec3` in km, heliocentric ecliptic J2000. Convert only through `toRenderSpace`. Never store or save render coordinates.
- `simulation.states` is physical; `simulation.display` is for drawing only. Never calculate or show a value from `display`.
- Files in `src/engines/astronomy/data`, `src/engines/rendering/data`, `leapSeconds.json` and `public/data` are generated. Change the pipeline in `tools/`, not the output.
- Engines in `src/engines` stay free of React, except `rendering`. Keep maths in pure functions with unit tests.
- Per-frame state lives in `simulation`, not in React state or the Zustand store.
- Never pass an unclamped frame delta to a simulation step.
- Never fabricate scientific values. Record every constant and dataset in [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md), and validate against an independent reference.
- Label placeholders, approximations, exaggerated scale and procedural content in the interface.
- Record every external asset and its licence in [docs/ASSETS.md](docs/ASSETS.md) when adding it.
- Pin exact dependency versions and check peer ranges before upgrading.
- Create folders, modules and documents when they are first needed, not before.
- Ask before destructive operations. Do not start multiplayer or monetization work early (PRD sections 36 and 47).

## Definition of done

PRD section 52. In short: works in the browser, `npm run check` passes, no console errors, visuals and performance reviewed, documents updated, limitations recorded in [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md).
