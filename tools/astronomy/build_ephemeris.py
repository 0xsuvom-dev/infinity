#!/usr/bin/env python3
"""Build the browser ephemeris and physical constants from NASA/JPL NAIF kernels.

Outputs:
  public/data/ephemeris/<version>.bin        int32 Chebyshev coefficients
  src/engines/astronomy/data/manifest.json   layout, checksum, provenance, measured error
  src/engines/astronomy/data/physical.json   radii, pole orientation, GM
  src/engines/time/leapSeconds.json          TAI-UTC table

Standard library only. Run from the repository root:
  python3 tools/astronomy/build_ephemeris.py
Kernels (about 33 MB) are downloaded once into tools/.cache.
"""

import array
import datetime
import hashlib
import json
import math
import pathlib
import random
import re
import sys
import urllib.request

from spk import Spk, clenshaw

VERSION = "de440s-1950-2050-v1"
START_JD = 2433264.5  # 1949-12-14, a margin before the supported range
END_JD = 2469825.5  # 2050-01-19
CACHE = pathlib.Path("tools/.cache")
NAIF = "https://naif.jpl.nasa.gov/pub/naif/generic_kernels"
KERNELS = {
    "de440s.bsp": f"{NAIF}/spk/planets/de440s.bsp",
    "gm_de440.tpc": f"{NAIF}/pck/gm_de440.tpc",
    "pck00011.tpc": f"{NAIF}/pck/pck00011.tpc",
    "naif0012.tls": f"{NAIF}/lsk/naif0012.tls",
}
# IAU 1976 obliquity used by SPICE's ECLIPJ2000 and by Horizons' ecliptic frame.
OBLIQUITY = math.radians(84381.448 / 3600)
TARGET_ERROR_KM = 0.5

# name: (kernel chain from the origin, segment length in days)
SERIES = {
    "sun": ([(10, 0)], 128),
    "mercury": ([(1, 0)], 16),
    "venus": ([(2, 0)], 32),
    "earthMoonBarycenter": ([(3, 0)], 32),
    "moonFromEarth": ([(301, 3), (-399, 3)], 8),
    "mars": ([(4, 0)], 64),
    "jupiter": ([(5, 0)], 256),
    "saturn": ([(6, 0)], 512),
    "uranus": ([(7, 0)], 1024),
    "neptune": ([(8, 0)], 1024),
}
NAIF_IDS = {
    "sun": 10, "mercury": 199, "venus": 299, "earth": 399, "moon": 301, "mars": 499,
    "jupiter": 599, "saturn": 699, "uranus": 799, "neptune": 899,
}


def fetch_kernels() -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    for name, url in KERNELS.items():
        path = CACHE / name
        if not path.exists():
            print(f"Downloading {url}")
            partial = path.with_suffix(".part")
            urllib.request.urlretrieve(url, partial)
            partial.rename(path)


def ecliptic_position(spk: Spk, chain, jd: float) -> list[float]:
    x = y = z = 0.0
    for target, center in chain:
        sign = -1 if target < 0 else 1
        px, py, pz = spk.position(abs(target), center, jd)
        x, y, z = x + sign * px, y + sign * py, z + sign * pz
    c, s = math.cos(OBLIQUITY), math.sin(OBLIQUITY)
    return [x, c * y + s * z, -s * y + c * z]


def chebyshev_fit(spk: Spk, chain, start: float, days: float, n: int) -> list[list[float]]:
    """Interpolate at Chebyshev nodes; returns n coefficients per axis."""
    angles = [math.pi * (k + 0.5) / n for k in range(n)]
    samples = [
        ecliptic_position(spk, chain, start + days * (math.cos(a) + 1) / 2) for a in angles
    ]
    return [
        [
            (1 if j == 0 else 2) / n
            * math.fsum(samples[k][axis] * math.cos(j * angles[k]) for k in range(n))
            for j in range(n)
        ]
        for axis in range(3)
    ]


def segment_error(spk: Spk, chain, start, days, coefficients) -> float:
    worst = 0.0
    for i in range(9):
        tau = -1 + i / 4
        truth = ecliptic_position(spk, chain, start + days * (tau + 1) / 2)
        model = [clenshaw(axis, tau) for axis in coefficients]
        worst = max(worst, math.dist(truth, model))
    return worst


def build_series(spk: Spk, name: str):
    chain, days = SERIES[name]
    count = math.ceil((END_JD - START_JD) / days)
    starts = [START_JD + i * days for i in range(count)]
    probe = random.Random(1).sample(starts, min(40, count))
    n = 5
    while max(
        segment_error(spk, chain, s, days, chebyshev_fit(spk, chain, s, days, n)) for s in probe
    ) > TARGET_ERROR_KM:
        n += 1
        if n > 40:
            raise SystemExit(f"{name}: no convergence; shorten the segment")
    fits = [chebyshev_fit(spk, chain, s, days, n) for s in starts]
    largest = max(abs(c) for fit in fits for axis in fit for c in axis)
    step = largest / (2**31 - 2)
    quantized = [[[round(c / step) for c in axis] for axis in fit] for fit in fits]
    worst = max(
        segment_error(spk, chain, s, days, [[q * step for q in axis] for axis in fit])
        for s, fit in zip(starts, quantized)
    )
    values = array.array("i", (q for fit in quantized for axis in fit for q in axis))
    layout = {
        "segmentDays": days,
        "segments": count,
        "coefficients": n,
        "kmPerUnit": step,
        "maxErrorKm": float(f"{worst:.3g}"),
    }
    return layout, values


def read_kernel_values(text: str) -> dict[str, list[float]]:
    """Parse numeric assignments inside \\begindata blocks. Later values win, as in SPICE."""
    values = {}
    for block in re.findall(r"\\begindata(.*?)(?:\\begintext|\Z)", text, re.S):
        for key, array_body, scalar in re.findall(r"(\w+)\s*=\s*(?:\(([^)]*)\)|([^\s(]+))", block):
            body = array_body or scalar
            try:
                values[key] = [float(v.replace("D", "E").replace("d", "e"))
                               for v in re.split(r"[\s,]+", body.strip())]
            except ValueError:
                continue
    return values


def nutation(pck: dict, naif_id: int) -> list[list[float]]:
    """Periodic terms: [RA, Dec and prime meridian amplitudes, angle, rate per century], degrees.

    SPICE defines RA += a sin(angle), Dec += d cos(angle) and W += w sin(angle).
    """
    ra, dec, pm = (pck.get(f"BODY{naif_id}_NUT_PREC_{key}", []) for key in ("RA", "DEC", "PM"))
    system = naif_id // 100
    angles = pck.get(f"BODY{system}_NUT_PREC_ANGLES", [])
    stride = int(pck.get(f"BODY{system}_MAX_PHASE_DEGREE", [1])[0]) + 1
    terms = []
    for i in range(max(len(ra), len(dec), len(pm))):
        amplitudes = [series[i] if i < len(series) else 0.0 for series in (ra, dec, pm)]
        if max(map(abs, amplitudes)) > 0.001:
            terms.append([*amplitudes, *angles[i * stride : i * stride + 2]])
    return terms


def build_physical() -> dict:
    pck = read_kernel_values((CACHE / "pck00011.tpc").read_text())
    gm = read_kernel_values((CACHE / "gm_de440.tpc").read_text())
    bodies = {}
    for name, naif_id in NAIF_IDS.items():
        radii = pck[f"BODY{naif_id}_RADII"]
        bodies[name] = {
            "naifId": naif_id,
            "equatorialRadiusKm": radii[0],
            "polarRadiusKm": radii[2],
            "gmKm3S2": gm[f"BODY{naif_id}_GM"][0],
            # Degrees at J2000, and degrees per Julian century.
            "poleRaDeg": pck[f"BODY{naif_id}_POLE_RA"][:2],
            "poleDecDeg": pck[f"BODY{naif_id}_POLE_DEC"][:2],
            "nutation": nutation(pck, naif_id),
            # Prime meridian at J2000 in degrees, then degrees per day (negative is retrograde)
            # and degrees per day squared.
            "primeMeridianDeg": pck[f"BODY{naif_id}_PM"][:3],
        }
    return {"sources": ["pck00011.tpc", "gm_de440.tpc"], "bodies": bodies}


def build_leap_seconds() -> dict:
    text = (CACHE / "naif0012.tls").read_text()
    table = re.search(r"DELTET/DELTA_AT\s*=\s*\((.*?)\)", text, re.S)[1]
    rows = re.findall(r"(\d+),\s*@(\d{4})-(JAN|JUL)-1", table)
    return {
        "source": "naif0012.tls",
        "taiMinusUtc": [
            [f"{year}-{'01' if month == 'JAN' else '07'}-01", int(offset)]
            for offset, year, month in rows
        ],
    }


def write_json(path: str, value) -> None:
    target = pathlib.Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(value, indent=2) + "\n")


def main() -> None:
    fetch_kernels()
    spk = Spk(CACHE / "de440s.bsp")
    payload = array.array("i")
    layouts = {}
    for name in SERIES:
        layout, values = build_series(spk, name)
        layouts[name] = {"offset": len(payload), **layout}
        payload.extend(values)
        print(f"{name:20} {layout}")
    if sys.byteorder == "big":
        payload.byteswap()
    data = payload.tobytes()
    output = pathlib.Path("public/data/ephemeris")
    output.mkdir(parents=True, exist_ok=True)
    (output / f"{VERSION}.bin").write_bytes(data)

    write_json("src/engines/astronomy/data/manifest.json", {
        "version": VERSION,
        "file": f"data/ephemeris/{VERSION}.bin",
        "bytes": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
        "provenance": {
            "organization": "NASA/JPL, distributed by NAIF",
            "dataset": "de440s.bsp",
            "url": KERNELS["de440s.bsp"],
            "sourceSha256": hashlib.sha256((CACHE / "de440s.bsp").read_bytes()).hexdigest(),
            "built": datetime.date.today().isoformat(),
            "frame": "Ecliptic and equinox of J2000; Solar System barycentre, "
                     "except moonFromEarth, which is geocentric",
            "timeScale": "TDB",
            "units": "km",
            "processing": "Refitted Chebyshev series, quantized to int32",
        },
        "startJd": START_JD,
        "series": layouts,
    })
    write_json("src/engines/astronomy/data/physical.json", build_physical())
    write_json("src/engines/time/leapSeconds.json", build_leap_seconds())
    print(f"Wrote {len(data):,} bytes")


if __name__ == "__main__":
    main()
