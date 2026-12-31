# Performance

## Phase 1, 2026-12-31

Same hardware, browser and resolution as the baseline below.

| Measure | Earth view | Map |
| --- | --- | --- |
| Frame rate (capped at 60 Hz) | 60 fps | 60 fps |
| Frame time, median and 95th percentile | 16.6 and 17.3 ms | 16.7 and 17.2 ms |
| Draw calls | 5 | 12 |
| Triangles | 48,384 | 161,280 |

JavaScript is 1,187 kB (328 kB gzipped). The ephemeris is 1,145 kB (898 kB gzipped). Calculating one year of events takes about 9 ms, on the main thread, when the calendar opens.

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
