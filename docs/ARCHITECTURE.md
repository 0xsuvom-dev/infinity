# Architecture

## Layers

| Layer | Location | Notes |
| --- | --- | --- |
| Astronomical simulation | `src/engines/astronomy`, `time`, `universe` | Double precision, no React or three.js |
| Camera | `src/engines/camera` | Pure functions over a plain state object |
| Coordinates | `src/engines/coordinates` | `Vec3` and the only conversion to render space |
| Rendering | `src/engines/rendering` | React Three Fiber |
| Interface | `src/components`, `src/app`, `src/stores` | React DOM and Zustand |
| Near-field physics | Not built | Phase 3 (orbital) and Phase 4 (Rapier) |

## Frame

One `useFrame` callback in `SolarScene` owns each frame, in this order:

1. `stepSimulation` advances time (delta clamped to 0.25 s), evaluates body positions, and updates the camera.
2. Meshes and sunlight are placed with `toRenderSpace`.
3. DOM labels are projected and positioned.
4. React Three Fiber renders.

`simulation` is a mutable object outside React. The store holds only interface state. Components that show live values poll `simulation` at 10 Hz and write text directly to the DOM.

## Coordinates and precision

- Authoritative frame: heliocentric, ecliptic and equinox of J2000, km, TDB.
- The camera is always at the render origin. `toRenderSpace` subtracts the camera position in double precision, then swaps axes to y-up. This is a floating origin that rebases every frame, so there is no rebasing event that could cause a jump.
- 1 render unit is 1 km. A logarithmic depth buffer covers 1 km to 2 x 10^10 km.

The per-system frames in ENG-001 are not built. Double-precision km from the Sun resolves better than 0.1 mm at 1 AU, which is enough until surface physics (Phase 4) or interstellar distances (Phase 9).

## Replacing the ephemeris

`bodyPositions(jdTdb)` is the only entry point for positions. Phase 1 swaps its implementation for preprocessed JPL data.
