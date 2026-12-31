# Known issues and limitations

- Bodies are untextured. Shape and axial tilt are correct, but rotation is not shown.
- Saturn has no rings.
- Mars and the giant planets sit at their system's barycentre ([decision 9](DECISIONS.md)).
- Sunlight does not weaken with distance.
- Only Earth and the Moon cast shadows on each other. A transit does not darken the Sun beyond the planet's own disc.
- Event times are for Earth's centre; there are no local circumstances.
- The calendar has no meteor showers, comets or occultations.
- Time cannot run backwards. Use Set date.
- Saved views stay in one browser and are lost if its site data is cleared.
- When the tab is hidden, simulated time stops. Press `N` to return to the current time.
- three.js logs a `THREE.Clock` deprecation warning. It comes from React Three Fiber 9.8.2.
- Only Chrome has been tested.
- The interface is designed for desktop sizes and has no small-screen layout. Label placement assumes the menus' desktop size.
