# Progress

**Active phase:** 2, Cinematic presentation. The visual core is built; Voyager 2 and the landing page are next.

## Phase 2 so far (2026-12-31)

- HDR output, exposure that meters for the body in focus, and glare around the Sun
- Surface maps for Mercury, Earth, the Moon, Mars, Jupiter and Saturn, turned to their true longitude
- Atmospheres for Earth, Venus and Mars; Earth's clouds, city lights and sun glint
- Saturn's rings from Voyager 2 measurements, with shadows both ways
- Graphics presets and custom settings
- Tests in WebKit, Safari's engine. Firefox is still untested ([known issues](KNOWN_ISSUES.md))

## Phase 1: complete (2026-12-31), version 0.1.0

Exit criterion met: the Solar System can be explored with reliable, date-dependent positions. The PRD v0.1 scope is built.

- Data pipeline from NASA/JPL kernels, with manifest, checksum and independent validation
- Ten bodies with metadata, finder, orbits, true scale and labelled map
- Leap seconds, date entry, supported range enforced
- From Part II: event calendar, shareable links, saved views, Earth comparison

Not done from PERF-007: only Chrome was tested in this phase.

## Phase 0: complete (2026-12-31)

Application, architecture, tests, documentation and performance baseline.

## Next

1. Voyager 2 as the first historical mission.
2. Landing page and scroll sequence.
3. Universe passport.
4. Firefox and real Safari tests.

## Documents not yet created

From PRD section 49: shaders and materials, animation, motion design, art direction. From E25: the nine subject documents ([decision 13](DECISIONS.md)).
