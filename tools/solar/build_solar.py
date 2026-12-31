#!/usr/bin/env python3
"""Build the record of observed sunspot groups and solar flares.

Outputs:
  public/data/solar/sunspots.bin                uint16 columns, one row per group per day
  public/data/solar/flares.json                 M and X class flares
  src/engines/astronomy/data/solar.json         layout, coverage, checksums and provenance

Standard library only. Run from the repository root: python3 tools/solar/build_solar.py
Yearly files are cached in tools/.cache/solar. Delete that folder to fetch newer observations.
"""

import array
import datetime
import hashlib
import json
import math
import pathlib
import re
import sys
import urllib.parse
import urllib.request

CACHE = pathlib.Path("tools/.cache/solar")
OUTPUT = pathlib.Path("public/data/solar")
EPOCH = datetime.date(1950, 1, 1)
THIS_YEAR = datetime.date.today().year
SPOTS = "http://solarcyclescience.com/AR_Database"
FLARES = ("https://www.ngdc.noaa.gov/stp/space-weather/solar-data/solar-features/"
          "solar-flares/x-rays/goes/xrs")
HEK = "https://www.lmsal.com/hek/her"
TENTHS_FROM = datetime.date(1980, 4, 28)
LONGEST_FLARE = 12 * 60  # minutes; longer entries in the reports are clerical errors
HEK_FROM = 2016  # NOAA's yearly reports are complete to 2015
KM2_PER_MILLIONTH = 2 * math.pi * 695_700**2 / 1e6  # of a solar hemisphere
SYNODIC_RATE = 360 / 27.2753  # degrees per day
# Typical length of each McIntosh class, degrees of longitude. 0 marks a single spot.
# Third letter of the class: how full of spots the middle of the group is.
COMPACT = {"I": 1, "C": 2}
LENGTH = {"A": 0, "H": 0, "B": 4, "C": 6, "D": 8, "E": 13, "F": 18}


def fetch(url: str, name: str) -> str:
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / name
    if not path.exists():
        print(f"Downloading {name}")
        request = urllib.request.Request(url, headers={"User-Agent": "infinity-solar-builder/1.0"})
        with urllib.request.urlopen(request, timeout=120) as response:
            path.write_bytes(response.read())
    return path.read_text("latin-1")


def next_month(date: datetime.date) -> datetime.date:
    return datetime.date(date.year + date.month // 12, date.month % 12 + 1, 1)


def hek(kind: str, source: str, first: datetime.date, after: datetime.date, fields: str) -> list:
    """Reports from one observer in the Heliophysics Event Knowledgebase, for one month."""
    url = HEK + "?" + urllib.parse.urlencode({
        "cosec": 2, "cmd": "search", "type": "column", "event_type": kind,
        "event_starttime": f"{first}T00:00:00", "event_endtime": f"{after}T00:00:00",
        "event_coordsys": "helioprojective", "x1": -1300, "x2": 1300, "y1": -1300, "y2": 1300,
        "result_limit": 1000, "param0": "FRM_Name", "op0": "=", "value0": source, "return": fields,
    })
    name = "hek" if kind == "fl" else "hek-regions"
    result = json.loads(fetch(url, f"{name}{first:%Y-%m}.json"))
    if result["overmax"]:
        raise SystemExit(f"HEK {first}: more results than one page holds")
    return result["result"]


def group_number(text: str) -> int:
    digits = re.sub(r"\D", "", text)
    return int(digits) % 65536 if digits else 0


def shape(mcintosh: str) -> tuple[int, int]:
    """Length in degrees and compactness, 0 to 2, from a class such as Fkc."""
    name = mcintosh.strip().upper()
    return LENGTH.get(name[:1], 0), COMPACT.get(name[2:3], 0)


def read_spots() -> list[tuple]:
    """Rows of (time in days, group, area, longitude, latitude, length, spots, meridian distance,
    compactness)."""
    rows = []
    for year in range(EPOCH.year, THIS_YEAR + 1):
        for line in fetch(f"{SPOTS}/g{year}.txt", f"g{year}.txt").splitlines():
            try:
                date = datetime.date(int(line[0:4]), int(line[4:6]), int(line[6:8]))
                time = (date - EPOCH).days + float(line[8:12])
                area, longitude, latitude = float(line[40:44]), float(line[57:62]), float(line[63:68])
                meridian = float(line[69:74])
            except ValueError:
                continue
            if area <= 0 or abs(latitude) > 60:
                continue
            spots = 0
            if year >= 1982:
                length, compact = shape(line[25:29])
                spots = int(line[35:39].strip() or 0)
            else:
                # No McIntosh class before 1982. Larger groups are nearly always bipolar.
                compact = 0
                length = 0 if area < 60 else min(16, 3 + math.sqrt(area) / 2.5)
            rows.append((time, group_number(line[12:20]), area, longitude % 360, latitude, length,
                         spots, meridian, compact))
    last = EPOCH + datetime.timedelta(int(max(row[0] for row in rows)) + 1)
    day = last.replace(day=1)
    while day <= datetime.date.today():
        after = next_month(day)
        for region in hek("ar", "NOAA SWPC Observer", day, after,
                          "event_starttime,hgs_x,hgs_y,hgc_x,ar_noaanum,ar_mcintoshcls,"
                          "ar_numspots,area_atdiskcenter"):
            date = datetime.date.fromisoformat(region["event_starttime"][:10])
            if not last <= date < after or not region["area_atdiskcenter"]:
                continue
            length, compact = shape(region["ar_mcintoshcls"] or "")
            rows.append(((date - EPOCH).days + 0.0, region["ar_noaanum"] % 65536,
                         region["area_atdiskcenter"] / KM2_PER_MILLIONTH, region["hgc_x"] % 360,
                         float(region["hgs_y"]), length, region["ar_numspots"] or 0,
                         float(region["hgs_x"]), compact))
        day = after
    return sorted(rows)


def central_longitudes(spots: list[tuple]) -> dict[int, tuple[float, float]]:
    """Carrington longitude facing Earth, by day: (time, degrees), from the records themselves."""
    return {int(row[0]): (row[0], row[3] - row[7]) for row in spots}


def minutes(date: datetime.date, clock: str) -> int:
    return (date - EPOCH).days * 1440 + int(clock[:2]) * 60 + int(clock[2:4])


def noaa_flares(year: int) -> list[dict]:
    found = []
    for line in fetch(f"{FLARES}/goes-xrs-report_{year}.txt", f"f{year}.txt").splitlines():
        match = re.match(r"31777(\d\d)(\d\d)(\d\d)\s+(\d{4})\D+(\d{4})\D?\s*(\d{4})?", line)
        size = re.search(r"\s([MX])\s*(\d+)\s", line[28:])
        if not match or not size:
            continue
        yy, month, day = (int(match[i]) for i in (1, 2, 3))
        date = datetime.date(1900 + yy if yy > 50 else 2000 + yy, month, day)
        place = re.search(r"([NS])(\d\d)([EW])(\d\d)", line)
        region = re.search(r"(?:GOES|G\d\d)\s+(?:[\d.]+E-\d\d\s+)?(\d{3,5})\b", line)
        start, end = minutes(date, match[4]), minutes(date, match[5])
        peak = minutes(date, match[6]) if match[6] else start
        # Classes were whole numbers until tenths came in on 28 April 1980, as in "M 14" for M1.4.
        whole = len(size[2]) == 1 or date < TENTHS_FROM
        strength = int(size[2]) / (1 if whole else 10)
        found.append({
            "start": start, "peak": peak, "end": end, "class": f"{size[1]}{strength:.1f}",
            "latitude": int(place[2]) * (1 if place[1] == "N" else -1) if place else None,
            "meridian": int(place[4]) * (1 if place[3] == "W" else -1) if place else None,
            "region": int(region[1]) if region else 0,
        })
    return found


def hek_flares(year: int) -> list[dict]:
    found = []
    for month in range(1, 13):
        first = datetime.date(year, month, 1)
        if first > datetime.date.today():
            break
        after = next_month(first)
        for flare in hek("fl", "SWPC", first, after, "event_starttime,event_peaktime,"
                         "event_endtime,fl_goescls,hgs_x,hgs_y,ar_noaanum"):
            size = flare["fl_goescls"] or ""
            if size[:1] not in ("M", "X"):
                continue
            start, peak, end = (
                (moment.date() - EPOCH).days * 1440 + moment.hour * 60 + moment.minute
                for moment in (datetime.datetime.fromisoformat(flare[f"event_{key}time"])
                               for key in ("start", "peak", "end")))
            if start // 1440 >= (after - EPOCH).days:
                continue
            # HEK writes 0, 0 when no position was reported.
            located = bool(flare["hgs_x"] or flare["hgs_y"])
            found.append({
                "start": start, "peak": peak, "end": end, "class": size,
                "latitude": flare["hgs_y"] if located else None,
                "meridian": flare["hgs_x"] if located else None,
                "region": flare["ar_noaanum"] or 0,
            })
    return found


def locate(flares: list[dict], spots: list[tuple]) -> list[list]:
    """Rows of [start, peak, end, class, latitude, Carrington longitude, region]."""
    centers = central_longitudes(spots)
    regions = {}
    for row in spots:
        regions[(int(row[0]), row[1])] = row
    result, seen = [], set()
    for flare in sorted(flares, key=lambda f: f["start"]):
        key = (flare["start"], flare["class"])
        if key in seen:
            continue
        seen.add(key)
        # Reports past midnight carry the clock time only.
        peak = flare["peak"] + (1440 if flare["peak"] < flare["start"] else 0)
        end = max(flare["end"] + (1440 if flare["end"] < flare["start"] else 0), peak + 1)
        if float(flare["class"][1:]) < 1:  # a few C flares are written as M0.9
            continue
        if not 0 <= peak - flare["start"] <= LONGEST_FLARE:
            continue
        if end - flare["start"] > LONGEST_FLARE:
            end = 2 * peak - flare["start"] + 1  # unknown, so the fall is as long as the rise
        latitude = longitude = None
        day = flare["start"] // 1440
        # Regions passed 10000 in 2002, and some lists drop the leading digit.
        numbers = {flare["region"], flare["region"] + 10000}
        near = next((regions[(d, n)] for d in (day, day + 1, day - 1, day + 2) for n in numbers
                     if (d, n) in regions), None) if flare["region"] else None
        if flare["meridian"] is not None and day in centers:
            time, center = centers[day]
            longitude = center - SYNODIC_RATE * (flare["start"] / 1440 - time) + flare["meridian"]
            latitude = flare["latitude"]
        elif near:
            longitude, latitude = near[3], near[4]
        result.append([flare["start"], peak, end, flare["class"],
                       None if latitude is None else round(latitude),
                       None if longitude is None else round(longitude % 360), flare["region"]])
    return result


def main() -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    spots = read_spots()
    # Columns compress far better than rows.
    columns = [
        [round(row[0] * 2) for row in spots],  # half days, so noon and midnight are exact
        [row[1] for row in spots],
        [min(round(row[2]), 65535) for row in spots],
        [round(row[3] * 100) % 36000 for row in spots],
        [round((row[4] + 90) * 100) for row in spots],
        # Bits: 2 for compactness, 6 for length, 8 for the number of spots.
        [(row[8] << 14) + (round(row[5]) << 8) + min(row[6], 255) for row in spots],
    ]
    values = array.array("H", (value for column in columns for value in column))
    if sys.byteorder == "big":
        values.byteswap()
    data = values.tobytes()
    (OUTPUT / "sunspots.bin").write_bytes(data)

    years = range(1975, HEK_FROM)
    flares = [f for year in years for f in noaa_flares(year)]
    flares += [f for year in range(HEK_FROM, THIS_YEAR + 1) for f in hek_flares(year)]
    rows = locate(flares, spots)
    text = json.dumps(rows, separators=(",", ":"))
    (OUTPUT / "flares.json").write_text(text)

    located = sum(row[4] is not None for row in rows)
    print(f"{len(spots):,} spot rows, {len(data):,} bytes, to {EPOCH + datetime.timedelta(spots[-1][0])}")
    print(f"{len(rows):,} flares, {sum(r[3][0] == 'X' for r in rows)} X class, {located:,} located")
    pathlib.Path("src/engines/astronomy/data/solar.json").write_text(json.dumps({
        "built": datetime.date.today().isoformat(),
        "epoch": EPOCH.isoformat(),
        "sunspots": {
            "file": "data/solar/sunspots.bin", "rows": len(spots), "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(),
            "lastDay": spots[-1][0],
            "sources": ["Royal Greenwich Observatory and USAF/NOAA sunspot data, compiled by "
                        f"D. Hathaway, {SPOTS}", f"NOAA SWPC daily region reports through the HEK, {HEK}"],
        },
        "flares": {
            "file": "data/solar/flares.json", "rows": len(rows),
            "sha256": hashlib.sha256(text.encode()).hexdigest(),
            "sources": [f"NOAA NCEI GOES X-ray reports 1975 to 2015, {FLARES}",
                        f"NOAA SWPC reports from 2016 through the HEK, {HEK}"],
        },
    }, indent=2) + "\n")


if __name__ == "__main__":
    main()
