# Roadmap

Base scope and exit criteria are in [PRD section 43](PRD.md). This file sets the order, adds the Part II features ([FEATURE_BACKLOG.md](FEATURE_BACKLOG.md)) where their dependencies are met, and tracks status.

| Phase | Added from Part II | Status |
| --- | --- | --- |
| 0. Project foundation | | Complete |
| 1. Astronomical foundation (v0.1) | Event calendar, shareable views, saved views, Earth comparison | Complete |
| 2. Cinematic presentation | First historical mission, universe passport, HDR exposure, planetary rings | In progress |
| 3. Spaceflight engine (v0.2) | Lambert planner, rule-based assistant, flight recording, Science Lab, Lagrange points, light-delay read-out | In progress: arcade missions and a validated trip to the Moon are done |
| 4. Planetary exploration (v0.3) | Shareable surface positions | Not started |
| 5. Spacecraft engineering | Component health model that later drives failures | Not started |
| 6. Career and science | Emergencies, life support, interiors, crew, instruments, communication network, mysteries, replay interface | Not started |
| 7. Earth integration | Eclipse and meteor viewing locations | Not started |
| 8. Economy and infrastructure | Automation, autonomous stations, then megastructures | Not started |
| 9. Interstellar | Transit light curves, stellar classification, gravity assists, binary stars | Not started |
| 10. Galactic and deep universe | Lensing, stellar evolution | Not started |
| 11. Multiplayer | Community sharing, cooperative construction | Not started |
| 12. Production quality | | Not started |

Phase 6 is now much larger than the others. Split it into separate releases when Phase 5 ends.

## Design ahead

Later features constrain earlier work. Build these in from the start:

- **Phase 3 physics:** fixed time steps and seeded randomness, so replay (E19) and stable time acceleration are possible.
- **Phase 3 flight state:** typed, read-only query functions, so the assistant (E5) and HUD read the same values.
- **Phase 5 parts:** one data model for exterior, interior (E6), health (E7) and life support (E11).
- **Any saved data:** a version number and a migration path from the first release.
