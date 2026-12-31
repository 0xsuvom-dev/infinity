# Architecture

## Layers

| Layer | Location | Notes |
| --- | --- | --- |
| Astronomical simulation | `src/engines/astronomy`, `time`, `universe` | Double precision, no React or three.js |
| Camera | `src/engines/camera` | Pure functions over a plain state object |
| Coordinates | `src/engines/coordinates` | `Vec3`, render space, map scale |
| Rendering | `src/engines/rendering` | React Three Fiber |
| Interface | `src/components`, `src/app`, `src/stores` | React DOM and Zustand |
| Data pipeline | `tools/astronomy`, `tools/validation`, `tools/textures` | Offline Python, standard library only; textures also need ffmpeg |
| Near-field physics | Not built | Phase 3 (orbital) and Phase 4 (Rapier) |

## Startup

`App` downloads the ephemeris, checks its length and SHA-256, and calls `startSimulation`. Components that read `simulation` mount only after that. A failed download or checksum shows an error with a reload button.

## Frame

`SolarScene` runs one `useFrame` callback at priority -1:

1. `stepSimulation` advances time (delta clamped to 0.25 s), evaluates body states, builds the display, and updates the camera.
2. Exposure adapts. Meshes, orientation and the sunlight uniforms shared by each body's surface, air and rings are updated.
3. DOM labels are positioned.

`Orbits` then updates its lines at priority 0, and React Three Fiber renders. The priority matters: child effects register before their parent's, so equal priorities would draw orbits one frame late.

`simulation` is a mutable object outside React. The store holds only interface state. Components that show live values poll `simulation` at 10 Hz and write text directly to the DOM.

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

To add a body or spacecraft, add a series to the pipeline and an entry to `BODY_IDS`.

## Events

`events.ts` finds events by locating zero crossings and minima of angles computed from the ephemeris. It has no tables of dates, so its tests can compare against published catalogues.

## Links and saved views

`viewLink.ts` defines one text format for both. It carries a format version and dataset version. `parseView` treats its input as untrusted. Raising the version requires keeping a parser for the old one.

Saved views use `localStorage`: they are small, and reads are synchronous. Game progress will use IndexedDB with migrations (PRD section 37).
