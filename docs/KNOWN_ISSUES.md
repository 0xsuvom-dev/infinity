# Known issues and limitations

- Positions are approximate. See [DATA_SOURCES.md](DATA_SOURCES.md) for measured errors.
- Bodies are untextured spheres with no rotation, axial tilt or flattening.
- Sunlight does not weaken with distance, and bodies cast no shadows, so eclipses are not shown.
- Labels are not hidden when another body blocks the view.
- When the tab is hidden, simulated time stops. Press `N` to return to the current time.
- three.js logs a `THREE.Clock` deprecation warning. It comes from React Three Fiber 9.8.2.
- Only Chrome has been tested.
- The interface is designed for desktop sizes and has no small-screen layout.
