# Performance

## Baseline: Phase 0, 2026-12-31

| Measure | Value |
| --- | --- |
| Hardware | Apple M5 MacBook Pro, 16 GB |
| Browser | Headless Google Chrome, ANGLE Metal |
| Resolution | 1440 x 900, pixel ratio 1 |
| Scene | Opening view of Earth |
| Frame rate | 60 fps (capped at 60 Hz) |
| Frame time | Median 16.7 ms, 95th percentile 17.2 ms |
| Draw calls and triangles | 2 and 16,128 |
| JavaScript | 1,158 kB, 317 kB gzipped |

The frame cap hides the remaining headroom, so this shows only that the scene meets the target. It does not cover a visible window, a Retina pixel ratio of 2, or GPU time.

To repeat: `npm run test:e2e` prints a `Performance:` line. In the application, press `P`.
