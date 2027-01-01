# Architecture

## Layers

| Layer | Location | Notes |
| --- | --- | --- |
| Astronomical simulation | `src/engines/astronomy`, `time`, `universe` | Double precision, no React or three.js |
| Missions | `src/engines/missions` | Trajectories, historical record, tour timing. No React or three.js |
| Flight | `src/engines/flight` | Piloted ship, courses, chase camera, best times. No React or three.js |
| Sound | `src/engines/audio` | Web Audio, no recordings |
| Camera | `src/engines/camera` | Pure functions over a plain state object |
| Coordinates | `src/engines/coordinates` | `Vec3`, render space, map scale |
| Rendering | `src/engines/rendering` | React Three Fiber |
| Interface | `src/components`, `src/app`, `src/stores` | React DOM and Zustand |
| Data pipeline | `tools/astronomy`, `tools/validation`, `tools/textures`, `tools/solar`, `tools/missions`, `tools/models` | Offline Python, standard library only; textures and models also need ffmpeg |
| Near-field physics | Not built | Phase 4 (Rapier) |

## Startup

`App` downloads the ephemeris, checks its length and SHA-256, and calls `startSimulation`. Components that read `simulation` mount only after that. A failed download or checksum shows an error with a reload button.

The sunspot and flare record loads after that, into `simulation.solar`. Without it the Sun is drawn plain and its panel says so.

## Frame

`SolarScene` runs one `useFrame` callback at priority -1:

1. `stepSimulation` advances time (delta clamped to 0.25 s), evaluates body states, builds the display, and updates the camera.
2. Exposure adapts. Meshes, orientation and the sunlight uniforms shared by each body's surface, air and rings are updated.
3. DOM labels are positioned.

`Orbits` then updates its lines at priority 0, and React Three Fiber renders. The priority matters: child effects register before their parent's, so equal priorities would draw orbits one frame late.

`simulation` is a mutable object outside React. The store holds only interface state. `screen` is `start`, `explore` or `flight`; a shared link skips the start screen. `live` is true while time follows the real clock, and the time controls show only when it is false. `panel` is null when the view is clear. Components that show live values poll `simulation` at 10 Hz and write text directly to the DOM.

## Physical and display state

- `simulation.states` holds physical positions and velocities. All read-outs, events and calculations use it.
- `simulation.display` holds drawing positions and radii. At true scale they are identical. On the map, distances are compressed to their square root and bodies are enlarged (`mapScale.ts`).

Only rendering and the camera may read `display`.

## Coordinates and precision

- Authoritative frame: heliocentric, ecliptic and equinox of J2000, km, TDB.
- The camera is always at the render origin. `toRenderSpace` subtracts the camera position in double precision, then swaps axes to y-up. This is a floating origin that rebases every frame, so there is no rebasing event that could cause a jump.
- 1 render unit is 1 km.

The per-system frames in ENG-001 are not built. Double-precision km from the Sun resolves about 1 micrometre at 30 AU, which is enough until interstellar distances (Phase 9).

## Ephemeris

`tools/astronomy/build_ephemeris.py` refits JPL DE440 as Chebyshev series over fixed-length segments, quantized to 32-bit integers. The manifest records layout, checksum, provenance and measured error. `Ephemeris.state(id, jdTdb)` returns position and velocity. Series are barycentric in the file because that needs fewer terms; the class converts to heliocentric.

To add a body, add a series to the pipeline and an entry to `BODY_IDS`.

## Missions

`tools/missions/build_missions.py` thins Horizons state vectors to the fewest rows that cubic Hermite interpolation can restore within tolerance. Each trajectory is a list of overlapping segments, relative to a planet near encounters and to the Sun between them, so flybys stay accurate against the planet that is drawn.

- The file loads when the Missions tab or a link first needs it. `simulation.craft` is the physical state, undefined outside the mission.
- `FocusId` is a body or the spacecraft. `stateOf(simulation, id)` returns either.
- `camera.magnification` is above 1 only in a transit view.
- `simulation.chase` keeps a planet behind the spacecraft until the player turns the camera or goes elsewhere.
- `tourRate` and `tourShot` are pure functions of simulated time, so the tour has no state besides the current shot. Any other navigation or time control ends it.

## Flight

`simulation.pilot` exists while a game mission is open. `stepMission` then replaces `stepSimulation`: it advances the flight, sets the date from it and places the camera behind the ship.

- `stepFlight` runs fixed steps of 1/120 s, so the same steering gives the same flight at any frame rate. Positions are km from the mission's body. Slow frames slow the game down.
- `gravity` sums every body and subtracts the pull on the central one. The engine then turns the velocity towards the nose, within a limited acceleration.
- `missions.ts` lays each course out from the true directions of the Sun, Earth and the pole on the mission's date.
- `flight.events` is a queue. `FlightHud` empties it once per frame to play sounds and end the flight. It also writes keys and drags into `pilot.controls`.
- `FlightView` draws the ship, gates, rocks and explosion. The ship reflects a small generated environment (`environment.ts`), turned so that the planet is below.
- `autopilot` exists for tests only.
- `upgrades.ts` turns upgrade levels into a `Performance`, which `createFlight` takes. A flight never reads saved progress.
- `progress.ts` holds points, stars, unlocks and storage as pure functions on one `Progress` object. Points spent are derived from the levels, so they cannot disagree. Format version 2, under `infinity.flights`; version 1 is migrated, and a newer version is never overwritten. Before saving, progress is merged with what another tab saved.
- `recording.ts` keeps a snapshot every 0.2 s and joins them with Hermite curves, within 2% of the smallest gate's radius of the real path. The fastest run of each mission is stored under `infinity.run.<mission>`, version 1, in under 100 kB.
- `startReplay` swaps `simulation.pilot` for one that follows the recording, and `endReplay` swaps the finished one back. A replay never runs physics or awards points.
- `enterHangar` shows the ship through a pilot that does not run, with `showcase` set.

## Trip to the Moon

`simulation.trip` exists while the trip is open. `stepMoonTrip` then replaces `stepSimulation`. It never exists together with `pilot`.

- `transfer.ts` is the physics: point gravity of Earth, the Moon and the Sun, relative to Earth, with fourth-order Runge-Kutta. Steps are a fixed part of `bendSeconds`, the time in which the path bends noticeably, so they shorten near a body by themselves.
- `predict` follows a path ahead. It takes about 0.3 ms, so the plan is recalculated on every slider movement, and the path ahead on every frame of braking.
- `moonTrip.ts` holds the rules: plan, launch, fuel, braking, advice, winning and losing. Time runs at a part of `bendSeconds` per second of play, so empty stretches pass quickly.
- `TripView` draws the path relative to Earth, and relative to the Moon once the ship is near it, where the same path looks like an orbit.
- `trip.events` and `tripMarks` are read by `MoonTrip.tsx` once per frame, as with a flight.

## Events

`events.ts` finds events by locating zero crossings and minima of angles computed from the ephemeris. It has no tables of dates, so its tests can compare against published catalogues.

## Links and saved views

`viewLink.ts` defines one text format for both. It carries a format version and dataset version. `parseView` treats its input as untrusted. Raising the version requires keeping a parser for the old one.

Saved views use `localStorage`: they are small, and reads are synchronous. Game progress will use IndexedDB with migrations (PRD section 37).

## Start sequence

`StartScreen` turns scroll position into `simulation.journey.goal`, counted in stops. After `stepSimulation`, `stepJourney` eases towards it, at a limited speed so that no stop is skipped, and sets the whole camera. `journeyPoses` lists the views, which depend on where the bodies are now. While the page is at the top the camera is free. Choosing to play hands the same camera to a normal flight. To add a stop, add a pose, a name in `JOURNEY_STOPS` and a section in `StartScreen`.

## Passport

`passport.ts` holds the list of stamps, the storage format and `stampsInView(sim)`, a pure function that returns what the physical state and camera show now. `usePassport` calls it every 0.4 s and awards a stamp after three checks in a row. The tour stamp is the exception: the store awards it when the tour ends by itself. To add a stamp, add it to `STAMP_PAGES`, detect it in `stampsInView`, and give `goToStamp` a way there.
