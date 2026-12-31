# Scientific data sources

All sources were retrieved on 2026-12-31. Rebuild with `python3 tools/astronomy/build_ephemeris.py`, and test references with `python3 tools/validation/fetch_fixtures.py`.

## Positions and velocities

| | |
| --- | --- |
| Source | NASA/JPL DE440, NAIF kernel [de440s.bsp](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/planets/de440s.bsp) |
| Dataset version | `de440s-1950-2050-v1` |
| Coverage offered | 1950-01-01 to 2050-01-01 |
| Frame, time, units | Ecliptic and equinox of J2000, TDB, km |
| Processing | Refitted Chebyshev series, quantized to int32. Checksums and per-body error are in `src/engines/astronomy/data/manifest.json` |

Largest difference from JPL Horizons (DE441) over 11 independent epochs:

| Body | Km | Body | Km |
| --- | --- | --- | --- |
| Mercury | 0.26 | Jupiter | 0.56 |
| Venus | 0.33 | Saturn | 1.27 |
| Earth, Moon | 0.33 | Uranus | 2.11 |
| Mars | 0.36 | Neptune | 3.36 |

The Moon relative to Earth is within 0.23 km. DE441 shares DE440's observations, so this checks the pipeline, not JPL's own uncertainty.

Mars, Jupiter, Saturn, Uranus and Neptune are system barycentres, not planet centres. See decision 9 in [DECISIONS.md](DECISIONS.md) for the offsets.

## Physical data

| Value | Source |
| --- | --- |
| Radii, pole direction, rotation rate | NAIF kernel pck00011.tpc. Pole terms under 0.001 degrees are dropped |
| GM | NAIF kernel gm_de440.tpc |
| Mass | GM divided by G = 6.67430e-11 (CODATA 2018), whose uncertainty limits mass to about 5 digits |
| Orbital period, temperature, atmosphere | [NASA NSSDCA fact sheets](https://nssdc.gsfc.nasa.gov/planetary/factsheet/), rounded |
| Classifications, including the Sun's G2V type | General reference; no single dataset |

## Time

- From 1972: UTC with the leap-second table in NAIF kernel naif0012.tls. No leap second after 2017 is assumed; future ones are unpredictable.
- Before 1972: dates are UT1. TT minus UT1 is interpolated between four historical values entered from knowledge, good to about 1 second.
- TDB minus TT (under 2 ms) is ignored.

## Events

Calculated from the ephemeris with light time, aberration, precession and main nutation terms. Compared with published values:

| Event | Reference | Agreement |
| --- | --- | --- |
| 108 solar eclipses, 2001 to 2049 | NASA Five Millennium Catalog | All found with the same type; times within 2 s |
| 112 lunar eclipses, 2001 to 2049 | NASA Five Millennium Catalog | All found with the same type; times within 13 s |
| Equinoxes, solstices, Moon phases (2005, 2026, 2027) | US Naval Observatory | Within 1 minute, the published precision |
| Oppositions, 2026 to 2027 | JPL Horizons | Within 1 minute |
| Mercury and Venus transits, 2001 to 2049 | Known transit dates, entered from knowledge | All nine found, no others |

NASA eclipse predictions by Fred Espenak and Jean Meeus, NASA GSFC.

- Eclipse time is when the shadow axis is closest to Earth's centre, or to the Moon's path centre. Times at a place on Earth differ and are not calculated.
- Future UTC times drift with Earth's rotation, which cannot be predicted exactly.

## Not real data

- The star background is procedural (fixed seed) and decorative.
- Body colours are placeholders, not measured albedo.
- Map mode distances and sizes are deliberately distorted and labelled.
- The red glow of a lunar eclipse is brighter than in reality.

## Before release

Usage and attribution conditions for JPL, NAIF, NSSDCA and USNO data have not been reviewed yet (AST-005).
