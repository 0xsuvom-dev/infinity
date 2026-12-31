#!/usr/bin/env python3
"""Build spacecraft trajectories from JPL Horizons.

Outputs, for each mission:
  public/data/missions/<id>.bin                 float64 rows: JD TDB, position, velocity
  src/engines/missions/data/trajectories.json   segments, checksums and accuracy

Each segment is relative to one centre: a planet during an encounter, otherwise the Sun. The
application interpolates between rows with cubic Hermite curves. Rows are chosen from dense
samples so that every skipped sample is reproduced within a tolerance.

Standard library only. Run from the repository root: python3 tools/missions/build_missions.py
Downloads are cached in tools/.cache/missions.
"""

import array
import datetime
import hashlib
import json
import math
import pathlib
import sys
import urllib.parse
import urllib.request

HORIZONS = "https://ssd.jpl.nasa.gov/api/horizons.api"
CACHE = pathlib.Path("tools/.cache/missions")
OUTPUT = pathlib.Path("public/data/missions")
MANIFEST = pathlib.Path("src/engines/missions/data/trajectories.json")
CENTERS = {"sun": 10, "earth": 399, "jupiter": 599, "saturn": 699, "uranus": 799, "neptune": 899}
# Half a kilometre, or one millionth of the distance to the centre if that is larger.
TOLERANCE_KM = 0.5
TOLERANCE_RATIO = 1e-6

# Encounters are (centre, closest approach). Dense samples near it, and 30 days either side.
MISSIONS = {
    "voyager-2": {
        "command": -32,
        "start": "1977-08-20 15:33",
        "end": "2050-01-02 00:00",
        "departure": ("earth", "1977-08-25 00:00"),
        "encounters": [("jupiter", "1979-07-09 22:30"), ("saturn", "1981-08-26 03:20"),
                       ("uranus", "1986-01-24 18:00"), ("neptune", "1989-08-25 04:00")],
    },
}
DAYS = 30


def fetch(command: int, center: str, start: str, stop: str, step: str) -> list[tuple]:
    key = f"{command}_{center}_{start}_{stop}_{step}".replace(" ", "T").replace(":", "")
    path = CACHE / f"{key}.txt"
    CACHE.mkdir(parents=True, exist_ok=True)
    if not path.exists():
        print(f"Downloading {key}")
        params = {"format": "text", "COMMAND": command, "CENTER": f"500@{CENTERS[center]}",
                  "EPHEM_TYPE": "VECTORS", "START_TIME": start, "STOP_TIME": stop,
                  "STEP_SIZE": step, "REF_PLANE": "ECLIPTIC", "OUT_UNITS": "KM-S",
                  "VEC_TABLE": 2, "CSV_FORMAT": "YES", "TIME_DIGITS": "SECONDS"}
        query = urllib.parse.urlencode({k: v if k == "format" else f"'{v}'"
                                        for k, v in params.items()})
        with urllib.request.urlopen(f"{HORIZONS}?{query}", timeout=180) as response:
            path.write_bytes(response.read())
    text = path.read_text()
    if "$$SOE" not in text:
        path.unlink()
        raise SystemExit(f"Horizons error for {key}:\n{text[-800:]}")
    rows = text.split("$$SOE")[1].split("$$EOE")[0].strip().splitlines()
    return [tuple(float(cell) for i, cell in enumerate(row.split(",")) if i != 1 and cell.strip())
            for row in rows]


def dense(command: int, center: str, pieces: list[tuple[str, str, str]]) -> list[tuple]:
    samples = {}
    for start, stop, step in pieces:
        for row in fetch(command, center, start, stop, step):
            samples[row[0]] = row
    return [samples[t] for t in sorted(samples)]


def hermite(a: tuple, b: tuple, t: float) -> list[float]:
    h = (b[0] - a[0]) * 86400
    s = (t - a[0]) / (b[0] - a[0])
    return [(1 + 2 * s) * (1 - s) ** 2 * a[i] + s * (1 - s) ** 2 * h * a[i + 3]
            + s * s * (3 - 2 * s) * b[i] + s * s * (s - 1) * h * b[i + 3] for i in (1, 2, 3)]


def worst(samples: list[tuple], first: int, last: int) -> float:
    """Largest error at the samples between two rows, as a multiple of the tolerance."""
    result = 0.0
    a, b = samples[first], samples[last]
    for i in range(first + 1, last):
        error = math.dist(hermite(a, b, samples[i][0]), samples[i][1:4])
        result = max(result, error / max(TOLERANCE_KM, TOLERANCE_RATIO * math.hypot(*samples[i][1:4])))
    return result


def thin(samples: list[tuple]) -> tuple[list[tuple], float]:
    """Fewest rows, found greedily, and the worst error in units of the tolerance."""
    kept, first, largest = [samples[0]], 0, 0.0
    while first < len(samples) - 1:
        low, high = first + 1, first + 2
        while high < len(samples) and worst(samples, first, high) <= 1:
            low, high = high, first + 2 * (high - first)
        high = min(high, len(samples))
        while high - low > 1:
            middle = (low + high) // 2
            if worst(samples, first, middle) <= 1:
                low = middle
            else:
                high = middle
        largest = max(largest, worst(samples, first, low))
        first = low
        kept.append(samples[first])
    return kept, largest


def moment(text: str) -> datetime.datetime:
    return datetime.datetime.fromisoformat(text)


def shift(text: str, days: float) -> str:
    return (moment(text) + datetime.timedelta(days=days)).strftime("%Y-%m-%d %H:%M")


def build(mission: dict) -> tuple[list[dict], list[tuple]]:
    command = mission["command"]
    center, until = mission["departure"]
    start = mission["start"]
    plan = [(center, [(start, shift(start, 0.5), "1m"), (shift(start, 0.5), shift(until, 0.1), "10m")])]
    for planet, closest in mission["encounters"]:
        begin, end = shift(closest, -DAYS), shift(closest, DAYS)
        plan.append(("sun", [(until, begin, "12h"), (begin, shift(begin, 0.5), "12h")]))
        plan.append((planet, [(begin, shift(closest, -2), "1h"),
                              (shift(closest, -2), shift(closest, 2), "2m"),
                              (shift(closest, 2), end, "1h")]))
        until = end
    plan.append(("sun", [(until, shift(until, 4000), "1d"), (shift(until, 4000), mission["end"], "5d"),
                         (shift(mission["end"], -10), mission["end"], "1d")]))
    segments, rows = [], []
    for center, pieces in plan:
        samples = dense(command, center, pieces)
        kept, error = thin(samples)
        print(f"  {center:8} {len(samples):6} samples, {len(kept):4} rows, worst {error:.2f} tolerances")
        segments.append({"center": center, "firstRow": len(rows), "rows": len(kept)})
        if rows and kept[0][0] > rows[-1][0]:
            raise SystemExit(f"No data between the {center} segment and the one before it")
        rows += kept
    return segments, rows


def main() -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    result = {}
    for name, mission in MISSIONS.items():
        print(name)
        segments, rows = build(mission)
        values = array.array("d", (value for row in rows for value in row))
        if sys.byteorder == "big":
            values.byteswap()
        data = values.tobytes()
        (OUTPUT / f"{name}.bin").write_bytes(data)
        print(f"  {len(rows)} rows, {len(data):,} bytes")
        result[name] = {
            "file": f"data/missions/{name}.bin", "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(),
            "startJd": rows[0][0], "endJd": rows[-1][0],
            "source": f"JPL Horizons, target {mission['command']}, ecliptic J2000",
            "built": datetime.date.today().isoformat(), "segments": segments,
        }
    MANIFEST.write_text(json.dumps(result, indent=2) + "\n")


if __name__ == "__main__":
    main()
