#!/usr/bin/env python3
"""Fetch independent reference vectors from the NASA/JPL Horizons API.

Writes tests/fixtures/horizons-earth-moon.json. Standard library only.
Run from the repository root: python3 tools/validation/fetch_horizons_fixture.py
"""

import datetime
import json
import pathlib
import urllib.parse
import urllib.request

API = "https://ssd.jpl.nasa.gov/api/horizons.api"
EPOCHS_JD_TDB = [
    2433282.5, 2437400.75, 2441683.5, 2445000.25, 2448622.5, 2451545.0,
    2454101.5, 2457754.5, 2460310.5, 2461041.5, 2461200.25, 2465000.0, 2469807.5,
]
TARGETS = {
    "earthHeliocentric": ("399", "500@10"),
    "moonGeocentric": ("301", "500@399"),
}


def fetch(command: str, center: str) -> list[list[float]]:
    params = {
        "format": "json",
        "COMMAND": f"'{command}'",
        "CENTER": f"'{center}'",
        "EPHEM_TYPE": "'VECTORS'",
        "TLIST": "'" + ",".join(map(str, EPOCHS_JD_TDB)) + "'",
        "TLIST_TYPE": "'JD'",
        "TIME_TYPE": "'TDB'",
        "REF_PLANE": "'ECLIPTIC'",
        "REF_SYSTEM": "'ICRF'",
        "VEC_TABLE": "'1'",
        "OUT_UNITS": "'KM-S'",
        "CSV_FORMAT": "'YES'",
    }
    url = f"{API}?{urllib.parse.urlencode(params)}"
    with urllib.request.urlopen(url, timeout=60) as response:
        result = json.load(response)["result"]
    if "$$SOE" not in result:
        raise SystemExit(f"Horizons returned no ephemeris for {command}:\n{result[-2000:]}")
    if "DE441" not in result:
        raise SystemExit("Horizons source ephemeris changed from DE441; update the provenance docs.")
    rows = result.split("$$SOE")[1].split("$$EOE")[0].strip().splitlines()
    vectors = []
    for epoch, row in zip(EPOCHS_JD_TDB, rows, strict=True):
        cells = [cell.strip() for cell in row.split(",")]
        if abs(float(cells[0]) - epoch) > 1e-6:
            raise SystemExit(f"Epoch mismatch: asked {epoch}, got {cells[0]}")
        vectors.append([float(value) for value in cells[2:5]])
    return vectors


def main() -> None:
    series = {name: fetch(*query) for name, query in TARGETS.items()}
    fixture = {
        "provenance": {
            "organization": "NASA/JPL Solar System Dynamics",
            "dataset": "Horizons API, geometric cartesian states, DE441",
            "retrieved": datetime.date.today().isoformat(),
            "frame": "Ecliptic of J2000.0 (ICRF)",
            "timeScale": "TDB",
            "units": "km",
        },
        "samples": [
            {"jdTdb": epoch, **{name: series[name][i] for name in TARGETS}}
            for i, epoch in enumerate(EPOCHS_JD_TDB)
        ],
    }
    path = pathlib.Path("tests/fixtures/horizons-earth-moon.json")
    path.write_text(json.dumps(fixture, indent=2) + "\n")
    print(f"Wrote {len(EPOCHS_JD_TDB)} epochs to {path}")


if __name__ == "__main__":
    main()
