# Performance

## Phase 2 visual core, 2026-12-31

Apple M5 MacBook Pro, 16 GB. Headless Chrome, 1440 x 900 at pixel ratio 2. With the normal 60 Hz cap, the High preset holds 60 fps in the Earth and map views (95th percentile 17.4 and 17.7 ms). WebKit also reads 60 fps.

Frame times without the cap show the headroom. The camera is as close as it goes, which is the worst case. The budget for 60 fps is 16.7 ms.

| Preset | Earth, median and 95th percentile | Saturn, median and 95th percentile | Sun, median and 95th percentile |
| --- | --- | --- | --- |
| Low | 2.2 and 2.4 ms | 0.7 and 2.4 ms | 2.4 and 3.5 ms |
| Medium | 4.7 and 5.0 ms | 2.5 and 3.7 ms | 7.0 and 8.3 ms |
| High (default) | 9.4 and 10.8 ms | 4.9 and 6.1 ms | 11.5 and 12.3 ms |
| Ultra | 13.9 and 14.9 ms | 4.9 and 6.1 ms | 12.6 and 13.9 ms |

Voyager 2 views, uncapped, High preset: launch 4.8 and 5.1 ms, Saturn flyby 4.8 and 5.4 ms, whole path 3.6 and 3.9 ms (median and 95th percentile). At most 59 draw calls. Its path file is 23 kB, loaded on demand.

- Atmosphere samples are the main cost on Earth. Resolution is next.
- Draw calls: 21 for Earth, 30 for the map, now counting every bloom pass. Triangles: 182,414 and 474,766.
- JavaScript is 1,272 kB (356 kB gzipped). Base maps are 2.8 MB for all six bodies; a 4K map adds up to 3.2 MB when its body is in focus.
- The solar record is 2.2 MB (about 0.95 MB compressed) and loads after the first view.
- Not measured: battery use, heat, long sessions and other graphics hardware.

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
