# Feature backlog

Status and planning for the Part II features of the [PRD](PRD.md). IDs match its section numbers. Priorities use the PRD section 41 scale. [ROADMAP.md](ROADMAP.md) gives the order of work.

## Early additions (PRD E24)

| Feature | Status |
| --- | --- |
| Astronomical event calendar (E4) | Done for calculated events |
| Shareable universe coordinates (E20) | Done |
| Celestial bookmarks | Done as saved views, stored in the browser |
| Improved scientific information | Done for the ten current bodies |
| Planet comparison | Partly done: each body against Earth. Comparing any two bodies is open |
| Historical mission visualization (E3) | Voyager 2 done; more missions open |
| Exploration history (E18) | Passport of 22 stamps done; landings, distance and export open |

## Overlap with Part I

These are single features. Build them once, under the ID on the left.

| Backlog ID | Also covers Part I section |
| --- | --- |
| E9 Mission planner | 21.2 Navigation, 32 Orbital planner |
| E14 Instruments | 28 Science and Discovery |
| E17 Megastructures | 31 Space Stations and Colonies (E17 extends it) |
| E18 Passport | 28 Discovery Journal, 7 Persistent exploration history |
| E12 Lensing and relativity, E22 | 14 Advanced Visual Engineering, 16.6 Black Holes |
| E10, E15 | 27 Missions System |
| E23 Explore, Engineer, Career | 24 Game Modes: Explorer, Sandbox, Career |

## E3. Historical space missions

| | |
| --- | --- |
| **Purpose** | Teach real exploration by letting players fly alongside it. |
| **Player experience** | Pick a mission, scrub its timeline, watch the real path, switch cameras. A separate, labelled mode allows fictional what-ifs. |
| **Implementation** | Offline pipeline converts Horizons or SPICE trajectories to thinned state vectors ([decision 20](DECISIONS.md)), one lazy-loaded file per mission. Timeline events are data files with sources. |
| **Depends on** | Phase 1 ephemeris pipeline (ready). Spacecraft models need Phase 2. |
| **Priority and phase** | P1. First mission in Phase 2; more as data is verified. |
| **Accepted when** | Position matches Horizons at independent epochs; every timeline entry cites a source; fiction can never appear in historical mode. |
| **Scientific limits** | Coverage differs by mission. Apollo translunar data and rover drives must be checked for availability before being promised. |
| **Performance** | Load only the selected mission; target under 500 kB each. |
| **Risks** | Trajectory gaps; short manoeuvres need finer segments than planets. |
| **Status** | Voyager 2 built. Open: further missions, comparison between missions, and the separate fictional mode. |

## E4. Astronomical events

| | |
| --- | --- |
| **Purpose** | Give players dated reasons to look at specific places. |
| **Player experience** | Calendar by year, countdown, one click to the moment and a good viewpoint. |
| **Implementation** | `events.ts` finds events by root-finding on the ephemeris. The eclipse shader draws true umbra and penumbra. |
| **Depends on** | Phase 1 ephemeris (ready). Observation locations need Earth rotation and coordinates. |
| **Priority and phase** | P1. Core in Phase 1; meteor showers, comets, occultations and observation locations in Phases 2 to 7. |
| **Accepted when** | Computed events match published catalogues within stated limits. |
| **Scientific limits** | Supported dates are 1950 to 2050. Meteor and comet brightness predictions are uncertain and must say so. |
| **Performance** | One year takes about 9 ms to compute. |
| **Risks** | Comet orbits change through outgassing and need regular data updates. |
| **Status** | Partly done: solar and lunar eclipses, Mercury and Venus transits, oppositions, conjunctions, equinoxes, solstices, Moon phases. |

## E5. Mission assistant

| | |
| --- | --- |
| **Purpose** | Explain what is happening to the player's own spacecraft. |
| **Player experience** | Ask why altitude is dropping or whether fuel is sufficient; get an answer with the numbers used. |
| **Implementation** | Stage 1: rules over typed, read-only query functions. Stage 2: optional language model that may only call those functions. Actions need explicit confirmation. |
| **Depends on** | Phase 3 flight state; E9 for planning answers. |
| **Priority and phase** | P1 for stage 1 in Phase 3. P3 for stage 2. |
| **Accepted when** | Every number shown comes from a query result; tests cover each supported question; refuses when data is missing. |
| **Scientific limits** | The model never calculates or states telemetry itself. |
| **Performance** | Rules run on demand, not per frame. |
| **Risks** | Invented values, API cost, key exposure (a server proxy is required), privacy of prompts. |
| **Status** | Not started. |

## E6. Spacecraft interiors

| | |
| --- | --- |
| **Purpose** | Make the spacecraft a place, not only a vehicle. |
| **Player experience** | Walk through the cabin, use instruments, open airlocks, go on spacewalks. |
| **Implementation** | Interiors assembled from the same modules as the exterior; local frame per vehicle; Rapier character controller. |
| **Depends on** | Phase 4 collisions; Phase 5 modular builder; character controller. |
| **Priority and phase** | P2. Phase 6. |
| **Accepted when** | Interior matches the built vehicle; instruments show real simulation values; no precision jitter at 30 AU. |
| **Scientific limits** | Weightlessness and rotation-made gravity follow the vehicle's actual motion. |
| **Performance** | Interior and exterior rendered in separate passes. |
| **Risks** | Large art workload; clipping between interior and exterior. |
| **Status** | Not started. |

## E7. Emergencies and equipment wear

| | |
| --- | --- |
| **Purpose** | Create decisions under pressure with understandable causes. |
| **Player experience** | A warning, a diagnosis step, and more than one way out. |
| **Implementation** | Component health model driven by use and environment; failures are state machines; seeded randomness for replay. |
| **Depends on** | Phase 3 systems; Phase 5 components. |
| **Priority and phase** | P2. Phase 6. |
| **Accepted when** | Each failure has a visible cause and at least one recovery; can be turned off; the same seed gives the same result. |
| **Scientific limits** | Failure rates are game balance, not engineering data, and are labelled so. |
| **Performance** | Evaluated at 1 Hz or slower. |
| **Risks** | Feeling unfair; repetitive events. |
| **Status** | Not started. |

## E8. Communication network

| | |
| --- | --- |
| **Purpose** | Make distance matter. |
| **Player experience** | See signal route, strength, one-way delay and blockages; plan around them. |
| **Implementation** | Line-of-sight tests against bodies, link budget, shortest route through relays. |
| **Depends on** | Phase 1 positions (ready); Phase 3 spacecraft. |
| **Priority and phase** | P2. Phase 6. A light-delay read-out can come in Phase 3. |
| **Accepted when** | Delay equals distance divided by light speed; occlusion agrees with geometry; instant mode available. |
| **Scientific limits** | Antenna and noise figures are simplified and documented. |
| **Performance** | Recomputed about once per second. |
| **Risks** | Frustrating in casual play, so it is optional. |
| **Status** | Not started. Sunlight travel time is already shown for each body. |

## E9. Mission planner

| | |
| --- | --- |
| **Purpose** | Turn a destination into a flyable plan. |
| **Player experience** | Choose origin and target, read a porkchop plot, compare trajectories, save a plan. |
| **Implementation** | Lambert solver, patched conics, then numerical refinement. Runs in a Web Worker. |
| **Depends on** | Phase 1 ephemeris (ready); Phase 3 orbital physics. |
| **Priority and phase** | P1. Lambert and porkchop in Phase 3; gravity assists in Phase 9. |
| **Accepted when** | Lambert results match published test cases; a known Mars window is reproduced; assumptions are displayed. |
| **Scientific limits** | Approximate. Interface states it is not for real mission use. |
| **Performance** | A 100 x 100 porkchop plot in under 1 second, off the main thread. |
| **Risks** | Solver failures near 180-degree transfers. |
| **Status** | Not started. |

## E10. Cosmic mysteries

| | |
| --- | --- |
| **Purpose** | Reward curiosity with story. |
| **Player experience** | Find evidence, form a hypothesis, unlock new leads through knowledge rather than waypoints. |
| **Implementation** | Knowledge graph of facts and conditions stored as data; journal shows known links. |
| **Depends on** | Phase 4 surface exploration; E14 instruments; discovery journal. |
| **Priority and phase** | P2. Phase 6. |
| **Accepted when** | One full storyline can be finished without a waypoint; fiction is marked in the journal. |
| **Scientific limits** | Story never changes scientific data. |
| **Performance** | Negligible. |
| **Risks** | Writing quality and volume. |
| **Status** | Not started. |

## E11. Life support

| | |
| --- | --- |
| **Purpose** | Connect crew survival to ship design and trip length. |
| **Player experience** | Off, simplified or advanced. Watch supplies, recycle, repair. |
| **Implementation** | Mass-balance model per compartment with fixed time steps that stay stable under time acceleration. |
| **Depends on** | Phase 5 builder; crew. |
| **Priority and phase** | P2. Phase 6. |
| **Accepted when** | Mass is conserved in tests; results do not depend on time acceleration. |
| **Scientific limits** | Consumption uses published crew averages with sources. |
| **Performance** | Low-rate update. |
| **Risks** | Tedious management. |
| **Status** | Not started. |

## E12. Advanced phenomena

| | |
| --- | --- |
| **Purpose** | Show physics beyond two-body orbits. |
| **Player experience** | Toggle overlays for Lagrange points, habitable zones, magnetic fields and radiation belts. |
| **Implementation** | Each phenomenon is a small module with its own validation. N-body only where two-body fails. |
| **Depends on** | Phase 1 for Lagrange points; Phase 3 for perturbations; Phase 9 for stars. |
| **Priority and phase** | P2 to P3. Lagrange points in Phase 3; the rest in Phases 9 and 10. |
| **Accepted when** | Each has a reference case and a label: validated, simplified or artistic. |
| **Scientific limits** | Labels are mandatory. |
| **Performance** | Field visuals need particle and quality limits. |
| **Risks** | Scope creep. |
| **Status** | Not started. |

## E13. Science Lab

| | |
| --- | --- |
| **Purpose** | Let players experiment safely. |
| **Player experience** | Build a system, change masses and speeds, watch graphs, reset. |
| **Implementation** | A second simulation instance with its own state and an N-body integrator. `createSimulation` already returns an independent instance; rendering still reads the shared one. |
| **Depends on** | Phase 3 integrator. |
| **Priority and phase** | P1. Phase 3, after flight physics. |
| **Accepted when** | Nothing in the Lab changes the main universe (tested); energy drift is shown. |
| **Scientific limits** | Collisions and stellar evolution are illustrative. |
| **Performance** | Integrator in a worker; limit on body count. |
| **Risks** | Users reading results as predictions. |
| **Status** | Not started. |

## E14. Instruments and discovery

| | |
| --- | --- |
| **Purpose** | Make science an activity, not a button. |
| **Player experience** | Point a telescope, collect a light curve, classify the star. |
| **Implementation** | Instruments sample simulated truth with noise; observations store instrument, place, date, confidence and provenance. |
| **Depends on** | Phase 4 for surface tools; Phase 9 for stars; journal. |
| **Priority and phase** | P1. Phase 6; transit light curves in Phase 9. |
| **Accepted when** | Results can be derived from the data shown; no known body is called a new discovery. |
| **Scientific limits** | Noise models are simplified and documented. |
| **Performance** | Generated on demand. |
| **Risks** | Mini-games that feel like chores. |
| **Status** | Not started. |

## E15. Crew and autonomous systems

| | |
| --- | --- |
| **Purpose** | Let players delegate. |
| **Player experience** | Assign tasks to crew, rovers and probes. |
| **Implementation** | Behaviour trees over a shared task queue. No language model. |
| **Depends on** | Phase 4 rovers; Phase 5 vehicles; E7. |
| **Priority and phase** | P2. Phases 6 to 8. |
| **Accepted when** | Tasks finish, fail with a reason, or resume after loading a save. |
| **Scientific limits** | None beyond vehicle physics. |
| **Performance** | Distant agents use simplified updates. |
| **Risks** | Path-finding on terrain. |
| **Status** | Not started. |

## E16. Programmable automation

| | |
| --- | --- |
| **Purpose** | Reward engineering thinking. |
| **Player experience** | Connect nodes: when battery is low, face the Sun. |
| **Implementation** | Declarative node graph run by an interpreter with a step limit. Free scripting only later, in a sandbox without network or file access. |
| **Depends on** | Phase 5 components; E15 task system. |
| **Priority and phase** | P2. Phase 8. |
| **Accepted when** | A graph cannot hang the game; blueprints are validated on import. |
| **Scientific limits** | None. |
| **Performance** | Fixed budget per frame. |
| **Risks** | Sandbox escape if scripting is added carelessly. |
| **Status** | Not started. |

## E17. Megastructures

| | |
| --- | --- |
| **Purpose** | Give long-term goals. |
| **Player experience** | Plan, supply and build in stages. |
| **Implementation** | Construction phases with material, power and crew needs, on top of the station system. |
| **Depends on** | Phase 8 economy and construction. |
| **Priority and phase** | P3. After Phase 8. |
| **Accepted when** | A partly built structure works as described and survives save and load. |
| **Scientific limits** | Speculative technology is labelled. |
| **Performance** | Instancing and distant impostors. |
| **Risks** | Grind. |
| **Status** | Not started. |

## E18. Universe passport

| | |
| --- | --- |
| **Status** | Partly done: 22 stamps for what the camera has seen ([decisions 24 and 25](DECISIONS.md)). Landings, distance and export are open. |
| **Purpose** | Give players a record of where they have been. |
| **Player experience** | A visual passport of bodies visited, landings, distance and milestones. |
| **Implementation** | Versioned record in localStorage. A log in IndexedDB when progress grows. |
| **Depends on** | Save system with migrations (PRD section 37). |
| **Priority and phase** | P1. Phase 2 for visits; grows with each phase. |
| **Accepted when** | Survives reload and schema upgrade; camera visits and real landings are separate. |
| **Scientific limits** | Achievements are never described as scientific discoveries. |
| **Performance** | Written in batches. |
| **Risks** | Losing data when browser storage is cleared; needs export. |
| **Status** | Not started. |

## E19. Expedition replay

| | |
| --- | --- |
| **Purpose** | Relive, learn from and film a flight. |
| **Player experience** | Scrub a past flight, change camera, compare attempts. |
| **Implementation** | Input and event log plus periodic snapshots, replayed by the deterministic simulation. |
| **Depends on** | Phase 3 fixed-step physics. |
| **Priority and phase** | P1. Phase 3 for logging; Phase 6 for the interface. |
| **Accepted when** | Replay ends within a stated tolerance of the original state. |
| **Scientific limits** | Shows recorded state only. |
| **Performance** | Under 1 MB per hour. |
| **Risks** | Different browsers may diverge; snapshots limit the drift. |
| **Status** | Recording, ghost race and a basic replay built for missions, from snapshots only. Open: scrubbing, camera choice, highlights, export. |
| **Status** | Not started. Fixed-step physics in Phase 3 must be designed for this. |

## E20. Shareable coordinates

| | |
| --- | --- |
| **Purpose** | Let players send each other a place and moment. |
| **Player experience** | Copy link; the recipient sees the same view. |
| **Implementation** | `viewLink.ts` encodes body, time, camera, scale and dataset version in the URL fragment. |
| **Depends on** | Phase 1 (ready). |
| **Priority and phase** | P1. Phase 1. |
| **Accepted when** | The link reproduces body, time, angle and distance; malformed links are rejected safely. |
| **Scientific limits** | Warns when the dataset version differs. |
| **Performance** | Negligible. |
| **Risks** | Old links must keep working when the format changes, so it carries a version. |
| **Status** | Done for bodies. Surface positions follow in Phase 4. |

## E21. Community creation

| | |
| --- | --- |
| **Purpose** | Let players share what they make. |
| **Player experience** | Browse and import blueprints, missions and scenarios. |
| **Implementation** | File import and export first. Hosted sharing needs accounts, moderation and a server. |
| **Depends on** | Phase 5 blueprints; a backend. |
| **Priority and phase** | P3. After Phase 8. |
| **Accepted when** | Untrusted files cannot run code or corrupt saves. |
| **Scientific limits** | User content is marked as fictional. |
| **Performance** | Size limits. |
| **Risks** | Moderation cost, legal duties, abuse. |
| **Status** | Not started. |

## E22. Extended visual effects

| | |
| --- | --- |
| **Purpose** | Raise visual quality with physically based effects. |
| **Player experience** | Auroras, planetshine, rings, re-entry plasma, exposure adaptation. |
| **Implementation** | Added one at a time with a quality setting and fallback; see VISUAL_ENGINEERING.md. |
| **Depends on** | Phase 2 rendering and graphics settings. |
| **Priority and phase** | P1 to P3. HDR exposure, rings and atmospheres in Phase 2. |
| **Accepted when** | Meets the frame budget at each quality level; can be turned off. |
| **Scientific limits** | Artistic effects are documented as such. |
| **Performance** | Measured before and after each effect. |
| **Risks** | Accumulated GPU cost. |
| **Status** | Partly done: eclipse shadows. |
