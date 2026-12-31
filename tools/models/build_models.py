#!/usr/bin/env python3
"""Build the Voyager model from NASA's published 3D model.

Outputs:
  public/data/models/voyager.glb                 geometry unchanged, colour maps as JPEG
  src/engines/rendering/data/models.json         provenance and checksums

Removes a stray helper cube that the original file contains. Needs ffmpeg; otherwise standard
library only. Run from the repository root: python3 tools/models/build_models.py
"""

import hashlib
import json
import pathlib
import struct
import subprocess
import urllib.request

SOURCE = ("https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/v/Voyager.glb")
PAGE = "https://science.nasa.gov/resource/voyager-3d-model/"
SHA256 = "5338241f2e89e9cfe3ebb82f519b4cad64c97e66883cccba6fdda98667aec731"
CACHE = pathlib.Path("tools/.cache/models/Voyager.glb")
OUTPUT = pathlib.Path("public/data/models/voyager.glb")
MANIFEST = pathlib.Path("src/engines/rendering/data/models.json")
STRAY_MESH = "Cube.004"
SMALL_IMAGE_BYTES = 1000


def fetch() -> bytes:
    if not CACHE.exists():
        CACHE.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(SOURCE, timeout=120) as response:
            CACHE.write_bytes(response.read())
    data = CACHE.read_bytes()
    if hashlib.sha256(data).hexdigest() != SHA256:
        raise SystemExit("Voyager.glb has changed at its source. Review it before use.")
    return data


def to_jpeg(png: bytes) -> bytes:
    return subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-f", "png_pipe", "-i", "-", "-q:v", "3",
         "-pix_fmt", "yuvj444p", "-map_metadata", "-1", "-f", "mjpeg", "-"],
        input=png, stdout=subprocess.PIPE, check=True).stdout


def main() -> None:
    data = fetch()
    json_length = struct.unpack("<I", data[12:16])[0]
    gltf = json.loads(data[20:20 + json_length])
    binary = data[20 + json_length + 8:]

    stray = next(i for i, mesh in enumerate(gltf["meshes"]) if mesh["name"] == STRAY_MESH)
    if stray != len(gltf["meshes"]) - 1:
        raise SystemExit("The stray cube is expected to be the last mesh.")
    gltf["meshes"].pop()
    for node in gltf["nodes"]:
        if node.get("mesh") == stray:
            del node["mesh"]

    # Copy only what is still used, in a stable order.
    accessors, views, packed = [], [], bytearray()
    accessor_ids, view_ids = {}, {}

    def add_view(index: int, content: bytes | None = None) -> int:
        if index not in view_ids:
            view = dict(gltf["bufferViews"][index])
            start = view.get("byteOffset", 0)
            content = content or binary[start:start + view["byteLength"]]
            packed.extend(b"\0" * (-len(packed) % 4))
            view.update(byteOffset=len(packed), byteLength=len(content), buffer=0)
            packed.extend(content)
            view_ids[index] = len(views)
            views.append(view)
        return view_ids[index]

    def add_accessor(index: int) -> int:
        if index not in accessor_ids:
            accessor = dict(gltf["accessors"][index])
            accessor["bufferView"] = add_view(accessor["bufferView"])
            accessor_ids[index] = len(accessors)
            accessors.append(accessor)
        return accessor_ids[index]

    triangles = 0
    for mesh in gltf["meshes"]:
        for part in mesh["primitives"]:
            triangles += gltf["accessors"][part["indices"]]["count"] // 3
            part["indices"] = add_accessor(part["indices"])
            part["attributes"] = {k: add_accessor(v) for k, v in part["attributes"].items()}
    for image in gltf["images"]:
        view = gltf["bufferViews"][image["bufferView"]]
        content = binary[view.get("byteOffset", 0):][:view["byteLength"]]
        if len(content) > SMALL_IMAGE_BYTES:  # The tiny one holds transparency.
            content = to_jpeg(content)
            image["mimeType"] = "image/jpeg"
        image["bufferView"] = add_view(image["bufferView"], content)
    packed.extend(b"\0" * (-len(packed) % 4))
    gltf.update(accessors=accessors, bufferViews=views, buffers=[{"byteLength": len(packed)}])

    text = json.dumps(gltf, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    result = (struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(packed))
              + struct.pack("<I4s", len(text), b"JSON") + text
              + struct.pack("<I4s", len(packed), b"BIN\0") + packed)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_bytes(result)
    MANIFEST.write_text(json.dumps({"voyager": {
        "file": "data/models/voyager.glb", "bytes": len(result),
        "sha256": hashlib.sha256(result).hexdigest(), "triangles": triangles,
        "source": PAGE, "sourceFile": SOURCE, "sourceSha256": SHA256,
        "credit": "NASA",
    }}, indent=2) + "\n")
    print(f"{OUTPUT}: {len(result):,} bytes, {triangles:,} triangles")


if __name__ == "__main__":
    main()
