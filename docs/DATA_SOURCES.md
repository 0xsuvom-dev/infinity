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
| Radii, pole direction, prime meridian and rotation | NAIF kernel pck00011.tpc. Pole terms under 0.001 degrees are dropped |
| GM | NAIF kernel gm_de440.tpc |
| Mass | GM divided by G = 6.67430e-11 (CODATA 2018), whose uncertainty limits mass to about 5 digits |
| Orbital period, temperature, atmosphere, geometric albedo | [NASA NSSDCA fact sheets](https://nssdc.gsfc.nasa.gov/planetary/factsheet/), rounded |
| Classifications, including the Sun's G2V type | General reference; no single dataset |

## Rotation check

The longitude and latitude facing the Sun were compared with JPL Horizons at 11 dates. Every body agrees within 0.01 degrees except Earth, which agrees within 0.2 degrees because the IAU model uses an average rotation rate. Horizons counts longitude westward for prograde planets; the fixture tool converts it.

## Appearance

Surface maps and credits are in [ASSETS.md](ASSETS.md). Each map is scaled so its average brightness equals the body's geometric albedo, except Earth, where clouds and air are added separately.

| Value | Source |
| --- | --- |
| Ring opacity | Voyager 2 photopolarimeter, delta Scorpii occultation, 1981, [PDS VG_2801](https://pds-rings.seti.org/holdings/volumes/VG_28xx/VG_2801/EASYDATA/KM020/), 20 km steps |
| Ring particle reflectance | Within the ranges of the [NASA ring fact sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/satringfact.html) |
| Earth's air | Hillaire 2020, from the [published code](https://github.com/sebh/UnrealEngineSkyAtmosphere) |
| Venus haze height, 3.6 km | [SPICAV IR, EGU 2017](https://meetingorganizer.copernicus.org/EGU2017/EGU2017-9493-1.pdf). Vertical optical depth 0.2 is within published values of 0.1 to 0.25 |
| Mars scale height, 11.0 km | [NASA fact sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html). Asymmetry 0.63 is Ockert-Bell et al. 1997 as cited in [arXiv:1103.3215](https://arxiv.org/pdf/1103.3215) |
| Solar limb darkening, air mass | Standard quadratic law near 550 nm, and Kasten and Young 1989; entered from knowledge |

Illustrative, not measured: Mars dust amount (0.4) and colour, Venus haze colour and asymmetry, ring colour and backscatter, water roughness, city light brightness.

## Solar activity

Built by `python3 tools/solar/build_solar.py`. Coverage, sources and checksums are in `src/engines/astronomy/data/solar.json`.

| Data | Source | Coverage |
| --- | --- | --- |
| Sunspot groups: place, area, class, spot count | [Solar Cycle Science](http://solarcyclescience.com/activeregions.html): Royal Greenwich Observatory to 1976, then USAF and NOAA | 1950 to October 2026, daily |
| The newest sunspot groups | NOAA SWPC region reports, through the [HEK](https://www.lmsal.com/hek/) | To the build date |
| M and X flares | [NOAA GOES X-ray reports](https://www.ngdc.noaa.gov/stp/space-weather/solar-data/solar-features/solar-flares/x-rays/goes/xrs/) | September 1975 to 2015 |
| M and X flares | NOAA SWPC reports, through the HEK | 2016 to the build date |

- Classes are as reported at the time. NOAA later found that GOES 8 to 15 values should be about 1.4 times higher; they are not rescaled.
- Reports before 28 April 1980 give whole classes, so X15 means X15.0.
- About 18% of flares have no reported place and no matching region. They are listed but not drawn.
- Entries whose peak comes before the start, or over 12 hours after it, are clerical errors and are left out. An end over 12 hours after the start is replaced by one as long after the peak as the rise.
- Spot groups fade in and out over a day, because they are observed once a day.
- Illustrative: how a group's area is shared between spots, group length before 1982, and the length in degrees of each McIntosh class.

**Check:** on one date in each year from 1951 to 2026, every group falls on the side of the Sun that faces Earth under our independent rotation model. For 9 May 2024 at 12:00 UTC, the groups were compared by eye with NASA's SDO/HMI image of that minute, and every visible group matched in place.

## Voyager 2

- Source: [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/), target -32, ecliptic J2000, retrieved 2026-12-31.
- Until 29 August 1989 Horizons uses a patched-conic reconstruction that it describes as of rough accuracy. After that it uses a 2022 fit to tracking data by R. Jacobson, and a prediction for later years.
- The path begins 63 minutes after liftoff and ends on 2 January 2050.
- Interpolation error is at most 0.5 km, or one millionth of the distance to the segment's centre if that is larger.
- At the joins between planet and Sun segments the position jumps by up to 13,600 km, 30 days from the planet. Horizons itself has this difference between its Voyager and planet solutions. It is 3 millionths of the distance from the Sun.
- Dimensions, mass and power: [NASA NSSDCA 1977-076A](https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1977-076A). Timeline dates cite NASA or JPL in the interface.
- NASA pages disagree on when Voyager 2 left the heliosphere. JPL's announcement, 5 November 2018, is used.

**Check:** 9 cruise epochs and 24 flyby epochs fetched separately from Horizons. Flybys agree within 5 km. All four closest approaches fall within a minute of the published times, and their heights within 5% of the published, rounded ones.

## Artemis II, as a check of the Moon trip

- Source: [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/), target -1024, relative to Earth, retrieved 2027-01-01. Used only in tests, in `tests/fixtures/artemis.json`.
- Two stretches without large engine burns: 3 to 6 April 2026 on the way out, and 6 to 8 April around the Moon.
- **Check:** started from the first recorded position, the game's gravity is 158 km off after 74 hours on the way out, and 54 km off after 45 hours around the Moon. The real spacecraft also makes small corrections and vents gas, which the game does not model.
- The trip starts at 23:54 UTC on 2 April 2026, in the hour in which Artemis II left Earth orbit. Gravity uses the GM values above.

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

- In To the Moon: the ship, its fuel of 4.2 km/s, its engine and the starting orbit 185 km up.
- Everything a mission adds: ship, engine, speeds, gates, rocks at Mars, shield and storm timing. Gravity, sizes, positions and the ring profile in missions are the real data above. The fate of Phobos, breaking apart in tens of millions of years, follows [NASA](https://www.nasa.gov/solar-system/mars-moon-phobos-is-slowly-falling-apart/).

- The star background is procedural (fixed seed) and decorative.
- The colours of Venus, Uranus and Neptune are representative, not measured.
- Map mode distances and sizes are deliberately distorted and labelled.
- The red glow of a lunar eclipse is brighter than in reality.

## Before release

Usage and attribution conditions for JPL, NAIF, NSSDCA and USNO data have not been reviewed yet (AST-005).
