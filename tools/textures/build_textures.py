#!/usr/bin/env python3
"""Build planet textures and the Saturn ring profile from public agency data.

Outputs:
  public/data/textures/<name>-<width>.jpg       equirectangular, east positive, 0 degrees centred
  src/engines/rendering/data/textures.json      provenance, checksums and mean brightness
  src/engines/rendering/data/saturnRings.json   ring transmission against radius

Needs ffmpeg for image decoding and encoding; otherwise standard library only.
Run from the repository root: python3 tools/textures/build_textures.py
Sources (about 65 MB) are downloaded once into tools/.cache/textures.
"""

import datetime
import hashlib
import json
import math
import pathlib
import subprocess
import urllib.parse
import urllib.request

CACHE = pathlib.Path("tools/.cache/textures")
OUTPUT = pathlib.Path("public/data/textures")
DATA = pathlib.Path("src/engines/rendering/data")
WIDTHS = (4096, 2048)
USGS = "https://planetarymaps.usgs.gov/cgi-bin/mapserv"
GIBS = "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi"
SVS = "https://assets.science.nasa.gov/content/dam/science/cds/svs"
RINGS = ("https://pds-rings.seti.org/holdings/volumes/VG_28xx/VG_2801/EASYDATA/KM020/PS1P01.TAB")
# One equinox day, so both poles are sunlit. Several satellites, so gaps and sun glint cancel.
CLOUD_DATE = "2024-03-20"
CLOUD_LAYERS = [f"{name}_CorrectedReflectance_TrueColor"
                for name in ("VIIRS_SNPP", "VIIRS_NOAA20", "MODIS_Terra", "MODIS_Aqua")]


def wms(base: str, layer: str, width: int = 4096, **extra: str) -> str:
    return base + "?" + urllib.parse.urlencode({
        **extra, "SERVICE": "WMS", "VERSION": "1.1.1", "REQUEST": "GetMap", "LAYERS": layer,
        "STYLES": "", "SRS": "EPSG:4326", "BBOX": "-180,-90,180,90",
        "WIDTH": width, "HEIGHT": width // 2, "FORMAT": "image/jpeg",
    })


def usgs(path: str, layer: str) -> str:
    return wms(USGS, layer, map=f"/maps/{path}_simp_cyl.map")


# name: (url, credit, description)
COLOR_MAPS = {
    "mercury": (usgs("mercury/mercury", "MESSENGER"),
                "NASA/Johns Hopkins APL/Carnegie Institution of Washington; USGS Astrogeology",
                "MESSENGER monochrome mosaic"),
    "moon": (f"{SVS}/a000000/a004700/a004720/lroc_color_16bit_srgb_4k.tif",
             "NASA's Scientific Visualization Studio; LROC WAC, NASA/GSFC/Arizona State University",
             "LRO colour mosaic, CGI Moon Kit"),
    "mars": (usgs("mars/mars", "MDIM21_color"), "NASA/JPL/USGS Astrogeology",
             "Viking colourized mosaic, MDIM 2.1"),
    "jupiter": (usgs("jupiter/jupiter", "CASSINI"), "NASA/JPL/Space Science Institute; USGS Astrogeology",
                "Cassini map, 11 and 12 December 2000 (PIA07782)"),
    "saturn": (usgs("saturn/saturn", "CASSINI"), "NASA/JPL/Space Science Institute; USGS Astrogeology",
               "Cassini colour map"),
    "earth": (wms(GIBS, "BlueMarble_NextGeneration"), "NASA Earth Observatory, Reto Stockli; NASA GIBS",
              "Blue Marble Next Generation, cloud-free surface"),
}
NIGHT = (wms(GIBS, "VIIRS_Black_Marble", TIME="2016-01-01"), "NASA Earth Observatory; NASA GIBS",
         "Black Marble 2016 city lights")


def fetch(url: str, name: str) -> pathlib.Path:
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / name
    if not path.exists():
        print(f"Downloading {name}")
        partial = CACHE / f"{name}.part"
        # Some agency servers refuse Python's default client name.
        request = urllib.request.Request(url, headers={"User-Agent": "infinity-texture-builder/1.0"})
        with urllib.request.urlopen(request, timeout=300) as response:
            partial.write_bytes(response.read())
        if partial.read_bytes()[:5] in (b"<?xml", b"<html", b"<!DOC"):
            raise SystemExit(f"{name}: the server returned a message instead of an image")
        partial.rename(path)
    return path


def decode(path: pathlib.Path, width: int) -> bytes:
    """RGB bytes at the given width; height is half the width."""
    return subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-i", path, "-vf", f"scale={width}:{width // 2}:flags=area",
         "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], check=True, capture_output=True).stdout


def encode(pixels: bytes, width: int, target: pathlib.Path, quality: int) -> None:
    """4:4:4 JPEG, because the packed Earth map keeps unrelated data in each channel."""
    subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
         "-s", f"{width}x{width // 2}", "-i", "-", "-pix_fmt", "yuvj444p", "-q:v", str(quality),
         "-map_metadata", "-1", "-bitexact", target], input=pixels, check=True)


LINEAR = [(v / 255 / 12.92) if v <= 10 else ((v / 255 + 0.055) / 1.055) ** 2.4 for v in range(256)]


def mean_luminance(pixels: bytes, width: int) -> float:
    """Area-weighted mean linear luminance of the globe."""
    total = weight_sum = 0.0
    for y in range(0, width // 2, 4):
        weight = math.cos(math.pi * ((y + 0.5) / (width // 2) - 0.5))
        row = pixels[y * width * 3 : (y + 1) * width * 3]
        for channel, share in enumerate((0.2126, 0.7152, 0.0722)):
            values = row[channel::12]
            total += weight * share * sum(LINEAR[v] for v in values) / len(values)
        weight_sum += weight
    return total / weight_sum


def cloud_cover(surface: bytes, width: int) -> bytearray:
    """Cloud opacity from one day of imagery: how much whiter each pixel is than clear ground.

    The least white view wins, which removes sun glint and the seams between orbits. Snow and
    sea ice cannot be told from cloud here, so polar cover is approximate.
    """
    height = width // 2
    views = [decode(fetch(wms(GIBS, layer, 2048, TIME=CLOUD_DATE), f"{layer}.jpg"), width)
             for layer in CLOUD_LAYERS]
    result = bytearray(width * height)
    # Compression darkens pixels beside a gap, so a view counts only if its surroundings have data.
    margin = 6 * width // 2048
    reach = [0, *(3 * d * s for d in (margin, margin * width) for s in (-1, 1))]
    size = len(surface)
    for i in range(width * height):
        o = i * 3
        around = [(o + step) % size for step in reach]
        whiteness = [min(v[o], v[o + 1], v[o + 2]) for v in views
                     if all(v[a] + v[a + 1] + v[a + 2] > 12 for a in around)]
        whiteness = whiteness or [min(v[o], v[o + 1], v[o + 2]) for v in views
                                  if v[o] + v[o + 1] + v[o + 2] > 12]
        if whiteness:
            ground = max(28, min(150, min(surface[o], surface[o + 1], surface[o + 2]) + 20))
            opacity = (min(whiteness) - ground) / (225 - ground)
            result[i] = round(255 * max(0.0, min(1.0, opacity)))
    # Each daily image starts and ends at the date line, 24 hours apart. Mirror both sides into
    # each other so the join has no straight edge.
    blend = width // 60
    for row in range(0, width * height, width):
        for x in range(blend):
            left, right = row + x, row + width - 1 - x
            share = 0.5 * (1 - x / blend)
            a, b = result[left], result[right]
            result[left] = round(a + (b - a) * share)
            result[right] = round(b + (a - b) * share)
    # Imagery stops at the unlit polar caps. Blend to the mean of the last complete rows.
    start, end = round(height * 11 / 180), round(height * 16 / 180)
    for flip in (False, True):
        rows = [height - 1 - y if flip else y for y in range(end)]
        edge = rows[start:end]
        mean = sum(sum(result[y * width : (y + 1) * width]) for y in edge) / (width * len(edge))
        for distance, y in enumerate(rows):
            keep = max(0.0, (distance - start) / (end - start))
            for i in range(y * width, (y + 1) * width):
                result[i] = round(mean + (result[i] - mean) * keep)
    return result


def earth_layers(width: int) -> bytes:
    """Red: city lights. Green: cloud opacity. Blue: water."""
    surface = decode(CACHE / "earth", width)
    night = decode(fetch(NIGHT[0], "earth-night"), width)
    clouds = cloud_cover(surface, width)
    packed = bytearray(width * width // 2 * 3)
    for i in range(width * width // 2):
        o = i * 3
        r, g, b = night[o : o + 3]
        # Moonlit ground in the source is blue; lamps are warm or white.
        packed[o] = max(0, min(255, round((r - 0.8 * b - 8) * 2.2))) if r < 190 else 255
        packed[o + 1] = clouds[i]
        r, g, b = surface[o : o + 3]
        packed[o + 2] = 255 if b > r + 6 and b > g + 3 and r < 60 else 0
    return bytes(packed)


def write_map(name: str, width: int, pixels: bytes, quality: int) -> dict:
    target = OUTPUT / f"{name}-{width}.jpg"
    encode(pixels, width, target, quality)
    data = target.read_bytes()
    print(f"{target.name:24} {len(data):>10,} bytes")
    return {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}


def build_rings() -> dict:
    rows = [[float(v) for v in line.split(",")]
            for line in fetch(RINGS, "PS1P01.TAB").read_text().splitlines()]
    # The D ring is far below the noise, so nothing is drawn inside the C ring edge.
    rows = [row for row in rows if 74_500 <= row[0] <= 140_800]
    noise = 0.02
    return {
        "source": "Voyager 2 PPS delta Scorpii occultation, 25 August 1981, PDS VG_2801 "
                  "EASYDATA/KM020/PS1P01.TAB, 20 km resolution, 0.264 micrometres",
        "url": RINGS,
        "innerKm": rows[0][0],
        "outerKm": rows[-1][0],
        # exp(-normal optical depth), 0 to 255. The source marks opaque rings with 99.
        "transmission": [round(255 * math.exp(-(tau if tau > noise else 0.0)))
                         for tau in (row[3] for row in rows)],
    }


def main() -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    DATA.mkdir(parents=True, exist_ok=True)
    maps = {}
    for name, (url, credit, description) in COLOR_MAPS.items():
        source = fetch(url, name)
        files = {}
        for width in WIDTHS:
            pixels = decode(source, width)
            files[str(width)] = write_map(name, width, pixels, 4)
        maps[name] = {"description": description, "credit": credit, "url": url,
                      "sourceSha256": hashlib.sha256(source.read_bytes()).hexdigest(),
                      "meanLuminance": round(mean_luminance(pixels, width), 4), "files": files}
    maps["earth-layers"] = {
        "description": f"{NIGHT[2]}; clouds of {CLOUD_DATE} derived from VIIRS and MODIS "
                       "imagery; water mask from Blue Marble",
        "credit": NIGHT[1], "url": NIGHT[0],
        "files": {str(w): write_map("earth-layers", w, earth_layers(w), 4) for w in WIDTHS},
    }
    (DATA / "textures.json").write_text(json.dumps(
        {"built": datetime.date.today().isoformat(), "maps": maps}, indent=2) + "\n")
    (DATA / "saturnRings.json").write_text(json.dumps(build_rings(), separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
