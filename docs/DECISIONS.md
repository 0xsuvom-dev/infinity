# Engineering decisions

### 1. TypeScript 6.0.3, not 7.1 (2026-12-31)
typescript-eslint 8.79.0 supports TypeScript below 6.1.0. Upgrade when its peer range includes version 7.

### 2. Drei, GSAP, Rapier and CesiumJS are not installed yet (2026-12-31)
Nothing in Phase 0 uses them. Drei's `OrbitControls` works in float32 scene space around a scene target, which conflicts with a camera fixed at the render origin. GSAP arrives with Phase 2 and Rapier with Phase 4.

### 3. True scale from the first scene (2026-12-31)
Bodies are drawn at physical size and distance, and labels make distant ones findable. The exaggerated map mode in AST-003 is a Phase 1 feature and will be a separate, labelled representation.

### 4. Camera fixed at the render origin (2026-12-31)
This satisfies ENG-002 and ENG-003 together without periodic rebasing. The cost is recomputing every object's position each frame, which is negligible at current counts. Large instanced sets will need a per-group origin.

### 5. Logarithmic depth buffer (2026-12-31)
The scene spans about ten orders of magnitude. Logarithmic depth works in any WebGL 2 browser, but writes depth in the fragment shader, which disables early depth rejection. Custom shaders must include three.js's log-depth chunks. Reconsider reversed depth or split depth ranges when overdraw becomes significant.

### 6. Approximate ephemeris for Phase 0 (2026-12-31)
Published closed-form models, validated against JPL Horizons, exercise the time and coordinate systems before the Phase 1 data pipeline exists.

### 7. Browser tests use installed Chrome (2026-12-31)
This avoids a separate browser download. Other browsers are still required by PERF-007.
