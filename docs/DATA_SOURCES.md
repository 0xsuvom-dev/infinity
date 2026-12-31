# Scientific data sources

All values were retrieved on 2026-12-31.

## Position models in the application

| Item | Earth-Moon barycentre | Moon relative to Earth |
| --- | --- | --- |
| Source | NASA/JPL Solar System Dynamics, [Approximate Positions of the Planets](https://ssd.jpl.nasa.gov/planets/approx_pos.html), Table 1 | Astronomical Almanac low-precision lunar series |
| Coverage | 1800 to 2050 | 1950 to 2050 |
| Frame | Heliocentric, ecliptic and equinox of J2000 | Ecliptic of date, reduced to J2000 by precession in longitude only |
| Worst error found | 15.3 arcsec, 5,804 km radial, 12,645 km total (Earth) | 0.233 degrees, 480 km radial, 1,524 km total |

Errors are the maximum over the 13 fixture epochs, not a guaranteed bound. The application supports 1950-01-01 to 2050-01-01, the overlap of both models, and stops time at either end.

The lunar series coefficients were entered from knowledge of the published formula, not copied from a retrieved document. The Horizons comparison is the evidence that they are correct.

Earth is the barycentre minus the Moon's offset scaled by GM(Moon) / (GM(Earth) + GM(Moon)).

## Time

TDB is approximated as UTC + 69.184 s (37 leap seconds + 32.184 s). This holds from 2017-01-01 until any new leap second. Before 2017 it is too large by up to about 40 s, during which Earth moves about 1,200 km. That is well inside the model error.

## Physical constants

| Value | Source |
| --- | --- |
| GM of Sun, Earth and Moon | NASA NAIF kernel [gm_de440.tpc](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/gm_de440.tpc) |
| Sun radius 695,700 km | Solar radius reported by JPL Horizons; also the IAU 2015 nominal value |
| Earth mean radius 6,371.0084 km; Moon mean radius 1,737.4 km | JPL and IAU published values, entered from knowledge. Recheck against a NAIF PCK kernel in Phase 1 |
| Earth equatorial radius 6,378.137 km | JPL Horizons |

## Validation reference

`tests/fixtures/horizons-earth-moon.json` holds geometric vectors from the [JPL Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html), ephemeris DE441, ecliptic J2000, TDB, km. Regenerate it with `python3 tools/validation/fetch_horizons_fixture.py`. It is used by tests only and is not shipped.

## Not real data

- The star background is procedural (fixed seed) and decorative.
- Body colours are placeholders, not measured albedo.

## Before release

Usage and attribution conditions for JPL and NAIF data have not been reviewed yet (AST-005).
