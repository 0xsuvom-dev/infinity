#!/usr/bin/env python3
"""Fetch independent reference data for the tests. Standard library only.

Run from the repository root: python3 tools/validation/fetch_fixtures.py
Writes horizons.json, rotation.json, voyager.json, artemis.json and events.json to tests/fixtures.
"""

import datetime
import json
import pathlib
import re
import time
import urllib.parse
import urllib.request

HORIZONS = "https://ssd.jpl.nasa.gov/api/horizons.api"
USNO = "https://aa.usno.navy.mil/api"
ECLIPSES = "https://eclipse.gsfc.nasa.gov"
# Irregular epochs, so they do not coincide with segment boundaries.
EPOCHS = [2433282.8, 2436116.31, 2440423.345, 2444239.5, 2447763.87, 2451545.0,
          2455197.123, 2459000.777, 2461200.25, 2464999.01, 2469807.4]
# Mars and the giants use system barycentres, as DE440 does. Horizons takes their planet
# centres from separate satellite solutions, which are not the dataset being checked.
BODIES = {"mercury": 199, "venus": 299, "earth": 399, "moon": 301, "mars": 4,
          "jupiter": 5, "saturn": 6, "uranus": 7, "neptune": 8}
OUTER = {"mars": 499, "jupiter": 599, "saturn": 699, "uranus": 799, "neptune": 899}
# Voyager 2: cruise epochs, then hours before and after each closest approach.
CRUISE = [2443400.37, 2443700.81, 2444300.19, 2445300.63, 2446900.27, 2449000.91, 2454000.33,
          2461200.25, 2466000.77]
FLYBYS = {"jupiter": (599, 2444064.4375), "saturn": (699, 2444842.6424), "uranus": (799, 2446455.2500),
          "neptune": (899, 2447763.6646)}
# Artemis II between its engine burns, which Horizons lists: after leaving Earth orbit until the
# only outbound correction, and from there past the Moon until the first one on the way back.
COASTS = {"outbound": ("2026-04-03 01:00", "2026-04-06 03:00"), "flyby": ("2026-04-06 03:10", "2026-04-08 00:00")}
YEARS = [2005, 2026, 2027]
MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()


def get(url: str, params: dict | None = None) -> str:
    if params:
        url += "?" + urllib.parse.urlencode(params)
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url, timeout=60) as response:
                return response.read().decode("utf-8", "replace")
        except OSError:
            if attempt == 2:
                raise
            time.sleep(3)
    raise AssertionError


def horizons_text(command: int, **options: str) -> str:
    params = {"format": "json", "COMMAND": f"'{command}'", "CSV_FORMAT": "'YES'",
              **{k: f"'{v}'" for k, v in options.items()}}
    result = json.loads(get(HORIZONS, params))["result"]
    if "$$SOE" not in result:
        raise SystemExit(f"Horizons error for {command}:\n{result[-1500:]}")
    return result


def table(result: str) -> list[list[str]]:
    rows = result.split("$$SOE")[1].split("$$EOE")[0].strip().splitlines()
    return [[cell.strip() for cell in row.split(",")] for row in rows]


def horizons(command: int, **options: str) -> list[list[str]]:
    return table(horizons_text(command, **options))


def states(command: int, center: str) -> list[dict]:
    rows = horizons(command, CENTER=center, EPHEM_TYPE="VECTORS", TLIST=",".join(map(str, EPOCHS)),
                    TLIST_TYPE="JD", TIME_TYPE="TDB", REF_PLANE="ECLIPTIC", REF_SYSTEM="ICRF",
                    VEC_TABLE="2", OUT_UNITS="KM-S")
    return [{"jdTdb": epoch, "positionKm": [float(v) for v in row[2:5]],
             "velocityKmS": [float(v) for v in row[5:8]]}
            for epoch, row in zip(EPOCHS, rows, strict=True)]


def voyager(center: str, epochs: list[float]) -> list[dict]:
    rows = horizons(-32, CENTER=center, EPHEM_TYPE="VECTORS", TLIST=",".join(map(str, epochs)),
                    TLIST_TYPE="JD", TIME_TYPE="TDB", REF_PLANE="ECLIPTIC", REF_SYSTEM="ICRF",
                    VEC_TABLE="2", OUT_UNITS="KM-S")
    return [{"jdTdb": epoch, "positionKm": [float(v) for v in row[2:5]],
             "velocityKmS": [float(v) for v in row[5:8]]}
            for epoch, row in zip(epochs, rows, strict=True)]


def write_voyager(retrieved: str) -> None:
    write("voyager", {
        "source": "NASA/JPL Horizons, target -32, geometric states, ecliptic J2000, TDB, km and km/s",
        "retrieved": retrieved,
        "heliocentric": voyager("500@10", CRUISE),
        "flybys": {name: voyager(f"500@{code}", [round(jd + h / 24, 6) for h in (-31.3, -7.7, -0.9, 0.4, 5.3, 47.1)])
                   for name, (code, jd) in FLYBYS.items()},
    })


def write_artemis(retrieved: str) -> None:
    coasts = {}
    for name, (start, stop) in COASTS.items():
        rows = horizons(-1024, CENTER="500@399", EPHEM_TYPE="VECTORS", START_TIME=start, STOP_TIME=stop,
                        STEP_SIZE="10", TIME_TYPE="TDB", REF_PLANE="ECLIPTIC", REF_SYSTEM="ICRF",
                        VEC_TABLE="2", OUT_UNITS="KM-S")
        coasts[name] = [{"jdTdb": float(row[0]), "positionKm": [float(v) for v in row[2:5]],
                         "velocityKmS": [float(v) for v in row[5:8]]} for row in rows]
    write("artemis", {
        "source": "NASA/JPL Horizons, target -1024 (Artemis II), geocentric geometric states, ecliptic J2000, TDB, km and km/s",
        "retrieved": retrieved,
        "coasts": coasts,
    })


def sub_solar_points() -> dict:
    """East longitude and geodetic latitude facing the Sun's centre, one light time earlier."""
    found = {}
    for name, command in {**BODIES, **OUTER}.items():
        text = horizons_text(command, CENTER="500@10", EPHEM_TYPE="OBSERVER", TIME_TYPE="TT",
                             TLIST=",".join(map(str, EPOCHS)), TLIST_TYPE="JD",
                             QUANTITIES="14,21", CAL_FORMAT="JD", EXTRA_PREC="YES")
        # Horizons counts longitude westward for prograde planets and says so in the header.
        target = re.search(r"Target pole/equ.*?\{(East|West)-longitude positive\}", text)
        if not target:
            raise SystemExit(f"{name}: Horizons did not state its longitude direction")
        sign = 1 if target[1] == "East" else -1
        rows = table(text)
        found[name] = [{"jdTt": epoch, "longitudeDeg": round(sign * float(row[3]) % 360, 6), "latitudeDeg": float(row[4]),
                        "lightMinutes": float(row[5])}
                       for epoch, row in zip(EPOCHS, rows, strict=True)]
    return found


def ecliptic_longitudes(command: int) -> list[tuple[float, float]]:
    """Apparent geocentric longitude of date, daily, as (JD UT, degrees)."""
    rows = horizons(command, CENTER="500@399", EPHEM_TYPE="OBSERVER", START_TIME="2025-12-31",
                    STOP_TIME="2028-01-02", STEP_SIZE="1d", QUANTITIES="31", CAL_FORMAT="JD")
    return [(float(row[0]), float(row[3])) for row in rows]


def oppositions() -> list[dict]:
    sun = ecliptic_longitudes(10)
    found = []
    for name, command in OUTER.items():
        planet = ecliptic_longitudes(command)
        offsets = [(jd, (p - s) % 360 - 180) for (jd, s), (_, p) in zip(sun, planet, strict=True)]
        for (jd0, a), (jd1, b) in zip(offsets, offsets[1:]):
            if a > 0 >= b and a < 90:
                found.append({"body": name, "jdUt": round(jd0 + a / (a - b) * (jd1 - jd0), 4)})
    return found


def usno(kind: str) -> list[dict]:
    events = []
    for year in YEARS:
        data = json.loads(get(f"{USNO}/{kind}", {"year": year}))
        for e in data.get("data") or data["phasedata"]:
            name = e.get("phenom") or e["phase"]
            if name in ("Perihelion", "Aphelion"):
                continue
            hour, minute = map(int, e["time"].split(":"))
            moment = datetime.datetime(e["year"], e["month"], e["day"], hour, minute)
            events.append({"name": name, "utc": moment.isoformat() + "Z"})
    return events


def eclipses(path: str, gamma_column: int) -> list[dict]:
    """NASA Five Millennium Catalog rows, 2001-2049. Times are Terrestrial Dynamical Time."""
    text = re.sub(r"<[^>]*>", "", get(f"{ECLIPSES}/{path}"))
    rows = re.findall(r"^\s*\d{5}\s+(20[0-4]\d) (\w{3}) (\d\d)\s+(\d\d:\d\d:\d\d)\s+(.*)$", text, re.M)
    return [
        {"td": f"{y}-{MONTHS.index(m) + 1:02}-{d}T{t}Z", "type": rest.split()[3][0],
         "gamma": float(rest.split()[gamma_column])}
        for y, m, d, t, rest in rows if int(y) >= 2001
    ]


def write(name: str, value: dict) -> None:
    pathlib.Path(f"tests/fixtures/{name}.json").write_text(json.dumps(value, indent=1) + "\n")


def main() -> None:
    retrieved = datetime.date.today().isoformat()
    write("horizons", {
        "source": "NASA/JPL Horizons, DE441, geometric states, ecliptic J2000, TDB, km and km/s",
        "retrieved": retrieved,
        "heliocentric": {name: states(command, "500@10") for name, command in BODIES.items()},
        "moonGeocentric": states(301, "500@399"),
    })
    write("rotation", {
        "source": "NASA/JPL Horizons sub-observer longitude and latitude seen from the Sun's centre",
        "retrieved": retrieved,
        "subSolar": sub_solar_points(),
    })
    write_voyager(retrieved)
    write_artemis(retrieved)
    solar = eclipses("SEcat5/SE2001-2100.html", 5)
    lunar = eclipses("LEcat5/LE2001-2100.html", 5)
    if len(solar) < 100 or len(lunar) < 100:
        raise SystemExit("Eclipse catalogue layout changed")
    write("events", {
        "sources": {
            "seasons, moonPhases": "US Naval Observatory Astronomical Applications API (UT, 1 min)",
            "solarEclipses, lunarEclipses": "NASA GSFC Five Millennium Catalogs, Espenak and Meeus (TD)",
            "oppositions": "NASA/JPL Horizons apparent longitudes, daily, linearly interpolated",
        },
        "retrieved": retrieved,
        "seasons": usno("seasons"),
        "moonPhases": usno("moon/phases/year"),
        "solarEclipses": solar,
        "lunarEclipses": lunar,
        "oppositions": oppositions(),
    })


if __name__ == "__main__":
    main()
