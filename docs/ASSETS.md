# Assets

No third-party fonts or audio are included. The interface uses system fonts, and all sounds are generated in the browser (`flightSound.ts`).

| Asset | Origin | Licence |
| --- | --- | --- |
| `public/favicon.svg` | Made for this project | Project-owned |
| `public/data/textures/*.jpg` | NASA and USGS, listed below | See usage terms |
| `src/engines/rendering/data/saturnRings.json` | NASA Planetary Data System, Ring-Moon Systems Node | See usage terms |
| `public/data/solar/*` | Royal Greenwich Observatory, USAF and NOAA observations, listed in [data sources](DATA_SOURCES.md) | No licence is stated on the source pages. USAF and NOAA data are US government work. Credit D. Hathaway, Solar Cycle Science, for the sunspot compilation |
| `public/data/missions/voyager-2.bin` | NASA/JPL Horizons | See usage terms |
| `public/data/models/voyager.glb` | [NASA Voyager 3D model](https://science.nasa.gov/resource/voyager-3d-model/). Built by `python3 tools/models/build_models.py`, which checks the source's SHA-256 | See usage terms. Credit: NASA. Changes: a stray cube removed, colour maps converted to JPEG. Shine is derived from colour in `spacecraft.ts` |
| Player's ship, rocks, gates and explosion | Built in code (`ship.ts`, `flightView.ts`) | Project-owned, invented |

## Surface maps

Built by `python3 tools/textures/build_textures.py`, which needs ffmpeg. Source addresses and checksums are in `src/engines/rendering/data/textures.json`.

| Map | Source | Credit | Changes |
| --- | --- | --- | --- |
| mercury | MESSENGER monochrome mosaic, USGS WMS | NASA/Johns Hopkins APL/Carnegie Institution of Washington; USGS Astrogeology | Resized |
| moon | CGI Moon Kit 2025 colour map | NASA's Scientific Visualization Studio; LROC, NASA/GSFC/Arizona State University | Resized, 16 to 8 bit |
| mars | Viking colourized mosaic MDIM 2.1, USGS WMS | NASA/JPL/USGS Astrogeology | Resized |
| jupiter | Cassini map PIA07782, USGS WMS | NASA/JPL/Space Science Institute | Resized |
| saturn | Cassini map, USGS WMS | NASA/JPL/Space Science Institute | Resized |
| earth | Blue Marble Next Generation, NASA GIBS | NASA Earth Observatory, Reto Stockli | Resized |
| earth-layers | Black Marble 2016; VIIRS and MODIS imagery of 20 March 2024; Blue Marble; NASA GIBS | NASA Earth Observatory; NASA GIBS | City lights, cloud opacity and water derived from the images and packed into one file |

## Usage terms

- NASA's media guidelines say NASA imagery, including texture maps and 3D models, is generally not under US copyright. It must be credited and must not suggest endorsement.
- USGS lists MDIM 2.1 as "Public domain" with no use constraints. The equivalent page for the other USGS-served maps has not been checked.
- Before public release: confirm the terms of the Greenwich sunspot data, check the remaining USGS pages and the JPL and Space Science Institute image policies, and show these credits in the application (AC-016).

Add a row with source, author, licence and changes when adding an asset.
