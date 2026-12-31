"""Minimal reader for SPK type 2 segments (Chebyshev position), standard library only.

Format reference: NAIF "SPK Required Reading" and "DAF Required Reading".
"""

import mmap
import pathlib
import struct

SECONDS_PER_DAY = 86400.0
J2000_JD = 2451545.0


class Spk:
    def __init__(self, path: pathlib.Path):
        with path.open("rb") as file:
            self.data = mmap.mmap(file.fileno(), 0, access=mmap.ACCESS_READ)
        if self.data[:7] != b"DAF/SPK" or self.data[88:96] != b"LTL-IEEE":
            raise ValueError(f"{path} is not a little-endian SPK file")
        self.segments = {}
        record = struct.unpack_from("<i", self.data, 76)[0]
        while record:
            base = (record - 1) * 1024
            next_record, _, count = struct.unpack_from("<3d", self.data, base)
            for i in range(int(count)):
                _, _, target, center, frame, kind, first, last = struct.unpack_from(
                    "<2d6i", self.data, base + 24 + i * 40
                )
                if kind != 2 or frame != 1:
                    raise ValueError(f"Segment {target}/{center}: unsupported type {kind} or frame {frame}")
                init, interval, size, n = struct.unpack_from("<4d", self.data, (last - 4) * 8)
                self.segments[(target, center)] = (first, init, interval, int(size), int(n))
            record = int(next_record)

    def position(self, target: int, center: int, jd_tdb: float) -> tuple[float, float, float]:
        """Position in km, ICRF equatorial axes."""
        first, init, interval, size, n = self.segments[(target, center)]
        seconds = (jd_tdb - J2000_JD) * SECONDS_PER_DAY - init
        index = min(int(seconds // interval), n - 1)
        if index < 0 or seconds > n * interval:
            raise ValueError(f"JD {jd_tdb} is outside the kernel")
        record = struct.unpack_from(f"<{size}d", self.data, (first - 1 + index * size) * 8)
        tau = 2 * (seconds - index * interval) / interval - 1
        terms = (size - 2) // 3
        return tuple(
            clenshaw(record[2 + axis * terms : 2 + (axis + 1) * terms], tau) for axis in range(3)
        )


def clenshaw(coefficients, tau: float) -> float:
    b1 = b2 = 0.0
    for c in reversed(coefficients[1:]):
        b1, b2 = 2 * tau * b1 - b2 + c, b1
    return tau * b1 - b2 + coefficients[0]
