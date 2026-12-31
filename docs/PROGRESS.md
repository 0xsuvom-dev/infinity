# Progress

**Active phase:** 1, Astronomical foundation. Not started.

## Phase 0: complete (2026-12-31)

Exit criteria met: the application runs, tests pass, the production build succeeds.

- React, TypeScript, Vite, Three.js and React Three Fiber application
- Sun, Earth and Moon at true scale, with date-dependent approximate positions checked against JPL Horizons
- Camera-relative rendering, orbit camera, travel between bodies
- Time controls from real time to 10 days per second
- Unit tests, browser tests, performance readout and baseline

## Next: Phase 1

1. Offline Python pipeline: JPL vectors for the Sun, eight planets and Moon, packed into a versioned file with a manifest (AST-006).
2. Interpolation in the browser, validated at epochs not used to build the file (AST-001).
3. Leap-second table and custom date entry (AST-002).
4. Remaining seven planets with full metadata, search and selection.
5. Labelled map-scale mode (AST-003).

## Documents not yet created

The PRD section 49 files for game design, visual engineering, shaders, animation, motion design and art direction will be written when their work starts. Most belong to Phase 2.
