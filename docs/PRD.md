# INFINITY — PRODUCT REQUIREMENTS DOCUMENT

**Version:** 1.1
**Product Name:** INFINITY
**Product Category:** Open-World Universe Exploration and Space Simulation Game
**Platform:** Desktop Web Browser
**Development Status:** Pre-production
**Target Release:** Progressive feature-based releases
**Document Status:** Living document

---

# 1. Executive Summary

INFINITY is an ambitious, scientifically grounded, browser-based universe exploration game that combines astronomical simulation, spacecraft engineering, vehicle operation, planetary exploration, scientific discovery, economic progression and civilization building.

The game draws inspiration from the broad gameplay strengths of:

- SpaceEngine — astronomical visualization and universe exploration.
- Kerbal Space Program — spacecraft engineering and orbital mechanics.
- Elite Dangerous — immersive spaceflight, missions and economic progression.
- Microsoft Flight Simulator — real-world geographical exploration and aviation.

INFINITY must establish its own original identity, assets, interfaces, implementation and gameplay systems.

The ultimate objective is to create a continuous explorable universe where players can begin on Earth's surface, travel across the planet, launch into orbit, explore the Solar System, visit distant star systems and eventually explore other galaxies.

The experience should combine scientific immersion with cinematic presentation and accessible gameplay.

---

# 2. Product Vision

## 2.1 Vision Statement

Create an explorable digital universe where players are not limited to observing celestial objects but can actively travel, engineer, discover, construct and establish a presence throughout space.

## 2.2 Product Tagline

**Explore the universe. Engineer your journey.**

## 2.3 Core Philosophy

- A scientifically grounded universe.
- Freedom of exploration.
- Meaningful spacecraft engineering.
- Immersive and rewarding gameplay.
- Cinematic visual quality.
- Accessible simulation mechanics.
- Continuous technological expansion.
- Browser-first accessibility.

## 2.4 Long-Term Ambition

Surpass existing universe exploration games in the combination of:

- Exploration freedom.
- Gameplay depth.
- Scientific immersion.
- Spacecraft customization.
- Accessibility.
- Environmental interaction.
- Cross-scale world integration.

Do not claim superiority until comparative testing and player feedback support it.

---

# 3. Problem Statement and Opportunity

Existing space simulation games often specialize in individual aspects of the experience.

Some provide astronomical visualization but limited gameplay. Others offer engineering or mission-based gameplay without scientifically grounded universe-scale exploration.

INFINITY aims to unify these experiences through:

- One interconnected world.
- Real astronomical and geographical data.
- Multiple transportation systems.
- Spacecraft construction.
- Scientific exploration.
- Meaningful player progression.
- Browser accessibility.

The commercial opportunity must be validated through prototype testing, player feedback and market research rather than assumed.

---

# 4. Target Audience

## 4.1 Primary Audience

- Space enthusiasts.
- Simulation gamers.
- Astronomy enthusiasts.
- Engineering-focused players.
- Sandbox game players.
- Open-world exploration gamers.

## 4.2 Secondary Audience

- Students.
- Educators.
- Casual exploration players.
- Science fiction enthusiasts.
- Content creators.
- Virtual photographers.

## 4.3 User Personas

### The Explorer

Wants to discover planets, stars, galaxies and spectacular astronomical environments without extensive simulation requirements.

### The Engineer

Wants to construct spacecraft, optimize designs and solve challenging orbital and engineering problems.

### The Pilot

Enjoys realistic vehicle operation, spacecraft controls, docking and atmospheric flight.

### The Scientist

Wants to investigate celestial objects, perform experiments and collect scientific data.

### The Entrepreneur

Enjoys trading, mining, building infrastructure and managing resources.

### The Casual Player

Wants spectacular visuals, simple controls and accessible exploration.

---

# 5. Product Configuration

## 5.1 Development Environment

- MacBook Pro with Apple M5 chip.
- 16 GB unified memory.
- 1 TB SSD.
- macOS.
- Visual Studio Code.
- OpenAI Codex.
- Git and GitHub.

## 5.2 Platform Strategy

Primary platform:

- Desktop web browsers.

Future platforms:

- Standalone desktop application.
- Potential mobile companion.
- Potential virtual reality support.

The initial game must prioritize desktop mouse-and-keyboard controls.

## 5.3 Gameplay Model

Hybrid gameplay combining:

- Scientific simulation.
- Arcade accessibility.
- Engineering mechanics.
- Open-world exploration.
- Career progression.

---

# 6. Competitive Analysis

| Product                    | Primary Strength                              | INFINITY Opportunity                          |
| -------------------------- | --------------------------------------------- | --------------------------------------------- |
| SpaceEngine                | Universe visualization and astronomical scale | Deeper interactive gameplay                   |
| Kerbal Space Program       | Spacecraft engineering and orbital physics    | Real astronomical environments                |
| Elite Dangerous            | Immersive piloting and progression            | Broader engineering and scientific simulation |
| Microsoft Flight Simulator | Real-world geographical exploration           | Earth-to-space integration                    |
| No Man's Sky               | Procedural exploration and survival           | Greater scientific grounding                  |
| Universe Sandbox           | Interactive astronomical experimentation      | Persistent player-controlled exploration      |

These comparisons are preliminary product-positioning hypotheses. Validate them through direct research and gameplay analysis.

---

# 7. Product Differentiators

- Earth-to-universe exploration.
- Real astronomical ephemerides.
- Real geographical locations.
- Modular spacecraft construction.
- Multiple vehicle categories.
- Scientific discovery mechanics.
- Interactive orbital mechanics.
- Hybrid difficulty and assistance.
- Cinematic browser-based graphics.
- Persistent exploration history.
- Expandable economy and civilization systems.
- Scientifically informed procedural generation.

---

# 8. Technology Stack

## 8.1 Frontend

- React.
- TypeScript.
- Vite.
- Zustand.

## 8.2 3D Engine

- Three.js.
- React Three Fiber.
- Drei.
- WebGL 2.
- WebGPU where supported and justified.

## 8.3 Animation

- GSAP.
- ScrollTrigger.
- Three.js AnimationMixer.
- Procedural animation.
- Quaternion interpolation.
- Appropriate React animation utilities.

## 8.4 Physics

- Custom TypeScript orbital physics engine.
- Newtonian gravitational simulation.
- Rapier for local rigid-body physics and collision detection.
- Web Workers for expensive calculations.
- WebAssembly for validated performance bottlenecks.

## 8.5 Scientific Data

- NASA JPL Horizons.
- NASA NAIF SPICE.
- NASA Planetary Data System.
- NASA Exoplanet Archive.
- ESA Gaia.
- SDSS.
- DESI.
- Python for data processing and validation.

## 8.6 Geographical Systems

- CesiumJS.
- OpenStreetMap.
- Appropriately licensed elevation data.
- Appropriately licensed satellite imagery.
- Google Photorealistic 3D Tiles only where applicable licensing permits.

## 8.7 Asset Pipeline

- Blender.
- glTF.
- GLB.
- KTX2 texture compression.
- PBR textures.
- GLSL and compatible shader technologies.
- Procedural asset generation.

## 8.8 Infrastructure

- GitHub.
- Vercel.
- IndexedDB.
- Vitest.
- Playwright.
- Backend and database infrastructure when required.
- Dedicated authoritative multiplayer servers in later phases.

Verify dependency compatibility and select stable versions before implementation.

---

# 9. Core Gameplay Pillars

## 9.1 Explore

Discover real and procedurally generated locations throughout the universe.

## 9.2 Engineer

Build and customize spacecraft and vehicles.

## 9.3 Pilot

Operate vehicles with meaningful movement and flight mechanics.

## 9.4 Discover

Collect scientific information and investigate unknown environments.

## 9.5 Progress

Earn resources, reputation, certifications and technology.

## 9.6 Construct

Develop planetary and orbital infrastructure.

## 9.7 Collaborate

Participate in cooperative expeditions and shared construction in later releases.

---

# 10. Game World

## 10.1 Earth

Create a geographically grounded representation of Earth.

### Environmental features

- Real geographical coordinates.
- Global terrain.
- Mountains.
- Oceans.
- Rivers.
- Forests.
- Deserts.
- Cities and roads where suitable data is available.
- Famous landmarks.
- Airports.
- Spaceports.
- Weather systems.
- Day-night cycles.
- Seasonal changes.

### Gameplay

- Walking and character exploration.
- Motorcycles.
- Cars.
- Trucks.
- Boats.
- Helicopters.
- Aeroplanes.
- Spacecraft launches.

Earth coverage and detail must be progressively streamed. The game must not require downloading the entire planet.

Verify map-provider permissions before integrating imagery or deriving collision geometry.

## 10.2 Atmosphere

Implement:

- Atmospheric layers.
- Atmospheric scattering.
- Air density.
- Temperature.
- Atmospheric drag.
- Cloud systems.
- Weather effects.
- High-altitude flight.
- Atmospheric entry and exit.

Atmospheric transitions must preserve player location, velocity and simulation state.

## 10.3 Earth Orbit

Implement:

- Artificial satellites.
- Orbital spacecraft.
- Space stations.
- Orbital debris visualization.
- Orbital rendezvous.
- Docking.
- Spacewalks.
- Orbital construction.
- Space station supply missions.

## 10.4 Solar System

The Solar System is the primary initial world.

Include:

- Sun.
- Mercury.
- Venus.
- Earth.
- Earth's Moon.
- Mars.
- Jupiter.
- Saturn.
- Uranus.
- Neptune.

Expand progressively to:

- Major planetary moons.
- Pluto and other dwarf planets.
- Asteroids.
- Comets.
- Asteroid Belt.
- Kuiper Belt.
- Other catalogued Solar System objects.

Each celestial body should contain metadata including:

- Name.
- Classification.
- Radius.
- Mass.
- Gravitational parameter.
- Orbital position.
- Velocity.
- Orbital period.
- Rotation period.
- Temperature.
- Atmospheric composition where known.
- Surface characteristics where known.
- Data source.
- Measurement uncertainty.
- Data coverage.

## 10.5 Interstellar Space

Implement progressively:

- Real stellar catalogs.
- Nearby star systems.
- Known exoplanets.
- Binary star systems.
- Stellar classifications.
- White dwarfs.
- Neutron stars.
- Pulsars.
- Nebulae.
- Black holes.

## 10.6 Galactic Space

- Milky Way structure.
- Stellar populations.
- Galactic regions.
- Star clusters.
- Galactic center.
- Spiral arms.
- Interstellar gas and dust.

## 10.7 Intergalactic Space

- Known galaxies.
- Galaxy groups.
- Galaxy clusters.
- Large-scale cosmic structures.
- Scientifically informed procedural environments.

The game must distinguish observed data, calculated estimates and fictional procedural content.

Humanity has not mapped the entire universe. Never present generated unknown regions as scientifically verified.

---

# 11. Astronomical Accuracy

## AST-001 — Real Celestial Positions

**Priority:** P0

Use NASA JPL data to determine celestial positions and velocities for supported dates.

Acceptance criteria:

- Celestial positions depend on simulation time.
- All coordinates use a documented reference frame.
- Units are consistent.
- Results are independently validated.
- Unsupported dates are clearly identified.

## AST-002 — Astronomical Time

**Priority:** P0

Support:

- Current date and time.
- Custom simulation dates.
- Pause.
- Resume.
- Time acceleration.
- Historical and predicted positions within validated dataset coverage.

Handle UTC and ephemeris-time conversions correctly.

## AST-003 — Physical Scale

**Priority:** P0

Maintain authoritative physical distances and celestial sizes independently from visual representations.

Provide:

- Physical-scale mode.
- Exaggerated navigation-map mode.

Clearly label all visual scale exaggerations.

## AST-004 — Celestial Rotation

**Priority:** P1

Implement body rotation and axial orientation using available scientific data.

## AST-005 — Scientific Provenance

**Priority:** P0

Record:

- Source organization.
- Dataset name.
- Version.
- Coverage period.
- Coordinate frame.
- Units.
- License and usage conditions.
- Measured or estimated uncertainty.
- Processing methods.

Never fabricate scientific measurements.

## AST-006 — Data Processing

**Priority:** P0

Use an offline Python data pipeline to preprocess scientific datasets into browser-compatible formats.

Support:

- Versioned data manifests.
- Compact binary or JSON representations.
- Interpolation.
- Data integrity checks.
- Local caching.
- Independent validation fixtures.

---

# 12. Universe Coordinate Architecture

## ENG-001 — Hierarchical Coordinates

Maintain independent reference frames for:

- Galactic sectors.
- Star systems.
- Planetary systems.
- Planet-centered environments.
- Local surface environments.
- Player-relative coordinates.

## ENG-002 — Camera-Relative Rendering

Perform authoritative simulation calculations using double-precision JavaScript numbers and appropriate structured data.

Subtract the rendering origin before converting astronomical coordinates into GPU-compatible representations.

## ENG-003 — Floating Origin

Dynamically reposition the rendering origin to maintain precision near the player.

Acceptance criteria:

- No visible camera jump during rebasing.
- No changes to authoritative spacecraft state.
- No unintended changes to physical distances.
- No persistent location errors.

## ENG-004 — Scale Transitions

Support transitions between:

- Ground level.
- Planetary atmosphere.
- Orbital space.
- Solar System.
- Interstellar space.
- Galactic space.

Do not attempt to simulate or render every object within one enormous physical scene.

---

# 13. Universe Rendering Engine

The rendering architecture must support:

- Camera-relative rendering.
- Floating-origin systems.
- Hierarchical coordinate systems.
- Dynamic levels of detail.
- Frustum culling.
- Occlusion techniques where appropriate.
- GPU instancing.
- Spatial partitioning.
- Texture compression.
- Asset streaming.
- Progressive loading.
- Procedural meshes.
- Adaptive render resolution.
- Resource disposal.
- Background processing.
- Multiple rendering domains.
- Distant object impostors.

Maintain separate layers for:

1. Astronomical simulation.
2. Near-field physics.
3. Rendering representation.
4. User interface.

---

# 14. Advanced Visual Engineering

Actively research and understand the following rendering techniques.

Apply each technique only where it provides meaningful visual or technical value.

| Technique                  | Intended Application                              |
| -------------------------- | ------------------------------------------------- |
| Displacement Mapping       | Planetary mountains, craters and surface geometry |
| Normal Mapping             | Fine spacecraft and terrain details               |
| Roughness Mapping          | Metal, rock, ice and surface reflections          |
| Ambient Occlusion          | Contact depth and environmental shading           |
| Soft Shadows               | Natural shadow appearance                         |
| Subsurface Scattering      | Ice and translucent materials                     |
| Volumetric Density         | Clouds, fog, nebulae and cosmic dust              |
| Depth of Field             | Cinematic cameras and photo mode                  |
| Motion Blur                | High-speed movement and acceleration              |
| Bloom                      | Stars, engines and emissive objects               |
| Procedural Mapping         | Planetary textures and terrain variation          |
| PBR Materials              | Physically based surface appearance               |
| Shadow Mapping             | Dynamic object shadows                            |
| Atmospheric Scattering     | Planetary atmospheres and orbital horizons        |
| Blackbody Radiation        | Temperature-informed stellar emission and colour  |
| Rayleigh Scattering        | Atmospheric colour                                |
| Mie Scattering             | Atmospheric haze and particulate scattering       |
| Fresnel Effect             | Atmospheric rim lighting and reflective surfaces  |
| HDR Rendering              | Environments with extreme brightness differences  |
| Tone Mapping               | Preserve visible detail across brightness ranges  |
| Parallax Occlusion Mapping | Apparent surface depth                            |
| Screen-Space Reflections   | Suitable reflective surfaces                      |
| Anisotropic Filtering      | Texture clarity at oblique angles                 |
| Adaptive Mesh Subdivision  | Variable terrain detail                           |
| Temporal Anti-Aliasing     | Reduce visual aliasing where supported            |
| Lens Flare                 | Restrained optical effects                        |
| Gravitational Lensing      | Scientifically informed black hole visualization  |
| Ray Marching               | Volumetric and procedural effects                 |
| Triplanar Mapping          | Seamless terrain texture projection               |

For every technique, document:

- Mathematical principles.
- Visual purpose.
- Suitable environments.
- Implementation method.
- Browser compatibility.
- GPU cost.
- Quality limitations.
- Fallback implementation.

Do not enable computationally expensive effects indiscriminately.

---

# 15. Procedural Generation

Develop deterministic procedural generation using seeded algorithms.

Research and implement appropriate techniques:

- Perlin noise.
- Simplex noise.
- Fractal Brownian motion.
- Voronoi noise.
- Domain warping.
- Ridged multifractal noise.
- Heightmaps.
- Procedural biome generation.
- Texture splatting.
- Signed distance fields.
- Procedural mesh generation.
- Procedural starfields.
- Quadtree terrain subdivision.
- Cube-sphere planetary geometry.

Procedural generation must support:

- Mountains.
- Craters.
- Valleys.
- Rocky terrain.
- Ice formations.
- Planetary biomes.
- Gas giant clouds.
- Asteroids.
- Unmapped planetary surfaces.
- Fictional star systems.
- Fictional galaxies.

Use consistent seeds to reproduce generated environments.

Never overwrite verified real-world data with procedural content without clearly identifying the substitution.

---

# 16. Planetary Rendering

## 16.1 Surface Rendering

- Accurate planetary scale.
- Detailed surface textures.
- Terrain elevation.
- Surface normal maps.
- Roughness maps.
- Displacement where appropriate.
- Craters.
- Mountains.
- Surface shadows.
- Polar regions.

## 16.2 Atmospheric Rendering

- Physically informed scattering.
- Atmospheric density.
- Day-night terminators.
- Sunrise and sunset.
- Orbital rim lighting.
- Clouds.
- Atmospheric haze.
- Dust storms.
- Weather simulation.

## 16.3 Gas Giants

- Dynamic atmospheric bands.
- Cloud layers.
- Storm systems.
- Differential cloud motion.
- Temperature-informed appearance.

## 16.4 Planetary Rings

- Ring geometry.
- Ring particle appearance.
- Transparency.
- Ring shadows.
- Lighting variation.
- Procedural detail.

## 16.5 Stellar Rendering

- Temperature-informed colour.
- Blackbody radiation approximations.
- Emissive surfaces.
- Solar granulation approximations.
- Prominences.
- Solar flares.
- Coronal glow.

## 16.6 Black Holes

- Accretion disks.
- Relativistic visual approximations.
- Gravitational lensing.
- Photon-ring-inspired visualization.
- Appropriate lighting and material behaviour.

Clearly communicate the limits of the implemented physical models.

---

# 17. Cinematic Website and Scroll Experience

The public-facing website must feel like a premium interactive introduction to the game.

## 17.1 Landing Page Experience

Create an immersive cinematic journey:

1. Open with a spectacular orbital view of Earth.
2. Descend visually towards the atmosphere.
3. Introduce Earth-scale exploration.
4. Transition towards a spacecraft launch sequence.
5. Move into orbit.
6. Reveal the Moon.
7. Expand into the Solar System.
8. Transition into interstellar space.
9. Reveal the galactic-scale vision.
10. Present a clear Play INFINITY action.

This sequence is a proposed creative direction and may be refined through visual prototyping.

## 17.2 Scroll Animations

Implement:

- Scroll-triggered reveals.
- Scroll-linked Three.js camera animation.
- Cinematic scene transitions.
- Multi-layer parallax.
- Smooth typography transitions.
- Shader animation controlled by scroll progress.
- Scroll-controlled planetary movement.
- Atmospheric transitions.
- Interactive 3D backgrounds.
- Subtle cursor-responsive movement.
- Progressive environment loading.
- Seamless transitions into gameplay.

Use GSAP and ScrollTrigger where appropriate.

## 17.3 Motion Design Rules

- Animations must support storytelling.
- Maintain consistent timing and easing.
- Avoid excessive bounce effects.
- Avoid abrupt camera movements.
- Avoid unnecessary decorative motion.
- Do not hijack native scrolling.
- Provide reduced-motion alternatives.
- Preserve navigation accessibility.
- Prevent scroll animations from blocking gameplay access.
- Optimize cinematic sequences for different hardware capabilities.

The result should feel like exploring a cinematic universe rather than browsing a generic website.

---

# 18. Vehicle Systems

Develop a unified vehicle architecture with specialized controllers.

## 18.1 Ground Vehicles

- Motorcycles.
- Cars.
- Trucks.
- Exploration rovers.
- Specialized construction vehicles.

Support:

- Acceleration.
- Braking.
- Steering.
- Suspension.
- Wheel friction.
- Terrain response.
- Collision detection.
- Vehicle entry and exit.

## 18.2 Water Vehicles

- Boats.
- Ships.
- Submarines.

Support:

- Buoyancy.
- Hydrodynamic movement.
- Water resistance.
- Surface navigation.
- Underwater exploration.

## 18.3 Aircraft

- Helicopters.
- Private aircraft.
- Commercial aircraft.
- Jets.
- Experimental aircraft.

Support:

- Lift.
- Drag.
- Thrust.
- Aircraft control surfaces.
- Takeoff.
- Landing.
- Flight instruments.
- Assisted flying.

## 18.4 Spacecraft

- Rockets.
- Space shuttles.
- Lunar landers.
- Orbital spacecraft.
- Cargo vessels.
- Exploration spacecraft.
- Interplanetary vessels.
- Interstellar spacecraft.

Support:

- Thrust.
- Fuel.
- Attitude control.
- Orbital manoeuvres.
- Staging.
- Docking.
- Landing.
- Takeoff.
- Atmospheric re-entry.

Each vehicle category must have appropriate controls, camera behaviour, animation, sound and physical approximations.

---

# 19. Physics Engine

## PHY-001 — Gravity

Implement gravitational acceleration using validated physical equations.

Primary spacecraft dynamics should begin with a simplified two-body model before introducing more complex gravitational interactions.

## PHY-002 — Orbital Mechanics

Support:

- Circular orbits.
- Elliptical orbits.
- Orbital inclination.
- Apoapsis.
- Periapsis.
- Escape velocity.
- Orbital velocity.
- Transfer trajectories.
- Orbital rendezvous.

## PHY-003 — Spacecraft Thrust

Calculate thrust according to:

- Engine output.
- Vehicle mass.
- Throttle.
- Orientation.
- Fuel availability.

## PHY-004 — Fuel Simulation

Support:

- Dry mass.
- Propellant mass.
- Specific impulse.
- Fuel flow.
- Remaining delta-v estimates.
- Engine shutdown when fuel is depleted.

## PHY-005 — Attitude Dynamics

Support:

- Pitch.
- Yaw.
- Roll.
- Angular velocity.
- Quaternion orientation.
- Flight stabilization.
- Target orientation.

## PHY-006 — Time Acceleration

Implement safe simulation acceleration.

Restrict high time acceleration during situations such as:

- Powered flight.
- Docking.
- Surface contact.
- Atmospheric flight.
- Close encounters.

Never pass an arbitrarily large frame delta into an unsupported physics integrator.

## PHY-007 — Local Collision Physics

Use an appropriate rigid-body engine for:

- Surface collisions.
- Vehicle collisions.
- Docking contacts.
- Landing gear.
- Local object interactions.

Do not apply the same gravity or motion through multiple physics engines.

## PHY-008 — Validation

Validate simulations against:

- Analytical orbital solutions.
- Known gravitational calculations.
- Energy conservation for appropriate test cases.
- Angular momentum conservation.
- Timestep refinement tests.
- Independent reference datasets.

---

# 20. Spacecraft Construction System

Create a modular spacecraft construction editor.

## 20.1 Components

- Cockpits.
- Command modules.
- Engines.
- Fuel tanks.
- Structural components.
- Batteries.
- Solar panels.
- Radiators.
- Communication equipment.
- Scientific instruments.
- Heat shields.
- Landing gear.
- Docking ports.
- Cargo containers.
- Life-support equipment.

## 20.2 Construction Features

- Component placement.
- Snapping.
- Rotation.
- Symmetry tools.
- Part selection.
- Attachment validation.
- Undo and redo.
- Blueprint saving.
- Blueprint loading.
- Test simulations.
- Vehicle deployment.

## 20.3 Engineering Calculations

Calculate:

- Total vehicle mass.
- Center of mass.
- Center of thrust.
- Center of pressure where applicable.
- Thrust-to-weight ratio.
- Fuel consumption.
- Estimated delta-v.
- Power generation.
- Power consumption.
- Structural load approximations.
- Aerodynamic drag.
- Thermal load approximations.
- Vehicle stability.

Present useful engineering warnings and explanations.

---

# 21. Spacecraft Flight Experience

## 21.1 Flight Controls

- Manual throttle.
- Pitch.
- Yaw.
- Roll.
- Translation controls.
- Flight assist.
- Engine activation.
- Staging.
- Landing gear.
- Docking controls.
- Autopilot in later releases.

## 21.2 Navigation

- Target selection.
- Distance indicators.
- Relative velocity.
- Orbital trajectory display.
- Manoeuvre planning.
- Estimated travel time.
- Fuel estimates.
- Destination markers.
- Navigation warnings.

## 21.3 Spacecraft HUD

Display contextually:

- Speed.
- Altitude.
- Throttle.
- Fuel.
- Delta-v estimates.
- Heading.
- Attitude.
- Target distance.
- Orbital information.
- Power.
- Temperature warnings.
- Navigation instructions.

Avoid information overload.

Provide simplified and advanced HUD modes.

---

# 22. Camera System

Support:

- First-person camera.
- Third-person camera.
- Cockpit camera.
- Free exploration camera.
- Orbital inspection camera.
- Cinematic camera.
- Vehicle-follow camera.
- Planetary surface camera.
- Photo mode.

Implement:

- Smooth target tracking.
- Camera damping.
- Quaternion interpolation.
- Stable reference-frame changes.
- Zoom limits.
- Adjustable movement speed.
- Mouse sensitivity.
- Camera collision where appropriate.
- Controlled camera shake.
- Restrained depth of field.
- Cinematic framing.

Camera movement must preserve player control and communicate the scale of the universe.

---

# 23. Gameplay Animation System

Develop smooth, physically informed animations for:

- Spacecraft movement.
- Engine ignition.
- Engine shutdown.
- Rocket stage separation.
- Landing gear deployment.
- Orbital docking.
- Atmospheric entry.
- Planetary landing.
- Vehicle acceleration.
- Vehicle steering.
- Wheel suspension.
- Cockpit instrument movement.
- Scientific scanning.
- Space station mechanisms.
- Character movement.
- Object interaction.
- Menu transitions.
- HUD transitions.

Research and apply:

- Animation blending.
- State machines.
- Quaternion interpolation.
- Procedural animation.
- Inverse kinematics where appropriate.
- Spring-based motion.
- Critically damped camera movement.
- Frame-rate-independent animation.
- Physically informed easing.

Prevent animation snapping, clipping, sliding, input delay and unstable camera behaviour.

---

# 24. Game Modes

## 24.1 Explorer Mode

- Unlimited exploration camera.
- Astronomical navigation.
- Free celestial body inspection.
- Time controls.
- Scientific information.
- Photography.
- Exploration journal.

## 24.2 Sandbox Mode

- Unlimited or configurable resources.
- Spacecraft construction.
- Vehicle testing.
- Custom scenarios.
- Physics experimentation.
- Adjustable simulation conditions.

## 24.3 Career Mode

- Limited starting resources.
- Contracts.
- Credits.
- Reputation.
- Research.
- Technology unlocks.
- Equipment upgrades.
- Vehicle ownership.
- Progressive exploration opportunities.

## 24.4 Multiplayer Mode

Future capabilities:

- Cooperative exploration.
- Shared missions.
- Shared space stations.
- Cooperative colonies.
- Trading.
- Multiplayer expeditions.
- Persistent sessions.

Multiplayer development must begin only after the single-player simulation architecture is reliable.

---

# 25. Simulation Difficulty

## Arcade

- Simplified vehicle controls.
- Assisted navigation.
- Forgiving mission conditions.
- Optional fictional accelerated travel.

## Assisted

- Physically grounded movement.
- Automated stabilization.
- Navigation recommendations.
- Optional manoeuvre assistance.

## Realistic

- Detailed spacecraft operation.
- Manual orbital planning.
- Fuel management.
- Increased engineering requirements.
- Advanced telemetry.
- More demanding environmental conditions.

Clearly label differences between simulation models.

---

# 26. Core Gameplay Loops

## Primary Loop

Select destination → prepare vehicle → plan route → travel → explore → complete activity → receive rewards → upgrade → explore farther.

## Engineering Loop

Design spacecraft → validate calculations → test vehicle → identify problems → modify design → deploy.

## Scientific Loop

Identify target → select instruments → perform observation → collect information → analyze results → unlock research.

## Economic Loop

Acquire resources → transport resources → trade or manufacture → earn credits → improve operational capability.

## Construction Loop

Select location → acquire materials → construct infrastructure → provide power → expand operation.

---

# 27. Missions System

Support:

- Satellite deployment.
- Orbital rendezvous.
- Space station resupply.
- Cargo transportation.
- Scientific research.
- Planetary surveying.
- Equipment repair.
- Fictional rescue missions.
- Resource extraction.
- Lunar expeditions.
- Mars expeditions.
- Interplanetary exploration.
- Interstellar exploration.
- Colony development.

Every mission must define:

- Unique ID.
- Title.
- Description.
- Objectives.
- Location.
- Prerequisites.
- Required equipment.
- Difficulty.
- Rewards.
- Success conditions.
- Failure conditions.
- Recovery conditions.

Start with handcrafted missions before introducing procedural mission generation.

---

# 28. Science and Discovery

## Scientific Instruments

- Cameras.
- Spectrometers.
- Geological sensors.
- Atmospheric sensors.
- Temperature sensors.
- Radar.
- Mapping instruments.
- Resource detectors.
- Astronomical telescopes.

## Discovery Activities

- Surface scanning.
- Atmospheric analysis.
- Geological sampling.
- Mineral detection.
- Planetary mapping.
- Astronomical observation.
- Scientific experimentation.

## Discovery Journal

Record:

- Location.
- Coordinates.
- Simulation date.
- Collected observations.
- Discovered resources.
- Screenshots.
- Scientific metadata.
- Data confidence.
- Mission history.

Do not label previously known real celestial bodies as new scientific discoveries.

---

# 29. Progression System

Develop progression through:

- Experience.
- Credits.
- Research points.
- Reputation.
- Pilot certifications.
- Engineering certifications.
- Scientific achievements.
- Technology unlocks.
- Equipment upgrades.
- Vehicle ownership.
- Infrastructure ownership.

Progression must reward meaningful accomplishment rather than repetitive grinding.

---

# 30. Economy System

Future economic simulation must include:

- Resource extraction.
- Manufacturing.
- Cargo transportation.
- Fuel purchases.
- Equipment purchases.
- Vehicle trading.
- Supply and demand.
- Station marketplaces.
- Regional pricing.
- Operational expenses.
- Maintenance.

Economic rules must be understandable and internally consistent.

Avoid pay-to-win progression.

---

# 31. Space Stations and Colonies

## Orbital Infrastructure

- Docking facilities.
- Refueling stations.
- Storage.
- Research laboratories.
- Industrial modules.
- Solar power generation.
- Habitation modules.

## Planetary Infrastructure

- Habitats.
- Mining facilities.
- Research stations.
- Warehouses.
- Landing pads.
- Power generators.
- Manufacturing facilities.
- Transportation networks.

Develop persistent construction, resource consumption and operational management.

---

# 32. UI/UX Design System

## Visual Identity

- Original aerospace-inspired design.
- Deep black and charcoal backgrounds.
- Clean typography.
- Restrained cyan, white and amber.
- High information clarity.
- Consistent spacing.
- Contextual controls.
- Cinematic imagery.
- Purposeful animations.

Avoid generic dashboards, unnecessary glass effects, excessive gradients and excessive decorative elements.

## Required Interfaces

- Landing page.
- Main menu.
- Mode selection.
- Loading screen.
- Celestial body finder.
- Universe map.
- Planet information panel.
- Flight HUD.
- Cockpit interface.
- Orbital planner.
- Spacecraft builder.
- Mission dashboard.
- Discovery journal.
- Economy interface.
- Inventory.
- Settings.
- Graphics configuration.
- Save management.
- Pause menu.

The universe must remain the dominant visual focus.

---

# 33. Audio Design

Create an immersive, original audio identity.

Support:

- Spacecraft interior ambience.
- Mechanical systems.
- Engine vibrations.
- Cockpit switches.
- Radio communication.
- Warning alarms.
- Atmospheric wind.
- Surface environmental sounds.
- Vehicle sounds.
- Original ambient soundtrack.

Respect the absence of ordinary sound propagation through vacuum.

Allow optional cinematic sound effects.

Provide separate volume settings for:

- Master audio.
- Music.
- Environment.
- Vehicles.
- Interface.
- Voice and communications.

Use original or appropriately licensed audio assets.

---

# 34. Controls and Accessibility

## Default Controls

Define context-specific keyboard and mouse mappings for:

- Camera movement.
- Vehicle controls.
- Spacecraft throttle.
- Pitch.
- Yaw.
- Roll.
- Target selection.
- Map.
- Pause.
- Time acceleration.
- Flight assist.
- Interaction.

## Accessibility Requirements

- Rebindable controls.
- Adjustable sensitivity.
- Adjustable text size.
- High-contrast information.
- Reduced-motion mode.
- Optional camera shake.
- Optional motion blur.
- Colour-independent status indicators.
- Clear onboarding.
- Keyboard-accessible menus.
- Configurable audio.
- Assistance options.

Do not rely exclusively on colour to communicate warnings.

---

# 35. Performance Requirements

## PERF-001 — Frame Rate

Target smooth 60 FPS at a reasonable desktop rendering resolution on the specified development hardware.

Measure actual results rather than assuming performance.

## PERF-002 — Frame Pacing

Prioritize stable frame times and minimize visible stuttering.

## PERF-003 — Resource Management

Implement:

- GPU resource disposal.
- Texture compression.
- Lazy asset loading.
- Geometry reuse.
- Instancing.
- Object pooling where appropriate.
- Memory monitoring.
- Asset eviction.
- Context-loss recovery.

## PERF-004 — Background Processing

Move expensive calculations into Web Workers when appropriate.

Introduce WebAssembly only when profiling demonstrates meaningful benefit.

## PERF-005 — Graphics Settings

Provide:

- Low.
- Medium.
- High.
- Ultra.
- Cinematic.
- Custom.

Configurable settings:

- Texture quality.
- Shadow quality.
- Render resolution.
- Terrain detail.
- Atmospheric quality.
- Cloud and volumetric quality.
- Bloom.
- Motion blur.
- Depth of field.
- Anti-aliasing.
- Reflections.
- Particle density.
- Frame rate limit.

## PERF-006 — Loading

Use progressive loading for large environments.

Avoid blocking the player while unrelated high-resolution assets download.

## PERF-007 — Browser Compatibility

Validate on representative desktop versions of:

- Chrome.
- Safari.
- Edge.
- Firefox.

Provide graceful fallback behaviour when advanced rendering capabilities are unavailable.

---

# 36. Multiplayer Architecture

Multiplayer is a long-term feature.

Requirements:

- Authoritative server simulation.
- Player synchronization.
- Shared astronomical environment.
- Replicated spacecraft state.
- Network interpolation.
- Connection recovery.
- Persistent sessions.
- Conflict resolution.
- Data version compatibility.
- Server-side validation.
- Multiplayer-safe time acceleration policies.

Avoid treating individual player time warp as automatically compatible with a shared simulation.

Do not implement multiplayer before validating single-player gameplay.

---

# 37. Save and Persistence

Initial persistence should use IndexedDB or another justified browser-compatible approach.

Save:

- Player progress.
- Vehicle state.
- Current location.
- Simulation time.
- Settings.
- Spacecraft blueprints.
- Mission history.
- Exploration journal.
- Inventory.
- Construction state.

Requirements:

- Versioned save schema.
- Save migrations.
- Corruption handling.
- Import and export where appropriate.
- Automatic checkpoints.
- Manual save.
- Safe recovery after browser interruption.

Never use temporary rendering coordinates as the authoritative saved player location.

---

# 38. Security and Privacy

- Never expose private API keys.
- Validate imported datasets.
- Validate multiplayer inputs.
- Sanitize user-generated content.
- Avoid unauthorized external asset downloads.
- Document third-party dependencies.
- Protect authentication data if accounts are introduced.
- Use minimum required permissions.
- Avoid collecting unnecessary personal information.
- Maintain dependency security checks.

---

# 39. System Architecture

Separate the implementation into modular systems:

1. Universe Engine.
2. Astronomical Data Engine.
3. Time Engine.
4. Coordinate Engine.
5. Rendering Engine.
6. Camera Engine.
7. Physics Engine.
8. Terrain Engine.
9. Atmosphere Engine.
10. Weather Engine.
11. Vehicle Engine.
12. Spacecraft Engineering Engine.
13. Character Engine.
14. Animation Engine.
15. Mission Engine.
16. Progression Engine.
17. Discovery Engine.
18. Economy Engine.
19. Construction Engine.
20. Audio Engine.
21. Input Engine.
22. Persistence Engine.
23. UI Engine.
24. Multiplayer Engine.
25. Performance Monitoring Engine.

Each module must define:

- Purpose.
- Responsibilities.
- Inputs.
- Outputs.
- Dependencies.
- Data contracts.
- Failure handling.
- Testing requirements.

Avoid creating unnecessary empty modules or abstractions before their implementation is needed.

---

# 40. Proposed Repository Structure

```text
INFINITY/
├── public/
│   ├── assets/
│   ├── textures/
│   ├── models/
│   ├── audio/
│   └── data/
├── src/
│   ├── app/
│   ├── engines/
│   │   ├── universe/
│   │   ├── astronomy/
│   │   ├── time/
│   │   ├── coordinates/
│   │   ├── physics/
│   │   ├── rendering/
│   │   ├── camera/
│   │   ├── terrain/
│   │   ├── atmosphere/
│   │   └── vehicles/
│   ├── gameplay/
│   ├── scenes/
│   ├── components/
│   ├── shaders/
│   ├── materials/
│   ├── animations/
│   ├── interfaces/
│   ├── stores/
│   ├── workers/
│   ├── hooks/
│   ├── utilities/
│   ├── types/
│   └── styles/
├── tools/
│   ├── astronomy/
│   ├── asset-processing/
│   └── validation/
├── tests/
├── docs/
├── AGENTS.md
├── README.md
└── package.json
```

This structure is a proposed foundation. Create directories as their functionality becomes necessary.

---

# 41. Feature Prioritization

| Priority | Definition                                                |
| -------- | --------------------------------------------------------- |
| P0       | Required for the current release gate                     |
| P1       | Important improvement following foundational requirements |
| P2       | Advanced feature                                          |
| P3       | Long-term expansion                                       |

## Initial P0 Requirements

- Project initialization.
- Stable browser-based 3D rendering.
- Astronomical data processing.
- Sun, eight planets and Moon.
- Validated planetary positions.
- Time simulation.
- Camera navigation.
- Celestial body selection.
- Search.
- Planetary information.
- Coordinate precision.
- Core testing.
- Performance monitoring.

## Subsequent P1 Requirements

- Controllable spacecraft.
- Orbital physics.
- Fuel simulation.
- Atmospheric rendering.
- Trajectory display.
- Planetary landings.
- Basic spacecraft construction.

## P2 Requirements

- Career mode.
- Missions.
- Detailed planetary terrain.
- Economy.
- Earth vehicles.
- Scientific scanning.
- Orbital infrastructure.

## P3 Requirements

- Interstellar exploration.
- Galactic exploration.
- Colonies.
- Persistent multiplayer.
- Deep-universe expansion.
- Advanced civilization systems.

---

# 42. MVP Definition

The MVP must deliver a meaningful playable experience rather than a static Solar System visualization.

## Foundation Release — v0.1

- Interactive Solar System.
- Ten initial celestial bodies.
- Validated astronomical positions.
- Time simulation.
- Camera control.
- Search and selection.
- Information panels.
- Stable browser performance.

## Spaceflight Release — v0.2

- Controllable spacecraft.
- Gravity.
- Thrust.
- Fuel.
- Orbital trajectories.
- Navigation.
- Earth-to-Moon approach scenario.

## Playable MVP — v0.3

- Original spacecraft.
- Earth orbital starting scenario.
- Earth-to-Moon travel.
- Lunar landing at an initial test location.
- Basic engineering decisions.
- Mission completion.
- Save and recovery.
- Accessible tutorials.
- Polished cinematic presentation.

The target gameplay loop is:

**Prepare a spacecraft → enter or begin in Earth orbit → navigate to the Moon → land → complete a scientific objective.**

A surface launch from Earth and safe return can follow when atmospheric and spacecraft systems are validated.

---

# 43. Full Development Roadmap

## Phase 0 — Project Foundation

- Environment inspection.
- Dependency verification.
- PRD creation.
- Architecture documentation.
- Git initialization.
- Application initialization.
- Testing configuration.
- Basic 3D scene.
- Basic camera controls.
- Performance baseline.

**Exit criteria:** The application runs, tests pass and the production build succeeds.

## Phase 1 — Astronomical Foundation

- Scientific data pipeline.
- Solar System catalog.
- Simulation clock.
- Celestial positions.
- Physical and map scales.
- Camera-relative rendering.
- Search and selection.
- Planetary metadata.
- Astronomical validation.

**Exit criteria:** The Solar System can be explored with reliable, date-dependent planetary positions.

## Phase 2 — Cinematic Presentation

- Visual identity.
- Landing page.
- Scroll animations.
- Planetary materials.
- Atmospheric visual effects.
- Cinematic cameras.
- Graphics settings.
- Performance optimization.

**Exit criteria:** The game has an original, visually polished introduction and smooth exploration experience.

## Phase 3 — Spaceflight Engine

- Spacecraft controls.
- Gravity.
- Thrust.
- Fuel.
- Attitude dynamics.
- Orbital trajectories.
- Flight assistance.
- Earth-to-Moon navigation.

**Exit criteria:** Players can control a spacecraft and complete a validated orbital travel scenario.

## Phase 4 — Planetary Exploration

- Planetary terrain.
- Atmospheric models.
- Local collisions.
- Landing.
- Takeoff.
- Surface exploration.
- Rovers.

**Exit criteria:** Players can land on and explore an initial lunar environment.

## Phase 5 — Spacecraft Engineering

- Modular builder.
- Part placement.
- Engineering calculations.
- Vehicle validation.
- Blueprint saving.
- Test simulations.

**Exit criteria:** Players can build and operate multiple valid spacecraft configurations.

## Phase 6 — Career and Scientific Gameplay

- Contracts.
- Missions.
- Scientific instruments.
- Discovery journal.
- Research.
- Rewards.
- Certifications.
- Progression.

**Exit criteria:** A complete repeatable career gameplay loop exists.

## Phase 7 — Earth Integration

- Geographical rendering.
- Terrain streaming.
- Licensed imagery.
- Roads.
- Airports.
- Multiple vehicle categories.
- Earth-to-orbit transitions.

**Exit criteria:** Selected real-world environments are navigable with working vehicles.

## Phase 8 — Economy and Infrastructure

- Mining.
- Trading.
- Manufacturing.
- Stations.
- Construction.
- Resource management.
- Colonies.

**Exit criteria:** Players can establish and maintain persistent infrastructure.

## Phase 9 — Interstellar Engine

- Stellar catalogs.
- Known exoplanets.
- Procedural star systems.
- Interstellar navigation.
- Scientifically labelled fictional travel technologies.

**Exit criteria:** Players can navigate between multiple star systems.

## Phase 10 — Galactic and Deep-Universe Expansion

- Galaxy-scale rendering.
- Known galaxies.
- Cosmic structures.
- Procedural regions.
- Multi-scale navigation.

**Exit criteria:** Galaxy-scale exploration operates without compromising local precision.

## Phase 11 — Multiplayer

- Dedicated servers.
- Shared simulation.
- Synchronization.
- Cooperative missions.
- Persistent expeditions.
- Security validation.

**Exit criteria:** Multiple players can reliably participate in a shared exploration session.

## Phase 12 — Production Quality

- Comprehensive optimization.
- Accessibility.
- Tutorial refinement.
- Asset improvement.
- Audio production.
- Gameplay balancing.
- Security testing.
- Browser compatibility.
- Bug fixing.
- Deployment.

**Exit criteria:** The agreed release scope meets documented quality and acceptance standards.

---

# 44. Testing Strategy

## Unit Testing

Test:

- Coordinate transformations.
- Time conversions.
- Orbital calculations.
- Gravity.
- Fuel consumption.
- Data interpolation.
- Vehicle mass calculations.
- Procedural seeds.
- Mission conditions.

## Integration Testing

Test:

- Astronomical data integration.
- Rendering synchronization.
- Camera reference-frame changes.
- Physics and collision handoffs.
- Save and load.
- Vehicle state transitions.
- Gameplay progression.

## Browser Testing

Use Playwright for:

- Application startup.
- Navigation.
- Search.
- Settings.
- Input handling.
- Game-state transitions.
- Loading errors.
- Browser compatibility.

## Visual Testing

Review:

- Lighting consistency.
- Texture quality.
- Animation smoothness.
- Atmospheric appearance.
- Shadow accuracy.
- Camera movement.
- Shader artifacts.
- Visual transitions.
- UI responsiveness.

## Performance Testing

Measure:

- FPS.
- Frame-time distribution.
- CPU usage.
- Memory usage.
- GPU workload where observable.
- Draw calls.
- Texture allocations.
- Asset loading.
- Long-session stability.

## Gameplay Testing

Evaluate:

- Ease of learning.
- Control responsiveness.
- Mission completion.
- Gameplay enjoyment.
- Scientific understanding.
- Exploration engagement.
- Player frustration.
- Difficulty balance.

---

# 45. Acceptance Criteria

| ID     | Requirement         | Acceptance Criteria                                              |
| ------ | ------------------- | ---------------------------------------------------------------- |
| AC-001 | Application startup | Launches without critical console errors                         |
| AC-002 | Solar System        | All ten initial bodies render                                    |
| AC-003 | Astronomical data   | Positions validated against matching reference data              |
| AC-004 | Time controls       | Pause, resume and supported time acceleration function correctly |
| AC-005 | Camera              | Smooth navigation with no major precision artifacts              |
| AC-006 | Search              | Every supported celestial body is discoverable                   |
| AC-007 | Coordinate system   | Origin changes preserve authoritative physical state             |
| AC-008 | Materials           | No obvious clipping, missing textures or incorrect shading       |
| AC-009 | Scroll experience   | Smooth, accessible and non-blocking                              |
| AC-010 | Performance         | Documented benchmarks meet agreed release targets                |
| AC-011 | Spacecraft          | Thrust, attitude and fuel behave consistently                    |
| AC-012 | Orbit simulation    | Validated mathematical test cases pass                           |
| AC-013 | Landing             | Initial lunar landing scenario is playable                       |
| AC-014 | Persistence         | Valid save data restores player state                            |
| AC-015 | Accessibility       | Required controls and settings are usable                        |
| AC-016 | Asset licensing     | All released assets have recorded provenance                     |
| AC-017 | Production build    | Builds successfully without unresolved critical errors           |
| AC-018 | Documentation       | Implementation and known limitations are accurately recorded     |

Acceptance criteria apply when their corresponding development phase is reached.

---

# 46. Risk Assessment

| Risk                            | Severity | Mitigation                                           |
| ------------------------------- | -------- | ---------------------------------------------------- |
| Excessive project scope         | High     | Strict release gates                                 |
| Browser performance limitations | High     | Profiling, LOD and quality settings                  |
| Astronomical precision problems | High     | Hierarchical coordinates and validation              |
| Scientific inaccuracies         | High     | Verified datasets and independent tests              |
| Complex orbital physics         | High     | Incremental mathematical models                      |
| Planetary terrain complexity    | High     | Localized prototypes before global expansion         |
| GPU memory pressure             | High     | Compression and asset streaming                      |
| Third-party API costs           | Medium   | Offline datasets and usage monitoring                |
| Map licensing restrictions      | High     | Verify permissions before integration                |
| Multiplayer synchronization     | High     | Authoritative simulation and deferred implementation |
| Poor navigation experience      | Medium   | Assisted controls and playtesting                    |
| Overly expensive visual effects | High     | Performance budgets and scalable presets             |
| Technical debt                  | High     | Modular architecture and continuous testing          |

---

# 47. Monetization Strategy

Do not introduce monetization during the initial development phases.

Potential future models:

- Free basic exploration mode.
- One-time premium purchase.
- Optional expansion packs.
- Educational licensing.
- Original cosmetic content.

Avoid:

- Pay-to-win systems.
- Intrusive advertisements.
- Gambling mechanics.
- Unnecessary subscriptions.
- Manipulative progression.

Validate demand before selecting a monetization model.

---

# 48. Success Metrics

## Technical

- Browser startup reliability.
- Frame-time stability.
- Astronomical validation results.
- Simulation accuracy.
- Memory stability.
- Automated test coverage.
- Crash frequency.

## Gameplay

- Tutorial completion rate.
- Mission completion rate.
- Average exploration session duration.
- Repeat visits.
- Player satisfaction.
- Spacecraft customization engagement.
- Exploration diversity.

## Product

- Active players.
- Returning players.
- Feedback quality.
- Geographic and platform compatibility.
- Community engagement.
- Feature adoption.

Establish actual targets after initial playtesting.

Do not invent usage statistics.

---

# 49. Persistent Documentation

Create and maintain the following files:

| Document                      | Purpose                                   |
| ----------------------------- | ----------------------------------------- |
| AGENTS.md                     | Permanent development instructions        |
| README.md                     | Overview, installation and execution      |
| docs/PRD.md                   | Product requirements                      |
| docs/GAME_DESIGN.md           | Gameplay design                           |
| docs/ARCHITECTURE.md          | Technical architecture                    |
| docs/ROADMAP.md               | Development milestones                    |
| docs/PROGRESS.md              | Current status                            |
| docs/DECISIONS.md             | Engineering decisions                     |
| docs/DATA_SOURCES.md          | Scientific provenance                     |
| docs/ASSETS.md                | Asset inventory and licenses              |
| docs/TESTING.md               | Testing strategy and results              |
| docs/CHANGELOG.md             | Version history                           |
| docs/CONTROLS.md              | Input documentation                       |
| docs/PERFORMANCE.md           | Profiling and optimization                |
| docs/KNOWN_ISSUES.md          | Limitations and technical debt            |
| docs/VISUAL_ENGINEERING.md    | Rendering techniques                      |
| docs/SHADERS_AND_MATERIALS.md | Shader and material architecture          |
| docs/ANIMATION_SYSTEM.md      | Gameplay animation systems                |
| docs/MOTION_DESIGN.md         | Scroll animations and cinematic direction |
| docs/ART_DIRECTION.md         | Visual identity and quality standards     |

This PRD is the primary product specification. Additional documents must expand it without introducing contradictory requirements.

---

# 50. Primary Technical References

Use official documentation and scientific resources during development.

- Three.js: [https://threejs.org/docs/](https://threejs.org/docs/)
- React Three Fiber: [https://r3f.docs.pmnd.rs/](https://r3f.docs.pmnd.rs/)
- GSAP: [https://gsap.com/docs/](https://gsap.com/docs/)
- CesiumJS: [https://cesium.com/platform/cesiumjs/](https://cesium.com/platform/cesiumjs/)
- NASA JPL Horizons: [https://ssd.jpl.nasa.gov/horizons/](https://ssd.jpl.nasa.gov/horizons/)
- NASA NAIF SPICE: [https://naif.jpl.nasa.gov/](https://naif.jpl.nasa.gov/)
- NASA Planetary Data System: [https://pds.nasa.gov/](https://pds.nasa.gov/)
- ESA Gaia: [https://www.cosmos.esa.int/web/gaia](https://www.cosmos.esa.int/web/gaia)
- NASA Exoplanet Archive: [https://exoplanetarchive.ipac.caltech.edu/](https://exoplanetarchive.ipac.caltech.edu/)
- OpenStreetMap: [https://www.openstreetmap.org/](https://www.openstreetmap.org/)
- Blender: [https://www.blender.org/](https://www.blender.org/)

Verify current documentation, dataset availability and applicable licenses before implementation.

---

# 51. Permanent Development Instructions

At the beginning of every development session:

1. Inspect the current workspace.
2. Read AGENTS.md.
3. Read this PRD.
4. Read the technical architecture.
5. Read the current development progress.
6. Identify the active phase.
7. Review relevant existing code.
8. Identify dependencies and blockers.
9. Present a concise implementation plan.
10. Implement the next verified milestone.

During implementation:

- Work incrementally.
- Maintain modular, strongly typed code.
- Preserve existing working functionality.
- Never delete unrelated project files.
- Ask before destructive operations.
- Verify dependencies.
- Use appropriately licensed assets.
- Maintain scientific accuracy.
- Explain significant architectural decisions.
- Test important features.
- Review console errors.
- Conduct visual testing when applicable.
- Profile performance.
- Fix regressions.
- Update documentation.
- Record known limitations.

Actively research and learn the graphics, physics, animation, simulation and software engineering techniques required for the current feature.

Translate research into appropriate implementations rather than merely documenting terminology.

Whenever a better technical approach exists, describe its benefits, trade-offs and compatibility implications.

Do not copy existing games or their proprietary assets.

---

# 52. Definition of Done

A feature is complete only when:

- Its requirements are implemented.
- It functions in the browser.
- Relevant tests pass.
- No unresolved critical console errors remain.
- No existing feature has regressed.
- Visual quality has been reviewed.
- Performance has been evaluated.
- Scientific claims are supported.
- Documentation is updated.
- Known limitations are recorded.
- Acceptance criteria are satisfied.

A placeholder, static mockup or untested implementation must never be reported as a completed production feature.

---

# 53. Immediate Implementation Order

Begin with Phase 0.

1. Inspect the repository and development environment.
2. Confirm installed Node.js, package manager, Git and Python tooling.
3. Review the PRD.
4. Create AGENTS.md.
5. Create supporting project documentation.
6. Initialize the React and TypeScript application if necessary.
7. Configure Three.js and React Three Fiber.
8. Establish the initial architecture.
9. Configure testing.
10. Create a minimal interactive 3D scene.
11. Render the Sun, Earth and Moon using labelled placeholder or verified data.
12. Implement basic camera navigation.
13. Establish the rendering performance baseline.
14. Run type checks.
15. Run automated tests.
16. Run the production build.
17. Record implementation results.
18. Continue into Phase 1 when the foundation has been verified.

Do not attempt to implement the complete universe, all gameplay systems and all visual effects in a single operation.

Develop continuously towards the complete product vision through independently verifiable releases.

---

# 54. Final Product Objective

INFINITY must ultimately become an original, scientifically grounded, visually spectacular and deeply interactive universe exploration game.

It should combine the freedom of open-world games, the accuracy of astronomical simulations, the depth of spacecraft engineering and the immersion of cinematic space exploration.

Every major engineering decision should support that objective.

**Build the universe. Make it explorable. Make it playable.**

---

<!-- Part II, added in version 1.1. Sections are numbered E1 to E27 so they do not clash with Part I. Status and priorities live in FEATURE_BACKLOG.md. -->

# INFINITY — DIFFERENTIATING FEATURES AND ADVANCED GAMEPLAY EXPANSION

## E1. Objective

Expand INFINITY's existing product vision by integrating the following researched features.

The objective is to transform INFINITY from an astronomical exploration simulator into a scientifically grounded, interactive, intelligent and immersive universe simulation game.

Preserve all existing functionality, architectural decisions and completed development work unless a technically necessary improvement is identified.

Do not restart the project.

## E2. Preliminary Instructions

Before making changes:

1. Read the existing AGENTS.md, PRD, Game Design Document, Technical Architecture, Roadmap and Progress documents.
2. Inspect the current implementation.
3. Identify completed, partially implemented and planned features.
4. Identify dependencies between existing systems and these new requirements.
5. Determine which features can be introduced immediately and which require future development phases.
6. Update the existing documentation with the expanded product requirements.
7. Continue the current development phase without introducing unnecessary scope disruption.

---

## E3. Historical Space Mission Mode

Create a dedicated historical exploration mode using available real spacecraft trajectory data.

Support missions such as:

- Apollo lunar missions.
- Voyager 1 and Voyager 2.
- Chandrayaan missions.
- Mars rover expeditions.
- Cassini.
- New Horizons.
- James Webb Space Telescope deployment.
- Parker Solar Probe.
- Artemis missions where documented data is available.

### Requirements

- Historically accurate simulation dates.
- Available mission trajectories.
- Mission timelines.
- Spacecraft information.
- Interactive trajectory visualization.
- Cinematic mission playback.
- Multiple camera perspectives.
- Educational explanations.
- Historical mission comparisons.

Allow players to switch between historical observation and fictional interactive scenarios.

Never present fictional alternative mission outcomes as historical facts.

Use NASA JPL Horizons, NAIF SPICE, NASA mission archives and other appropriate authoritative sources.

---

## E4. Dynamic Astronomical Event System

Develop an event prediction and observation system.

Support:

- Solar eclipses.
- Lunar eclipses.
- Planetary conjunctions.
- Planetary transits.
- Meteor showers.
- Comet appearances.
- Planetary oppositions.
- Occultations.
- Equinoxes and solstices.
- Other scientifically supported astronomical events.

### Features

- Astronomical event calendar.
- Countdown to upcoming events.
- Historical event playback.
- Observation location recommendations.
- Event-specific camera presets.
- Cinematic event visualization.
- Photography challenges.
- Event-based educational missions.
- Shareable observation links.

Calculate events from validated astronomical data wherever possible.

Clearly identify prediction uncertainty and unsupported dates.

---

## E5. AI Mission Assistant

Develop an intelligent onboard assistant with access to the player's actual simulation state.

The assistant should eventually support:

- Natural-language interaction.
- Contextual flight guidance.
- Orbital mechanics explanations.
- Spacecraft diagnostics.
- Fuel analysis.
- Landing recommendations.
- Mission planning.
- Navigation assistance.
- Scientific explanations.
- Engineering recommendations.
- Emergency assistance.

Example player questions:

- Why am I losing altitude?
- Do I have sufficient fuel to reach Mars?
- What is my current orbital velocity?
- Which engine is malfunctioning?
- When should I perform my next orbital manoeuvre?
- Where can I safely land?
- How can I improve my spacecraft design?

### Architecture

The AI assistant must access deterministic simulation tools through structured interfaces.

Potential tools include:

- Get spacecraft state.
- Get celestial body information.
- Calculate orbital parameters.
- Estimate fuel consumption.
- Analyze vehicle design.
- Evaluate proposed trajectories.
- Retrieve scientific references.
- Diagnose simulated equipment failures.

Never allow the language model to fabricate telemetry, physical calculations or scientific measurements.

Require appropriate player authorization before the assistant executes consequential spacecraft actions.

Begin with deterministic contextual assistance before introducing external language model dependencies.

---

## E6. Interactive Spacecraft Interiors

Develop explorable spacecraft interiors with functional interaction.

Support:

- First-person movement.
- Functional cockpit instruments.
- Engineering terminals.
- Navigation computers.
- Cargo compartments.
- Airlocks.
- Living quarters.
- Research laboratories.
- Equipment storage.
- Observation windows.
- Maintenance access points.

### Gameplay Interactions

- Operate switches and controls.
- Inspect spacecraft systems.
- Diagnose failures.
- Replace damaged components.
- Manage power distribution.
- Access mission information.
- Enter and exit spacecraft.
- Perform extravehicular activities.
- Dock with stations.
- Transfer between connected spacecraft.

Ensure that the interior reflects the actual spacecraft configuration wherever technically feasible.

---

## E7. Dynamic Emergency and Equipment Failure System

Introduce contextual emergencies that require meaningful player decisions.

Potential events:

- Engine malfunction.
- Fuel leakage.
- Oxygen leakage.
- Electrical failure.
- Battery depletion.
- Communication loss.
- Navigation system failure.
- Thermal overload.
- Solar radiation events.
- Micrometeoroid damage.
- Landing gear failure.
- Equipment degradation.
- Structural damage.

### Requirements

- Failures should have understandable causes.
- Provide appropriate warning indicators.
- Include diagnostic information.
- Allow multiple recovery solutions where possible.
- Scale frequency and difficulty by gameplay mode.
- Avoid unfair random failures.
- Maintain consistent simulation consequences.
- Support emergency mission scenarios.

Introduce equipment reliability, maintenance requirements and component wear.

---

## E8. Realistic Communication and Signal Network

Simulate communication limitations across astronomical distances.

Support:

- Light-speed communication delay.
- Signal strength.
- Antenna direction.
- Communication range.
- Planetary signal obstruction.
- Solar conjunction interference.
- Relay satellites.
- Deep-space communication networks.
- Autonomous spacecraft operation.

Calculate approximate communication latency using distance divided by the speed of light.

Create a communication interface displaying:

- Connected stations.
- Signal strength.
- Estimated one-way latency.
- Estimated response time.
- Signal interruptions.
- Available relay routes.

Allow simplified instant communication in appropriate casual modes.

---

## E9. Advanced Mission Planning System

Develop a sophisticated mission planning interface.

Support:

- Launch-window calculations.
- Orbital transfer planning.
- Delta-v estimation.
- Travel-time estimation.
- Gravity-assist trajectories.
- Multi-planet itineraries.
- Hohmann transfers.
- Aerobraking.
- Bi-elliptic transfers where appropriate.
- Orbital inclination changes.
- Rendezvous planning.
- Fuel-efficient trajectories.
- Trajectory comparison.
- Mission feasibility analysis.

Research and implement appropriate mathematical methods, including:

- Keplerian orbital elements.
- Lambert's problem.
- Patched-conic approximations.
- Numerical trajectory integration.
- Optimization algorithms.
- Porkchop plot visualization.

The planner must clearly indicate assumptions, numerical uncertainty and limitations.

Do not claim that approximate trajectories are suitable for actual aerospace operations.

---

## E10. Cosmic Mysteries and Environmental Storytelling

Create original fictional storylines connected to universe exploration.

Potential experiences:

- Unidentified radio signals.
- Abandoned research stations.
- Lost expeditions.
- Derelict spacecraft.
- Unexplained astronomical observations.
- Encrypted research logs.
- Missing scientific instruments.
- Forgotten colonies.
- Unexpected discoveries.
- Interconnected mysteries across planetary systems.

Develop a knowledge-driven exploration system where new information unlocks additional opportunities.

Avoid repetitive missions that merely instruct the player to travel to another waypoint.

Players should investigate, interpret evidence and develop hypotheses.

Clearly distinguish fictional narrative content from scientific information.

---

## E11. Advanced Life Support

Introduce optional spacecraft and planetary habitation management.

Simulate:

- Oxygen availability.
- Carbon dioxide management.
- Atmospheric pressure.
- Temperature.
- Radiation exposure.
- Water storage.
- Water recycling.
- Food availability.
- Energy consumption.
- Waste processing.
- Equipment maintenance.

Support different complexity settings:

- Disabled.
- Simplified.
- Advanced simulation.

Connect life support to spacecraft design, mission duration and colony development.

---

## E12. Advanced Astronomical Phenomena

Expand the scientific simulation to support:

- Lagrange points.
- Tidal locking.
- Roche limits.
- Binary star systems.
- Gravitational perturbations.
- N-body gravity where justified.
- Planetary magnetic fields.
- Radiation belts.
- Habitable zones.
- Stellar evolution.
- Light-travel delay.
- Exoplanet transit detection.
- Spectroscopy.
- Gravitational lensing.
- Relativistic time dilation in appropriate advanced scenarios.

Research each phenomenon before implementation.

Use validated physical models where practical and explicitly label simplified or artistic approximations.

---

## E13. Interactive Astronomy Laboratory

Create a separate Science Lab mode for experimentation.

Allow players to:

- Create hypothetical planetary systems.
- Adjust celestial body mass.
- Modify orbital velocity.
- Explore gravitational interactions.
- Compare celestial body sizes.
- Visualize gravitational fields.
- Experiment with binary stars.
- Investigate orbital stability.
- Observe hypothetical astronomical collisions.
- Simulate stellar evolution.
- Analyze exoplanet detection methods.
- Visualize atmospheric composition.
- Experiment with orbital trajectories.

The Science Lab must operate independently from the authoritative main universe.

Experiments must never permanently modify the scientifically grounded universe unless the player explicitly creates a separate fictional scenario.

Provide educational explanations, graphs and simulation controls.

---

## E14. Scientific Instruments and Discovery Mechanics

Expand scientific gameplay beyond basic scanning.

Develop:

- Optical telescopes.
- Radio telescopes.
- Spectrometers.
- Radar systems.
- Magnetometers.
- Radiation detectors.
- Thermal cameras.
- Geological sensors.
- Atmospheric sensors.
- Ground-penetrating radar approximations.
- Orbital mapping instruments.

Introduce interactive scientific activities:

- Exoplanet detection using transit light curves.
- Stellar classification.
- Spectral analysis.
- Geological sampling.
- Mineral identification.
- Atmospheric analysis.
- Magnetic-field visualization.
- Scientific photography.
- Planetary mapping.

Record observations with instrument metadata, location, date, confidence and provenance.

---

## E15. Intelligent Crew and Autonomous Systems

Develop AI-controlled crew members and autonomous exploration equipment.

### AI Crew

- Pilots.
- Engineers.
- Scientists.
- Medical personnel.
- Navigation specialists.
- Maintenance personnel.

Allow players to assign tasks and manage responsibilities.

### Autonomous Systems

- Exploration rovers.
- Scientific drones.
- Survey satellites.
- Mining equipment.
- Automated cargo transportation.
- Research probes.
- Autonomous stations.

Implement deterministic task systems, behaviour trees or state machines before introducing unnecessary language-model-based NPC behaviour.

Advanced systems may support high-level natural-language commands mapped to validated tasks.

---

## E16. Programmable Spacecraft and Automation

Develop a safe programmable automation system.

Allow players to create logic for:

- Automated docking.
- Solar panel alignment.
- Resource collection.
- Power management.
- Scientific observations.
- Satellite operation.
- Rover navigation.
- Cargo transportation.
- Emergency procedures.
- Space station maintenance.

Start with a visual node-based logic editor or restricted declarative command system.

Advanced scripting may be introduced through a properly sandboxed execution environment with strict resource limits and no unauthorized filesystem or network access.

Support reusable and shareable automation blueprints.

---

## E17. Megastructure and Infrastructure Construction

Expand long-term construction to support:

- Orbital shipyards.
- Rotating space habitats.
- Research stations.
- Asteroid mining facilities.
- Large solar power arrays.
- Interplanetary refueling networks.
- Communication relay networks.
- Planetary transportation infrastructure.
- Scientifically speculative space elevators.
- Other large-scale fictional megastructures.

Introduce:

- Construction phases.
- Material requirements.
- Power requirements.
- Maintenance.
- Manufacturing.
- Crew requirements.
- Operational costs.
- Infrastructure dependencies.

Clearly label speculative technologies.

---

## E18. Universe Passport and Personal Exploration History

Create a persistent personal exploration profile.

Track:

- Celestial bodies visited.
- Planets landed on.
- Distance travelled.
- Star systems explored.
- Missions completed.
- Scientific observations.
- Spacecraft constructed.
- Infrastructure established.
- Photographs captured.
- Exploration milestones.

Develop a visual universe passport and interactive exploration history.

Avoid presenting achievements as meaningful scientific discoveries unless the activity actually supports such a claim.

---

## E19. Expedition Recording and Replay

Develop a replay system that records important simulation events.

Record:

- Simulation timestamps.
- Spacecraft positions.
- Velocity.
- Orientation.
- Manoeuvres.
- Mission events.
- Selected telemetry.
- Camera bookmarks.

Allow players to:

- Replay expeditions.
- Inspect historical spacecraft states.
- Change viewing angles.
- Create cinematic footage.
- Export appropriate telemetry.
- Compare mission attempts.
- Save highlights.

Use compact event logs and periodic snapshots instead of recording every rendered frame as simulation data.

---

## E20. Shareable Universe Coordinates

Allow users to generate shareable links containing sufficient information to reproduce an exploration view.

Include:

- Celestial body or reference-frame identifier.
- Location.
- Camera orientation.
- Simulation date.
- Relevant view settings.
- Dataset version.

Potential applications:

- Share spectacular planetary views.
- Share eclipse observation positions.
- Share exploration destinations.
- Share historical mission scenarios.
- Share photography locations.

Validate all imported link parameters.

---

## E21. Community Creation Systems

Develop community-focused features in later phases.

Support:

- Spacecraft blueprint sharing.
- Mission creation.
- Custom exploration scenarios.
- Photography galleries.
- Engineering competitions.
- Community challenges.
- Expedition sharing.
- User-generated fictional planetary systems.
- Modding support.
- Community discovery maps.

Introduce content moderation, validation, file restrictions and security controls before enabling unrestricted user-generated content.

---

## E22. Additional Cinematic and Scientific Visual Effects

Expand the existing visual engineering requirements to include:

- Dynamic planetary auroras.
- Planetshine.
- Reflected stellar illumination.
- Multiple stellar light sources.
- Accurate eclipse shadows.
- Volumetric planetary shadows.
- Atmospheric re-entry plasma.
- Thermal radiation visualization.
- Atmospheric heat distortion.
- Dynamic exposure adaptation.
- Gravitational lensing approximations.
- Relativistic visual effects where scientifically appropriate.
- Detailed planetary ring environments.
- Planet-specific atmosphere and lighting.
- Advanced cloud layers.
- Scalable volumetric nebula rendering.
- Filmic tone mapping and colour grading.

Integrate these techniques with the existing PBR materials, displacement mapping, normal mapping, ambient occlusion, roughness mapping, soft shadows, atmospheric scattering, blackbody radiation and other rendering requirements.

### Animation Enhancements

- Cinematic historical mission playback.
- Smooth spacecraft docking sequences.
- Spacewalk animations.
- Animated cockpit instrumentation.
- Mechanical equipment animations.
- Dynamic emergency animations.
- Scientific scanning effects.
- Smooth orbital manoeuvre visualization.
- Interactive constellation and cosmic-scale transitions.

Preserve stable frame times and provide graphics quality fallbacks.

---

## E23. Consolidated Product Experiences

Organize the expanded game into three interconnected experiences.

### INFINITY Explore

Focus:

- Universe exploration.
- Historical missions.
- Astronomical events.
- Photography.
- Discovery.
- Scientific learning.

### INFINITY Engineer

Focus:

- Spacecraft construction.
- Orbital experimentation.
- Science Lab.
- Automation.
- Vehicle testing.
- Infrastructure engineering.

### INFINITY Career

Focus:

- Missions.
- Scientific expeditions.
- Crew management.
- Emergencies.
- Economy.
- Resource management.
- Colonization.
- Narrative mysteries.

These experiences should share the same underlying universe architecture wherever practical.

Avoid creating three disconnected applications.

---

## E24. Feature Prioritization

Integrate the features according to technical dependencies.

### Early Additions

- Planet comparison tools.
- Astronomical event calendar.
- Celestial bookmarks.
- Shareable universe coordinates.
- Historical mission visualization.
- Exploration history.
- Improved scientific information.

### After Astronomical and Physics Foundations

- Advanced mission planner.
- Gravity assists.
- AI Mission Assistant.
- Science Lab.
- Scientific instruments.
- Communication delay simulation.
- Expedition replay.

### After Spacecraft Gameplay

- Dynamic emergencies.
- Equipment maintenance.
- Interactive interiors.
- Life support.
- Crew systems.
- Autonomous rovers.
- Environmental storytelling.

### After Engineering and Career Systems

- Programmable automation.
- Community blueprints.
- Advanced infrastructure.
- Mission creator.
- Community challenges.
- Megastructures.

### Long-Term Expansion

- Advanced astronomical models.
- Interstellar scientific exploration.
- Persistent community discovery systems.
- Multiplayer cooperative construction.
- Modding SDK.

Treat these priorities as initial recommendations. Refine them based on implementation dependencies and actual performance findings.

---

## E25. Documentation Requirements

Update:

- docs/PRD.md
- docs/GAME_DESIGN.md
- docs/ARCHITECTURE.md
- docs/ROADMAP.md
- docs/PROGRESS.md
- docs/DECISIONS.md
- docs/TESTING.md
- docs/DATA_SOURCES.md
- docs/VISUAL_ENGINEERING.md
- docs/ANIMATION_SYSTEM.md
- docs/PERFORMANCE.md

Create additional documents where appropriate:

- docs/FEATURE_BACKLOG.md
- docs/AI_ARCHITECTURE.md
- docs/SCIENCE_LAB.md
- docs/HISTORICAL_MISSIONS.md
- docs/MISSION_PLANNING.md
- docs/COMMUNICATION_SYSTEM.md
- docs/SPACECRAFT_SYSTEMS.md
- docs/AUTOMATION_SYSTEM.md
- docs/NARRATIVE_DESIGN.md
- docs/REPLAY_SYSTEM.md

For every feature, record:

- Requirement ID.
- Purpose.
- User experience.
- Technical implementation.
- Dependencies.
- Priority.
- Target development phase.
- Acceptance criteria.
- Scientific constraints.
- Performance considerations.
- Risks.
- Current status.

---

## E26. Research and Reference Sources

Use appropriate official scientific and technical sources, including:

- NASA Eyes: https://eyes.nasa.gov/
- NASA JPL Horizons: https://ssd.jpl.nasa.gov/horizons/
- NASA Solar System Treks: https://treks.jpl.nasa.gov/
- NASA NAIF SPICE: https://naif.jpl.nasa.gov/
- NASA Planetary Data System: https://pds.nasa.gov/
- NASA Exoplanet Archive: https://exoplanetarchive.ipac.caltech.edu/
- NOAA Space Weather Prediction Center: https://www.swpc.noaa.gov/
- ESA Gaia: https://www.cosmos.esa.int/web/gaia

Study broad gameplay concepts from:

- SpaceEngine.
- Kerbal Space Program.
- Elite Dangerous.
- Outer Wilds.
- Space Engineers.
- Cosmoteer.
- Objects in Space.
- No Man's Sky.
- Universe Sandbox.

Use these references for research and inspiration. Develop original gameplay implementations and original visual identities.

---

## E27. Immediate Execution Instructions

1. Audit the current INFINITY project.
2. Compare these requirements against the existing PRD.
3. Identify overlapping requirements and consolidate them.
4. Integrate all new requirements into the appropriate existing documents.
5. Reorganize the roadmap according to actual implementation dependencies.
6. Create a prioritized feature backlog.
7. Identify architectural changes required to support future expansion.
8. Preserve currently functioning systems.
9. Continue development of the active phase.
10. Implement low-risk additions when their prerequisites are satisfied.
11. Test all changes.
12. Update progress and known limitations.

Do not interrupt working development merely to implement an unrelated advanced feature.

Do not generate non-functional buttons, fake simulations, placeholder dashboards or incomplete systems simply to claim that features have been added.

Do not reduce the overall vision because its implementation is complex. Instead, divide complex systems into independently verifiable development milestones.

Continuously research additional opportunities to improve:

- Scientific realism.
- Gameplay depth.
- Player freedom.
- Immersion.
- Visual quality.
- Animation smoothness.
- Engineering complexity.
- Accessibility.
- Performance.
- Long-term replayability.

The objective is to build INFINITY into a complete, original and differentiated universe simulation experience.

**Update the project specifications and continue development.**
