# Visual engineering

Covers techniques in use. Add an entry when a technique is implemented (PRD section 14).

## Analytic eclipse shadows

- **Purpose:** the Moon's shadow on Earth and Earth's shadow on the Moon, with soft edges.
- **Principle:** from each surface point the Sun and the blocking body are two discs. Direct light is scaled by the uncovered fraction of the Sun's disc, using the area of overlap of two circles. Umbra, penumbra and annular eclipses all follow from this.
- **Method:** `eclipseMaterial.ts` extends the standard material. Angles are divided by the Sun's angular radius, which keeps float32 precise.
- **Compatibility:** plain WebGL 2.
- **Cost:** a few trigonometric operations per pixel, on Earth and the Moon only. No extra pass or texture.
- **Limits:** one blocking body per receiver; both treated as spheres; off in map mode. The red glow on an eclipsed Moon is artistic: thousands of times brighter than reality, because the renderer has no HDR exposure yet.
- **Fallback:** setting the occluder radius to 0 restores standard lighting.
- **Pitfall:** three.js caches programs by the source text of `onBeforeCompile`. Any value baked into the shader must also be in `customProgramCacheKey`.

## Orbit lines

- **Purpose:** show each body's current path.
- **Principle:** the closed two-body ellipse through the body's current position and velocity.
- **Method:** 256 segments per orbit, in one draw call, rebuilt each frame relative to the camera. The first point is the body itself, so the line always meets it.
- **Limits:** one pixel wide. Real paths deviate from the ellipse over time, most visibly for the Moon. Lines fade near a body.

## Logarithmic depth

- **Purpose:** one depth buffer from 1 km to 10^11 km.
- **Limits:** disables early depth rejection. Custom shaders must keep three.js's log-depth chunks.
