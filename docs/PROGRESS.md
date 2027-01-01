# Progress

**Active phase:** 3, Spaceflight. Six arcade missions and a real trip to the Moon are playable. Phase 2 lacks only its trial with new players.

## Phase 3 so far (2026-12-31)

- A ship to fly, with real gravity from every body, steering, boost, brake, crashes and instant retry
- Six missions with time limits, stars and saved best times, each with a hard version
- Points for every flight, four ship upgrades, five paints, and missions that open with stars
- Every flight is recorded: race your best one as a ghost ship, and watch any flight or crash again
- Sound made in the browser
- To the Moon (2027-01-01): plan a path from Earth orbit, coast for days, and brake by hand into Moon orbit. The physics is checked against the recorded flight of Artemis II

Phase 3's exit criterion, a player-controlled and validated orbital trip, is met by To the Moon. Still missing from the phase: fuel mass, attitude dynamics, and planning for other destinations.

## Phase 2 so far (2026-12-31)

- HDR output, exposure that meters for the body in focus, and glare around the Sun
- Surface maps for Mercury, Earth, the Moon, Mars, Jupiter and Saturn, turned to their true longitude
- Atmospheres for Earth, Venus and Mars; Earth's clouds, city lights and sun glint
- Saturn's rings from Voyager 2 measurements, with shadows both ways
- A blazing Sun with recorded sunspots and flares
- Voyager 2: NASA's 3D model with physically based materials, real path, tour, sourced timeline and camera views
- Start screen, clear view with one menu, first-minute hints and plain wording
- Scroll sequence on the start screen, from Earth to the whole Solar System and Saturn
- Universe passport with 22 stamps, and a telescope view for transits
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

1. Let 3 to 5 people play the missions and the Moon trip without help. Note where they crash, what they repeat and when they stop, then adjust difficulty, prices and the stars that open each mission.
2. Tune the feel of steering and boost from that.
3. Firefox and real Safari tests.

## Documents not yet created

From PRD section 49: shaders and materials, animation, motion design, art direction. From E25: the nine subject documents ([decision 13](DECISIONS.md)).
