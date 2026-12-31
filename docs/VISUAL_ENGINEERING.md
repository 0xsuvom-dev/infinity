# Visual engineering

Covers techniques in use. Add an entry when a technique is implemented (PRD section 14).

## Analytic eclipse shadows

- **Purpose:** the Moon's shadow on Earth and Earth's shadow on the Moon, with soft edges.
- **Principle:** from each surface point the Sun and the blocking body are two discs. Direct light is scaled by the uncovered fraction of the Sun's disc, using the area of overlap of two circles. Umbra, penumbra and annular eclipses all follow from this.
- **Method:** `sunlight.ts` holds the shared function; `surfaceMaterial.ts` adds it to the standard material. Angles are divided by the Sun's angular radius, which keeps float32 precise.
- **Compatibility:** plain WebGL 2.
- **Cost:** a few trigonometric operations per pixel, on Earth and the Moon only. No extra pass or texture.
- **Limits:** one blocking body per receiver; both treated as spheres; off in map mode. The red glow on an eclipsed Moon is artistic: thousands of times brighter than reality, because exposure stays set for the sunlit Moon.
- **Fallback:** setting the occluder radius to 0 restores standard lighting.
- **Pitfall:** three.js caches programs by the source text of `onBeforeCompile`. Pass such values as `material.defines`, which are part of the cache key.

## Exposure and HDR output

- **Purpose:** real sunlight is 6,000 times weaker at Neptune than at Mercury, and the Sun's disc is 46,000 times brighter than sunlit white.
- **Principle:** the camera meters for the focused body's distance and measured albedo. Other bodies keep their true brightness relative to it.
- **Method:** `exposure.ts` multiplies light before it reaches a half-float buffer, and three.js tone-maps the whole frame once. Exposure changes evenly in stops over about half a second.
- **Limits:** the Sun is capped at 40 times white. The map lights every body equally.

## The Sun

- **Purpose:** a blazing Sun whose spots and flares are the real ones for the date.
- **Principle:** spot places and areas, limb darkening, and flare times, places and classes come from records. Colour, cell size, prominences and corona are illustrative, as through a solar filter. The real disc is white and almost smooth, and the corona is a million times fainter.
- **Method:** `sunspots.ts` writes groups into a small float texture. `sunMaterial.ts` loops over groups and then only over the spots of a group that is near the pixel, so edges stay sharp at any zoom. The corona is computed from how close each view ray passes to the Sun. `flareLoops.ts` adds arches above a flare.
- **Rule:** the texture never gets darker than orange, so nothing but a recorded spot looks like one.
- **Away from the Sun:** the filter look fades out when the camera is exposed for a planet, which leaves the white disc and its spots.
- **Safety:** flares are not drawn faster than 1 hour per second, where they would flash. Reduced motion stops the surface animation.
- **Limits:** the shape of single spots is a typical layout. The far side shows no activity, because it was not observed.

## Glare

- **Purpose:** show light that is too bright for a display.
- **Method:** three.js's `UnrealBloomPass` through `renderer.setEffects`, above a threshold no sunlit surface reaches.
- **Cost and fallback:** 13 small passes. Off in the Low preset.

## Atmospheres

- **Purpose:** the blue limb of Earth, dust on Mars, haze over Venus, and reddened terminators.
- **Principle:** single Rayleigh and Henyey-Greenstein scattering, marched along each view ray. Depth towards the Sun uses Schuler's closed-form Chapman approximation, so there is no inner loop.
- **Method:** `atmosphere.ts` draws a shell in the body's unit frame, where an oblate planet is a sphere. The surface shader dims and reddens sunlight with the same coefficients.
- **Cost:** 6 to 32 samples per pixel, by preset. Off is available.
- **Limits:** no multiple scattering; the camera must stay outside the shell.

## Saturn's rings

- **Purpose:** real ring structure and shadows.
- **Principle:** single scattering by a thin layer, with separate forms for the lit and unlit side. Opacity is Voyager 2's stellar occultation profile.
- **Method:** `rings.ts`. Both shadows are one ray test each: ring plane from the surface, sphere from the ring.
- **Limits:** ring colour and backscatter strength are illustrative. No spokes, moons or opposition surge.

## Orbit lines

- **Purpose:** show each body's current path.
- **Principle:** the closed two-body ellipse through the body's current position and velocity.
- **Method:** 256 segments per orbit, in one draw call, rebuilt each frame relative to the camera. The first point is the body itself, so the line always meets it.
- **Limits:** one pixel wide. Real paths deviate from the ellipse over time, most visibly for the Moon. Lines fade near a body.

## Logarithmic depth

- **Purpose:** one depth buffer from 1 m to 10^11 km.
- **Limits:** disables early depth rejection. Custom shaders must keep three.js's log-depth chunks.

## Voyager 2

- **Purpose:** fly beside the real spacecraft at true scale.
- **Method:** `spacecraft.ts` builds the model from published dimensions, in metres. `MissionPath.tsx` draws the path around the Sun, and around the planet during an encounter; the part ahead is dimmer.
- **Principle:** the camera meters for the spacecraft as for a planet, so both are exposed alike.
- **Limits:** no self-shadowing, shadows from planets or reflections. The path is hidden within 1,000 km of the spacecraft.
