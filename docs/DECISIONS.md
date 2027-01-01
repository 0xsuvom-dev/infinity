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
**Replaced in Phase 1 by decision 8.** Published closed-form models, validated against JPL Horizons, exercise the time and coordinate systems before the Phase 1 data pipeline exists.

### 7. Browser tests use installed Chrome (2026-12-31)
This avoids a separate browser download. Firefox and WebKit are separate test projects since Phase 2.

### 8. Refit DE440 instead of shipping it or sampling Horizons (2026-12-31)
The original kernel is 33 MB. A refit covering 1950 to 2050 is 1.1 MB and stays within 5 km of it. Reading the kernel directly also leaves Horizons free as an independent check.

### 9. Mars and the giant planets use system barycentres (2026-12-31)
DE440 provides only barycentres for these systems. The planet's centre is up to about 300 km away for Jupiter and Saturn, and Horizons' satellite solutions differ by up to about 4,100 km for Uranus and 900 km for Neptune. Planet centres need satellite kernels and should come with major moons.

### 10. Pipeline uses only the Python standard library (2026-12-31)
The kernel reader is about 60 lines. This avoids a Python environment and keeps the build reproducible.

### 11. Eclipses are computed, not looked up (2026-12-31)
Calculation works for the whole date range and is tested against NASA's catalogues, which a copied table could not be.

### 12. Analytic eclipse shading instead of shadow maps (2026-12-31)
A shadow map cannot resolve a 100 km umbra over 384,000 km. The analytic form is exact for spheres and needs no extra pass.

### 13. Part II documents are created when their work starts (2026-12-31)
PRD E25 lists ten new documents "where appropriate". FEATURE_BACKLOG.md holds the required fields for every feature. Separate documents for AI, Science Lab, historical missions and the rest would only repeat it until there is a design to record.

### 14. Exposure is applied before the frame buffer (2026-12-31)
A half-float buffer cannot hold the Sun and a planet at Neptune's distance together. Multiplying light by exposure first keeps values in range, and lets the map light all bodies equally.

### 15. Built-in HDR output instead of an effect composer (2026-12-31)
three.js 0.188 can run passes on its own half-float, multisampled buffer. This keeps React Three Fiber's normal rendering and needs no extra dependency.

### 16. Venus shows cloud tops, not the radar map (2026-12-31)
USGS offers a Magellan radar map, but its orange colour is artificial and nobody could see that surface from space. It can return later as a labelled radar layer.

### 17. Clouds derived from daily satellite images (2026-12-31)
NASA's ready-made cloud map could not be reached. Combining four satellites from one equinox day gives a real, dated cloud field with documented flaws.

### 18. JPEG maps, not KTX2 (2026-12-31)
KTX2 would use less graphics memory but needs an encoder that is not installed. Detailed maps load only for the body in focus instead. Reconsider when more maps are on screen at once.

### 19. A filtered Sun with a real record (2026-12-31)
A true white-light Sun is a nearly blank white disc. The Sun is drawn as through a solar filter, labelled as such, while spots and flares come only from observations. Dates without a record stay empty instead of showing invented activity.

### 20. Mission paths are state vectors, not Chebyshev series (2026-12-31)
A flyby changes speed too quickly for the fixed segments used for planets. Unevenly spaced positions and velocities describe 72 years in 409 rows (23 kB). This replaces the format suggested in the backlog.

### 21. Flyby views open two hours early (2026-12-31)
At closest approach Voyager 2 was over the night side of Saturn, Uranus and Neptune, so the view would be almost black. The interface says so, and the listed times stay exact.

### 22. The interface shows one thing at a time (2026-12-31)
The owner found the first interface confusing: every tool was visible and nothing said where to begin. Now the start screen offers two choices, and tools appear when they are in use. Accuracy and scale notes stay in the interface, one click away; the map's "not to scale" label is always visible on the map.

### 23. A start screen before the scroll sequence (2026-12-31)
PRD section 17 describes a long scrolling introduction. A player needs a clear first action more, so that came first. The scroll sequence can be added around it later.

### 24. Stamps are checked against the view, not the button (2026-12-31)
A stamp is given when the thing has been on screen for about a second, tested with physical positions. A shared link, the tour and free exploration therefore all count, and a shortcut that shows nothing gives nothing. Stamps are called "seen", never landings or discoveries.

### 25. The passport uses localStorage, not IndexedDB (2026-12-31)
The backlog suggested an append-only log in IndexedDB. The passport is at most 22 small entries, written rarely, so one versioned record is enough. It is validated on reading, merged on writing so that two tabs do not erase each other, and never overwritten if a newer version of the game wrote it. IndexedDB is still planned for larger game progress.

### 26. Transits need a telescope view (2026-12-31)
Near the planet it covers the Sun, and from Earth it is only a speck. The camera stands where the planet looks one twelfth as wide as the Sun, on the line from Earth, and magnifies. The interface says it is a telescope view. When the Sun leaves the picture the camera returns to the normal view of the planet.

### 27. The scroll sequence shows only what the game contains (2026-12-31)
PRD section 17.1 proposes ten scenes. The launch, orbit, interstellar and galaxy scenes are left out, because nothing real stands behind them yet. The rest became one pull-back through the live scene, so moving on into the game needs no cut. Add scenes when their phases are built.

### 28. Native scrolling without GSAP (2026-12-31)
The page scrolls natively, and one eased number drives the camera inside the existing frame loop. GSAP ScrollTrigger would add a dependency and a second clock for the same result. With reduced motion the view cuts from stop to stop.

The camera has a top speed and the texts follow the camera, because one strong swipe scrolled past the inner planets and the whole Solar System before they could be read. For the same reason the page moves on to the next stop when scrolling ends between two. CSS scroll snapping was not used, because single steps of a mouse wheel tend to snap back. Scrolling itself is never blocked.

### 29. Arcade missions before the realistic flight model (2026-12-31)
The owner found the game boring: a beautiful viewer with nothing to do. PRD Phase 3 describes fuel, attitude and orbit planning, which takes long to learn and to build. Short missions with simple steering came first. They use real gravity and places, so the realistic model can later share them, and they do not count as the phase's exit criterion.

### 30. The ship steers like an aircraft (2026-12-31)
Real spacecraft keep drifting when they turn, which new players experience as broken steering. The ship's computer therefore turns the direction of flight towards the nose. Gravity still pulls, and speed won in a dive fades slowly, so flying close to a planet pays. The realistic behaviour is planned for the Engineer experience.

### 31. NASA's Voyager model instead of our own (2026-12-31)
The model built from simple shapes looked like a cartoon. NASA's has the real shapes and colours in 1.2 MB. The file has no information on shine, so the shader derives it from colour: dark is glossy blanket, yellow is metal, white is paint. The model loads only when Voyager 2 is first shown.

### 32. Points buy upgrades, stars open missions (2026-12-31)
With one currency, a weak player could be locked out of missions or a strong one would never need upgrades. Points come from every flight, so failing still moves the player forward. Stars come only from skill. New players start with one open mission in place of six, which also gives them one thing to do first.

### 33. Hard versions instead of rising difficulty (2026-12-31)
Upgrades make missions easier, which would leave a finished game with nothing to try. Raising the difficulty along with the ship would make upgrades pointless. A separate hard version keeps the normal mission as it was and gives the better ship a purpose.

### 34. Record the path, not the key presses (2026-12-31)
A log of inputs is smaller, but replays a different flight as soon as the ship, a mission or the physics is tuned, and browsers may round differently. Snapshots of position, velocity and direction stay true and need no simulation, so a ghost costs almost nothing per frame. PRD E19 suggests both; inputs can be added when long expeditions need them.

### 35. The Moon trip has two controls and one key (2027-01-01)
PRD Phase 3 asks for a validated orbital trip, which usually means a planner full of numbers. Where to start and how hard to push are enough to hit or miss the Moon, and the drawn path teaches the rest. The departure burn is instant and in the Moon's plane, because neither changes what the player decides.

### 36. Checked against a real spacecraft, not only formulas (2027-01-01)
A textbook orbit would not reveal a wrong Moon position, time scale or missing Sun. Artemis II flew the same route and its path is public, so the test starts from its recorded position and compares days later.
