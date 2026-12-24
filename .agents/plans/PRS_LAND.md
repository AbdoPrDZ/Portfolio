# Plan: Pr's Land

Design: [`../blueprints/PRS_LAND.md`](../blueprints/PRS_LAND.md) and the City Book
[`../blueprints/PRS_LAND.city.md`](../blueprints/PRS_LAND.city.md). 3D objects: the
[Asset Guide](../blueprints/PRS_LAND.assets.md).
Progress: [`../plans.progress/PRS_LAND.progress.md`](../plans.progress/PRS_LAND.progress.md).

## Ground rules

- Follow [`AGENTS.md`](../../AGENTS.md). The rules that matter most here: content only from `.agents/knowledge/`, visibility
  respected everywhere, simulation without React or Three.js, commit only when the owner asks.
- Paths are relative to the repository root. A path named in a phase is new when that phase starts, unless an earlier phase created it.
- Each phase leaves the site working: it builds, tests pass, and nothing half-finished can be reached by a visitor.
- **Stage 1 uses the base look**, except for what user decisions 19 to 24 brought forward. The budget is the interim budget
  in the blueprint. Do not polish other visuals before phase 18.
- Buildings, floors, exhibits and robots are data. If a building needs its own code, the kit is missing something: extend
  the kit.
- A phase may be split into several sessions. The progress file says where to continue.

## Versions

Installed, built and run together in phase 1 on 2026-12-22. Pinned exactly in `package.json`.

| Package | Version | Note |
|---|---|---|
| `next`, `eslint-config-next` | 16.5.3 | |
| `react`, `react-dom` | 19.3.1 | React Three Fiber 9 needs React below 19.4 |
| `three`, `@types/three` | 0.187.0 | **Not 0.188**: `postprocessing` supports only versions below it |
| `@react-three/fiber` / `@react-three/drei` | 9.8.2 / 10.7.9 | |
| `@react-three/postprocessing` / `postprocessing` | 3.2.2 / 6.39.6 | Proven once in phase 1, used from phase 18 |
| `@dimforge/rapier3d-compat` | 0.21.0 | Used directly. `@react-three/rapier` is left out: it ties physics to React and pins an older Rapier |
| `zustand` / `zod` / `motion` | 5.1.1 / 4.6.7 / 15.0.3 | `motion` is the current name of Framer Motion |
| `tailwindcss`, `@tailwindcss/turbopack` | 4.3.5 | The loader that Next.js 16.5 sets up, instead of `@tailwindcss/postcss` |
| `typescript` | 6.0.3 | **Not 7**: the ESLint tools support versions below 6.1 |
| `eslint` / `prettier` | 9.39.5 / 3.10.3 | **Not ESLint 10**: the React rules inside `eslint-config-next` support ESLint 9 at most |
| `vitest` / `vite` / `@playwright/test` | 5.1.2 / 8.4.5 / 1.66.1 | `vite` is what Vitest runs on |
| `axe-core` / `sharp` | 4.14.1 / 0.35.6 | Development only: accessibility check, project pictures. The versions that Next.js and its lint rules already install |
| Node.js | 22.18 or newer | Runs the TypeScript files in `scripts/` without another tool |

## Naming

| Thing | Name |
|---|---|
| Content records | `src/content/`; robot lines in `lines/<code>.ts`, texts of the exhibits in `exhibits/<code>.ts` |
| City data | `src/city/data/`, buildings as `src/city/data/buildings/<code>.ts` (`b1.ts`). Positions in the city: `src/city/plan.ts`. Ids and look-ups: `src/city/places.ts` |
| Building kit (layout, collision and paths from data) | `src/city/kit/` |
| Simulation | `src/sim/` (`player/`, `camera/`, `elevator/`, `doors/`, `interaction/`, `robot/`, `nav/`, `streaming/`) |
| Scene | `src/scene/` (`building/`, `exhibits/`, `robot/`, `player/`, `skins/`) |
| Interface | `src/ui/` (`hud/`, `dialogue/`, `panels/`, `map/`, `menus/`) |
| Shared small state | `src/store/` |
| Normal pages / 3D page / developer pages | `src/app/portfolio/` / `src/app/city/` / `src/app/dev/` |
| Building codes | `p1`, `a1` to `a5`, `b1` to `b4`, `c1` to `c4`, `d1` to `d4`, `e1` to `e4`, `f1`, `f2` |
| Ids of places | `b1`, floor `b1.2`, room `b1.2.install`, exhibit `b1.2.install.module`. The ground floor is 0 |
| Robot line ids | The place and the kind: `b1.greeting`, `b1.again`, `b1.stairs`, `b1.goodbye`, `b1.2.floor`, `b1.2.install.room`, `.more`, `.after` |
| Commands | `npm run dev`, `build`, `lint`, `typecheck`, `test`, `test:visits`, `test:e2e`, `check:content`, `check:names`, `media`, `measure` |
| Automated visitor | `tests/visits/` |
| Project pictures and recordings | List and inbox in `media/`, published files in `public/media/<project>/<slot>` |
| 3D objects, textures, sounds | Downloads in `assets/download/` (`node scripts/fetch-assets.mjs`), used files in `public/assets/`, records in `src/content/assets.ts` |

---

# Stage 1: City, buildings and projects

## Phase 0: Discovery and knowledge

Needs: nothing.

Files: `.agents/knowledge/**`.

- 0.1 Read the CVs and every GitHub repository, and write the knowledge folder: profile, skills, projects, repositories, gaps, private notes.
- 0.2 Agree on the visibility of each project with the owner, and copy limited and learning labels into the project files.
- 0.3 Go through [`gaps.md`](../knowledge/gaps.md) with the owner: years of experience, result figures, face-recognition authorship.
- 0.4 Write a case study for each lead project shown in full (J-ERP, OTACenter, LocalMind, Autonomous car): problem, decisions, challenges, lessons, each with a source.
- 0.5 Complete the facts for smaller projects that have a room: Stock Management System, USSDCommand, Real-time Chat App, Client Debt Limit, E-commerce Bridge, early apps.
- 0.6 Prepare the place for project pictures and recordings: the list in [`media/README.md`](../../media/README.md) and a git-ignored inbox.
- 0.7 Settle the robotics and object-detection material with the owner, and add what exists.
- 0.8 Record a real LocalMind run for the request-walk exhibit, with nothing private in it.
- 0.9 Find free sources for 3D objects, download them into `assets/download/`, check them, and write the [Asset Guide](../blueprints/PRS_LAND.assets.md).

Tests: every repository of the account is covered by a project file or listed as left out. Read every project file against the City Book: each room with a home project has enough facts for its exhibit and its robot lines, or an entry in `gaps.md`.

Done when: every room in the City Book is either covered or listed in `gaps.md` with a fallback. Missing media does not block the next phases.

## Phase 1: Project setup

Needs: nothing (can run beside phase 0).

Files: `package.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`, `playwright.config.ts`, `.gitignore`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/city/page.tsx`.

- 1.1 Write `.gitignore` before anything else, covering `.agents/knowledge/private/`, `.agents/pre-bueprints/`, `media/inbox/`, `assets/download/`, environment files, builds and test output. Then run `git init`.
- 1.2 Create the Next.js app in a temporary folder and copy it in, so `AGENTS.md`, `.gitignore` and `.agents/` are not overwritten. Pin the versions above exactly.
- 1.3 Turn on strict TypeScript, linting and formatting. Add a lint rule that stops `src/sim/` from importing React, React Three Fiber or Three.js.
- 1.4 Set up unit tests, browser tests and their commands. Each other command in the naming table comes with the phase that needs it.
- 1.5 Show a test scene on `/city`: a lit floor and a box dropped by Rapier, with visual effects switched on once to prove that the versions work together.
- 1.6 Check that `/` and `/portfolio` do not download any 3D code.

Tests (`npm run lint && npm run typecheck && npm test && npm run build && npm run test:e2e`): clean install works; `/city` draws a frame without console errors; the forbidden import fails the linter; `git status` shows no private file.

Done when: a clean copy (a clone, once the owner has allowed the first commit) installs, builds and shows the falling box, and the version table is confirmed or corrected.

## Phase 2: Project records and normal portfolio

Needs: 1. Uses what phase 0 has so far.

Files: `src/content/schema.ts`, `src/content/projects/*.ts` (one per field), `src/content/{fields,skills,profile,career,media,assets,pages}.ts`, `src/app/portfolio/**`, `src/app/dev/media/page.dev.tsx`, `scripts/{check-content,check-names,media}.ts`, `scripts/lib/`.

- 2.1 Define the records with `zod`: project, skill, career entry, profile, credit, media slot, asset. A limited project cannot hold a stack, sections, media or links.
- 2.2 Write the records for all 39 approved projects from the knowledge folder.
- 2.3 Write skills, career and profile. Contact details only as approved.
- 2.4 Build `/portfolio`: introduction, projects by field, skills with their evidence, career, contact links.
- 2.5 Build `/portfolio/<project>` for projects shown in full; limited projects appear only as a card.
- 2.6 Add `check:content` to the build: visibility present, limited rules kept, credits present, sources not shipped.
- 2.7 Add `check:names`, a local check that compares the built site with the git-ignored review and fails if a hidden project, client name, email or phone appears.
- 2.8 Enter every media slot from [`media/README.md`](../../media/README.md) with its caption. An empty slot is left out of the normal pages, and `/dev/media` lists which slots are empty.
- 2.9 Add `npm run media`: it takes files from the inbox that were looked at and approved, removes hidden file data, makes web sizes and fills the slots. Pictures first; recordings need a converter, which is agreed with the owner when the first one arrives.

Tests: schema tests with one valid and one broken record per rule; browser tests for the pages with keyboard only; automatic accessibility check; `npm run check:names` on the build.

Done when: a recruiter could use `/portfolio` today, and a broken visibility rule stops the build.

## Phase 3: The city as data

Needs: 2.

Files: `src/city/{schema,plan,places}.ts`, `src/city/data/city.ts`, `src/city/data/districts.ts`, `src/city/data/buildings/*.ts`, `src/content/lines/*.ts`, `src/content/exhibits/*.ts`, `src/app/dev/map/page.dev.tsx`, `scripts/check-content.ts`, `scripts/lib/city-rules.ts`.

- 3.1 Define district, building, floor, room, exhibit, robot and line as schemas.
- 3.2 Enter all 7 districts, 24 buildings and 82 floors from the City Book, with positions, sizes and next buildings.
- 3.3 Place the exhibits: type, basis, record. Every approved project gets exactly one home.
- 3.4 Write the robot lines for the plaza and the ERP & Odoo Tower in full. For the others, enter the greeting now and a placeholder line per floor and room; the real lines come in their district phase.
- 3.5 Extend the build check: reception, robot, stairs and elevator in every building; at least two floors; no unknown record; line lengths; a line for every floor and room. A building with placeholder lines cannot be opened to visitors.
- 3.6 Draw the whole city as a 2D plan on `/dev/map`: districts, buildings, floors and rooms, each clickable to see its content and lines. Developer pages are excluded from production.

Tests: counts match the City Book (24, 82, 39); a building without a robot or a project with two homes fails; no buildings or streets overlap; `/dev/map` is missing from the production build.

Done when: the owner can click through the entire city on the map and read what every room will show.

## Phase 4: Player, camera and physics

Needs: 1.

Files: `src/sim/loop.ts`, `src/sim/world.ts`, `src/sim/player/`, `src/sim/camera/`, `src/scene/CityCanvas.tsx`, `src/scene/player/`, `src/ui/hud/`, `src/app/dev/playground/page.dev.tsx`.

- 4.1 Fixed-step loop with smooth drawing between steps; pause and resume; safe after the browser tab was hidden.
- 4.2 Physics world with named collision groups: ground, wall, stairs, door, visitor, robot, sensor.
- 4.3 Visitor movement: walk, run, jump, slopes, small steps, smooth start and stop.
- 4.4 Follow camera: mouse, distance, collision with walls, indoor and outdoor settings.
- 4.5 Keyboard, mouse and touch input behind one interface, so nothing else knows which is used.
- 4.6 A simple animated visitor from the Asset Guide: idle, walk, run, jump, land, interact.
- 4.7 A playground with ramps, stairs, narrow doors and low ceilings.
- 4.8 The asset record: source, author, licence, date and changes for every model, texture and sound. The build fails for a file without one, and a credits page lists them.

Tests: simulation tests without a browser for slopes, stairs up and down, jumping under a ceiling, running into corners for one minute without leaving the room; a browser test that walks across the playground.

Done when: walking feels smooth in the playground and no test finds a way through a wall.

## Phase 5: Building kit

Needs: 3, 4.

Files: `src/city/kit/{layout,rooms,stairs,reception,collision,paths}.ts`, `src/scene/building/`, `src/scene/skins/base.ts`, `src/sim/doors/`, `src/app/dev/building/[code]/page.dev.tsx`.

- 5.1 Turn building data into a layout: outer walls, core with stairs and elevator shaft, corridor, rooms, doors, windows. Several plan shapes, so buildings differ.
- 5.2 From the same layout, make the visible model, the collision shapes, the path network and the 2D floor plan.
- 5.3 Stairs from the ground to the top floor, with landings, rails and ramp collision.
- 5.4 Reception kit: desk, robot place, floor directory, seating, space for the centrepiece.
- 5.5 Doors: automatic entrance, room doors that open for visitor and robot, never closing on anyone.
- 5.6 Base skin: material and object roles with the palette, readable signs, soft daylight inside. Layouts name roles, never materials.
- 5.7 A page that opens any building by its code.
- 5.8 Take the Stage 1 furniture from `assets/download/`, compress it into `public/assets/`, and connect it to the object roles.

Tests: every one of the 24 buildings generates; every room can be reached from the entrance through the path network; no doorway is blocked; stairs climbed from bottom to top and back in simulation; layouts do not change when the skin changes.

Done when: all 24 buildings can be entered on the developer page and walked by stairs from reception to top floor.

## Phase 6: Elevators

Needs: 5.

Files: `src/sim/elevator/`, `src/scene/building/Elevator.tsx`, `src/ui/hud/ElevatorPanel.tsx`.

- 6.1 The state machine from the blueprint, with calls from any floor and a queue.
- 6.2 A moving cabin that carries visitor and robot without shaking or slipping.
- 6.3 Doors that reopen for anyone in the way; no movement unless they are fully closed.
- 6.4 Call buttons, a cabin panel with only real floors and their names, a floor display.
- 6.5 More than one elevator in a building, for landmarks.
- 6.6 Recovery: a stuck elevator opens at the nearest floor, and nobody can end up inside a wall.

Tests: simulation tests for every state change; doors never open while moving; two calls at once; the visitor leaves while the doors close; a thousand random rides without a stuck visitor, in under a minute.

Done when: every floor of all 24 buildings can be reached by elevator and by stairs.

## Phase 7: Interaction and exhibits

Needs: 2, 5.

Files: `src/sim/interaction/`, `src/scene/exhibits/<type>.tsx`, `src/ui/panels/`, `src/ui/hud/Prompt.tsx`, `src/app/dev/exhibits/page.dev.tsx`.

- 7.1 One contract for every interactive object: range, prompt, condition, action. One target at a time.
- 7.2 Project panel: description, stack, decisions, credits, link to the normal page. It pauses movement and is fully usable by keyboard.
- 7.3 The eleven exhibit types from the City Book, each driven by data. A *Screen* with an empty media slot shows its finished fallback panel.
- 7.4 The small plate on every exhibit: real data, recorded, simulation or concept.
- 7.5 A gallery page that shows every type with example data.

Tests: target choice when objects are close together; every type draws with minimum and maximum content; limited projects show only their general description; text is readable from standing distance; keyboard-only use of the panel.

Done when: any room in the City Book, apart from the four signature exhibits, can be filled by data alone.

## Phase 8: Robot guides

Needs: 6, 7.

Files: `src/sim/robot/`, `src/sim/nav/`, `src/scene/robot/`, `src/ui/dialogue/`, `src/lib/speech/`, `src/content/lines/`.

- 8.1 Path finding on the building's network, with smooth walking and steering around the visitor.
- 8.2 The states from the blueprint, from `idle` to `returning`.
- 8.3 **Lead me**: a tour made from the building's data, with stops, pointing, and waiting for the visitor.
- 8.4 **Follow me**: keeps near the visitor and describes each floor and room on entering it.
- 8.5 Changing floors: rides the elevator in its own spot, takes the stairs when the visitor does, and catches up if left behind.
- 8.6 Never in the way: steps aside, can be passed through, stays out of doorways, stairs and elevator doors. Recovers when stuck.
- 8.7 Speech: one interface with the browser voice as the first version, subtitles, skip, repeat, mute, log. Without a voice, subtitles run on reading time.
- 8.8 Dialogue menu: lead, follow, tell me about this place, tell me more, repeat, take me to, stop following, no thanks.
- 8.9 Memory: does not repeat itself, greets a returning visitor briefly, says goodbye and suggests the next building.
- 8.10 A first robot from RobotExpressive: its own idle, walk and wave; turning, pointing and talking made in code by moving its bones; a coloured accent per building.
- 8.11 The automated visitor: enters a building, takes the full tour, visits every floor by elevator and by stairs, and leaves.

Tests (`npm run test:visits`): the automated visitor in all 24 buildings, leading, following and without the robot, split into parallel parts of about a minute; a visitor who runs away, blocks the robot, turns back or leaves mid-sentence; no line spoken twice unasked; everything usable with sound off.

Done when: in every building the robot can guide a visitor through all floors and back, and no automated visit gets stuck.

## Phase 9: First complete building

Needs: 8.

Files: `src/city/data/buildings/b1.ts`, `src/content/lines/b1.ts`, `src/scene/exhibits/signature/ModuleInstall.tsx`, `src/city/data/plaza.ts`, `scripts/measure.ts`.

- 9.1 The plaza outside: paving, trees, benches, signs, and the street to the tower, in the base look.
- 9.2 The ERP & Odoo Tower with all six floors filled as in the City Book.
- 9.3 Signature exhibit: install a J-ERP module and watch its tables, menus and pages appear.
- 9.4 All of Ledger's lines, read aloud and corrected until they sound natural.
- 9.5 Loading and unloading of floors, with the elevator ride hiding the wait.
- 9.6 `npm run measure`: frame time, draw calls, triangles, memory and downloads on a fixed route.
- 9.7 The owner plays it and gives feedback. Corrections go into the kit, not only into this building.

Tests: automated visit from plaza to top floor and back; ten visits in a row without growing memory; `measure` within half of each desktop budget.

Done when: the owner has walked the tower with Ledger and approves building the rest this way.

## Phase 10: The city

Needs: 9.

Files: `src/city/kit/{streets,parks,facade}.ts`, `src/sim/streaming/`, `src/scene/city/`, `src/city/data/buildings/p1.ts`, `src/content/lines/p1.ts`.

- 10.1 Streets, sidewalks, crossings, ring road, district squares and parks from data.
- 10.2 The outside of all 24 buildings, with facade variants, entrances, signs, and crowns for the towers.
- 10.3 The unnamed skyline around the city, and a natural edge that stops the visitor.
- 10.4 Loading by district and distance, with simple versions far away.
- 10.5 Repeated objects drawn together: trees, lamps, benches, bins, signs.
- 10.6 Street signs and floor markings that lead to every building.
- 10.7 The Welcome Pavilion, complete, with Pico and the city model. The visitor starts at its door.
- 10.8 Buildings that are not filled yet stay closed to visitors and are opened by their district phase.

Tests: an automated walk through all streets, along the ring road and to every door; no gap in the ground; ten laps without growing memory; `measure` on the busiest view.

Done when: the visitor can walk the whole city without a loading screen, and always finds the way to a building.

## Phase 10B: Land, water, sun and sky

Added on 2026-12-22 with user decisions 19 to 21. Needs: 10.

Files: `src/city/kit/terrain.ts`, `src/city/data/land.ts`, `src/sim/sky/`, `src/scene/sky/`, `src/scene/land/`, `src/ui/hud/TimeOfDay.tsx`.

- 10B.1 The height of the ground at every place, as data and one function: flat plateaus under squares and buildings, sloping streets, hills, small mountains around the city.
- 10B.2 Streets, grass, objects, buildings, visitor and camera all follow that ground.
- 10B.3 The sun: its real position from the visitor's local time, date and rough latitude. At night a moon.
- 10B.4 A realistic sky: scattered light, clouds lit by the sun, stars and moon.
- 10B.5 Light and shadows that follow the sun, for the whole city and not only near the visitor. Street lamps, signs and windows by night, and rooms that are bright at any time.
- 10B.6 A control for the time of day, with a way back to the visitor's own time, remembered in the browser.
- 10B.7 A fountain with moving water in the middle of the plaza.
- 10B.8 A small mountain with a waterfall that falls into a lake, with a path to a place to look at it.

Tests: an automated walk over every slope, up to every door and along the lake; the visitor never falls through, hangs in the air or gets stuck in water; the sun against known positions; the time control by keyboard; `measure` at noon, at sunset and at night.

Done when: the city is beautiful at noon, at sunset and at night, and its shadows are where the sun says.

## Phase 10C: Car, inhabitants and realistic objects

Added on 2026-12-22 with user decisions 22 to 24, 10C.7 with decision 26, and 10C.8 to 10C.10 with decisions 27 to 29. Needs: 10B.

Files: `src/sim/car/`, `src/sim/crowd/`, `src/scene/car/`, `src/scene/crowd/`, `src/sound/`, `src/lib/audio/`, `scripts/assets.ts`, `public/assets/`.

- 10C.1 Realistic objects: seating, tables, shelves, plants, benches, lamps and bins from free models, reduced and with their pictures in one atlas.
- 10C.2 Realistic trees and bushes, made from photos of leaves and bark. Far away they are flat pictures.
- 10C.3 Cars at the plaza and in every district. The visitor gets in, drives and gets out, by keyboard, mouse and touch.
- 10C.4 The car drives by itself to a district that the visitor chooses.
- 10C.5 Robots as inhabitants, in the streets: they walk, stop, look around and talk to each other.
- 10C.6 Robots as visitors inside the buildings.
- 10C.7 The car is fun to drive: 80 to 100 km/h, light steering, a boost, drifting, tyre marks and smoke.
- 10C.8 The car becomes a black Challenger, without names and logos.
- 10C.9 Real sounds: the car, water, birds, wind, the night, steps, doors, elevators and people who talk. One key turns them off.
- 10C.10 After one click the mouse turns the view without a button held down, until Escape. Panels that need clicks give the mouse back.

Tests: a drive to every district by hand and by itself; the car never enters a building, water or a person; getting out always finds a free place; inhabitants never block a door or the visitor; reduced motion; no sound is loaded or played before the first action, and off means silent; loops have no seam; the engine that is heard turns as fast as the simulated one; `measure` on the busiest street and in the busiest building.

Done when: a visitor can drive around the city, meets inhabitants on the way, and finds nothing that looks like a toy.

## Phase 11: District B, Enterprise Systems

Needs: 10. Phases 11 to 16 do not depend on each other; this order follows the weight of the content.

Files: `src/city/data/buildings/{b2,b3,b4}.ts`, `src/content/lines/{b2,b3,b4}.ts`.

- 11.1 Business Automation Center with Relay: all floors, exhibits and lines.
- 11.2 API & Integrations Building with Link: all floors, exhibits and lines.
- 11.3 Data Management Center with Index: all floors, exhibits and lines.
- 11.4 Open the district and connect the "next building" suggestions.

Tests: automated visits of the three buildings; content and name checks; every line read once by a person.

Done when: the four enterprise buildings are open and a visitor can spend a visit in this district alone.

## Phase 12: District F, Robotics & Embedded

Needs: 10.

Files: `src/city/data/buildings/{f1,f2}.ts`, `src/content/lines/{f1,f2}.ts`, `src/sim/exhibits/car.ts`, `src/scene/exhibits/signature/AutonomousCar.tsx`, `src/scene/exhibits/car/`.

- 12.1 The car logic from the 2019 guide, written as a testable simulation: sensor, servo sweep, stop distance, choice of side, reverse.
- 12.2 The outdoor test track: turn the knob, place walls, start, watch.
- 12.3 The car model, built in code from the guide: chassis, Arduino Uno, motor driver, ultrasonic sensor, servo, breadboard, potentiometer, battery and wheels, each a separate named part.
- 12.4 Robotics Workshop with Servo: all floors, the wiring table, the guide pages, the lesson from the wrong comparison.
- 12.5 Electronics Lab with Ohm: all floors, the learning shelf labelled as learning.

Tests: the car against known situations (open road, wall ahead, corner, dead end) and the stop distance at both ends of the knob; it never leaves the track; automated visits.

Done when: a visitor can play with the car for minutes, and it behaves as the guide describes.

## Phase 13: District C, Artificial Intelligence

Needs: 10. Uses 0.8 when it exists.

Files: `src/city/data/buildings/{c1,c2,c3,c4}.ts`, `src/content/lines/{c1,c2,c3,c4}.ts`, `src/scene/exhibits/signature/RequestWalk.tsx`.

- 13.1 Local AI Laboratory with Token, including the request walk. It uses the recorded run from 0.8, or the documented steps labelled *simulation* until there is one.
- 13.2 AI Engineering Center with Vector.
- 13.3 Machine Learning & Vision Lab with Iris: prepared pictures only, and the credit wall.
- 13.4 Intelligent Agents Center with Prompt.

Tests: automated visits; credits shown; Darija-LLM-Lab labelled as research; no request for the camera.

Done when: the four AI buildings are open and every unfinished project says so.

## Phase 14: District A, Software Engineering

Needs: 10.

Files: `src/city/data/buildings/{a1,a2,a3,a4,a5}.ts`, `src/content/lines/{a1,a2,a3,a4,a5}.ts`, `src/scene/exhibits/signature/UpdateWall.tsx`.

- 14.1 Mobile Development Center with Swipe, including the update wall with its rollback.
- 14.2 Backend Engineering Tower with Route.
- 14.3 Frontend Development Tower with Pixel, including the room that flips to right-to-left.
- 14.4 Open Source House with Fork, with credit to the original projects.
- 14.5 Software Architecture Building with Layer, including the floor about this city.

Tests: automated visits of the five buildings; the broken update always rolls back; Arabic text is shaped and ordered correctly.

Done when: the five software buildings are open.

## Phase 15: District E, Career & Knowledge

Needs: 10.

Files: `src/city/data/buildings/{e1,e2,e3,e4}.ts`, `src/content/lines/{e1,e2,e3,e4}.ts`.

- 15.1 Professional Journey Center with Atlas: a timeline that rises with the floors, years on the stairs.
- 15.2 Education Building with Byte: ALX labelled as learning projects on every plate and in every line.
- 15.3 Technical Library with Page: CodeSecretary, lessons learned, the working clock.
- 15.4 Personal Profile Headquarters with Echo: the skills map and the approved contact links.

Tests: automated visits; dates match `profile.md`; the ALX label is present everywhere ALX appears; no unapproved contact detail.

Done when: a visitor can learn who AbdoPrDZ is, how they got here and how to reach them.

## Phase 16: District D, Infrastructure

Needs: 10.

Files: `src/city/data/buildings/{d1,d2,d3,d4}.ts`, `src/content/lines/{d1,d2,d3,d4}.ts`.

- 16.1 Networking & Security Center with Cipher.
- 16.2 DevOps Tower with Patch.
- 16.3 Cloud & Containers Center with Crate. Check the start order against the real J-ERP setup.
- 16.4 Database Center with Query.

Tests: automated visits; every technical statement checked against its source.

Done when: all 24 buildings are open.

## Phase 17: Finding your way

Needs: 10; finished after 16.

Files: `src/ui/map/`, `src/ui/menus/`, `src/store/save.ts`, `src/sim/nav/guidance.ts`.

- 17.1 City map with districts, buildings, floors, current place and visited places, made from the same data.
- 17.2 Directory and search for projects, skills and buildings, in the city and on the normal pages.
- 17.3 Guidance: a line on the ground to any building, and to the right floor inside.
- 17.4 Optional fast travel to a building's entrance.
- 17.5 Journal: what was visited, heard and discovered.
- 17.6 Saving in the browser, with a version number and a reset button.
- 17.7 Menus: welcome, controls, pause, settings for sound, subtitles, graphics, camera and reduced motion.

Tests: every project is found by name, skill and field; guidance reaches every building and floor; an old or damaged save does not break the start; everything works by keyboard.

Done when: a visitor can reach any project in under a minute, and Stage 1 is complete and could be published.

---

# Stage 2: Vision and aesthetics

## Phase 18: Art direction

Needs: 9. Comes before 13 since decision 30.

Files: `.agents/blueprints/PRS_LAND.art.md`.

- 18.1 Look at everything that exists, from fixed places and at several hours, and write down what is strong and what is weak.
- 18.2 Take over the direction that the owner gave (decision 31), instead of three looks to choose from.
- 18.3 Show the direction in the running city, in the finished place of phase 19, not as separate pictures.
- 18.4 Write the art guide: shapes, materials, colours, light, signs, district styles, what to avoid.
- 18.5 Design the robot and the visitor as drawings before any model is made; the owner chooses.
- 18.6 Set a budget per object, and rules for asset licences and file sizes.

Tests: the look runs in the browser within budget, not only as pictures.

Done when: the owner has approved the art guide, and it is recorded as a user decision in the blueprint.

## Phase 19: The reference place

Needs: 18.

Files: `src/scene/skins/final.ts`, `src/scene/materials/`, `src/city/kit/` (`modules`, `portal`, `fittings`, `garden`, `walls`),
`src/ui/hud/`, `src/sim/nav/finder.ts`, `public/assets/`.

- 19.1 Bring one place to final quality: the square of Enterprise Systems, and the ERP & Odoo Tower with its form, its entrance
  and all of its rooms.
- 19.1a A way to every floor and room: a list, lights on the floor, and an elevator that goes there by itself.
- 19.1b One project exhibition (J-ERP): introduction, stack, architecture, pictures, links to GitHub and a demo.
- 19.1c A small interface that shows only what is needed.
- 19.1d People, seats, car doors, lights and the view through the own eyes, as the owner asked while looking at it.
- 19.1e Drones over the city, and one to fly with goggles and a remote (decision 36): `src/sim/drone/`, `src/scene/drone/`.
- 19.1f A new body for the guides (decision 37): `src/scene/robot/body.ts`.
- 19.1g Two bodies for the visitor and the inhabitants (decision 38): `src/scene/people/person.ts`.
- 19.1h Better movements of the visitor (decision 39): `src/scene/player/manner.ts`, `scripts/lib/stand.ts`.
- 19.1i Sounds of moving robots (decision 40): `src/sound/joints.ts`.
- 19.1j A second speed with light, a slide and a long jump (decisions 41, 42): `src/sim/player/gear.ts`, `src/scene/player/legs.ts`, `trail.ts`,
  `skid.ts`.
- 19.1k Faster cars with a longer boost and streaks of light (decision 43): `src/sim/car/body.ts`, `boost.ts`, `src/scene/car/streaks.ts`.
- 19.1l The sea and the road to it (decision 44): `src/city/kit/coast.ts`, `terrain.ts`, `streets.ts`, `roads.ts`, `src/scene/water/`.
- 19.1m Three speeds and three jumps on foot, with a drift (decision 45): `src/sim/player/gear.ts`, `player.ts`, `src/scene/player/dash.ts`,
  `flip.ts`.
- 19.1n Three speeds for the car without a limit (decision 46): `src/sim/car/body.ts`, `src/ui/hud/CarPanel.tsx`.
- 19.1o Orange light, bursts and waves for the third speed, streaks and turbo for the drones (decisions 47 to 49): `src/scene/sonic.ts`,
  `src/scene/drone/trails.ts`, `src/sim/drone/`, `src/sound/boom.ts`.
- 19.1p Waves that carry, and the sound of the sea (decision 50): `src/city/kit/waves.ts`, `src/scene/water/`, `src/sound/surf.ts`.
- 19.1q The inside of the cars (decision 51): `scripts/lib/car-cabin.ts`, `car-solids.ts`, `src/scene/car/screens.ts`, `seats.ts`.
- 19.1r A screen with the progress while the city loads (decision 52): `src/store/loading.ts`, `src/ui/loading/`, `src/scene/Prepare.tsx`.
- 19.1s Settings for graphics, sound and mouse (decision 53): `src/store/settings.ts`, `src/ui/settings/`.
- 19.2 Asset pipeline: compressed models and textures, several detail levels, a licence record for each file.
- 19.3 Quality levels that adapt to the computer.
- 19.4 Compare with the approved look, side by side.

Tests: `measure` within the full desktop budget; no layout or collision change against phase 9; pictures kept as a reference for later comparison.

Done when: the owner says "this is it", and the targets are met with everything switched on.

## Phase 20: Architecture and materials

Needs: 19, 16.

Files: `src/scene/skins/districts/`, `src/city/kit/facade.ts`.

- 20.1 A district style for each of the six districts and the plaza.
- 20.2 Landmarks with their own silhouette and crown.
- 20.3 Glass, steel, concrete, stone and wood that look right near and far, and windows that suggest rooms behind them.
- 20.4 Details that make it believable: frames, joints, edges, roofs, signs, entrances.

Tests: automated visits still pass; picture comparison per building; `measure` on the busiest view.

Done when: each district is recognizable from one picture without signs.

## Phase 21: Light, sky, day and night

Needs: 19.

Files: `src/scene/light/`, `src/scene/sky/`, `src/scene/effects/`.

- 21.1 Sun, sky, clouds and reflections by day; street, window and sign light by night. Phase 10B built the base; here it gets its final quality.
- 21.2 A smooth change of time, with a choice in the settings and a good default. Built in phase 10B; here it moves into the settings.
- 21.3 Indoor light for receptions, halls and rooms, without a hard change at the door.
- 21.4 Careful effects: soft glow, contact shadows, colour grading. All optional.

Tests: signs and subtitles readable at all times of day; no flashing; `measure` by day and by night.

Done when: the same street is beautiful at noon, at sunset and at night.

## Phase 22: Landscape and street life

Needs: 20, 21.

Files: `src/scene/city/landscape/`, `src/sim/ambient/`.

- 22.1 Trees, planting, water, paving and seating with a design for each square and park.
- 22.2 Movement that brings the city to life: leaves, water, flags, screens, birds.
- 22.3 Small service robots and quiet vehicles on fixed routes that always give way. Phase 10C built the first inhabitants.
- 22.4 Viewpoints: places made for looking and taking pictures.

Tests: nothing blocks a path or a door; reduced motion switches ambient movement off; `measure` on the plaza.

Done when: standing still in the plaza for a minute is pleasant.

## Phase 23: Visitor and robots

Needs: 18, 19.

Files: `public/assets/models/{visitor,robot}/`, `src/scene/{player,robot}/`.

- 23.1 The final visitor character with natural movement and a few choices of appearance.
- 23.2 The final robot: body, face or light language, 24 accents and accessories.
- 23.3 Robot expression: looks at the visitor, reacts, gestures that fit each line, waits with character.
- 23.4 Small moments: a robot straightens a sign, greets the visitor through the glass, enjoys the elevator.

Tests: automated visits with the final models; feet do not slide; robots stay within budget.

Done when: people who try it talk about the robots.

## Phase 24: Interiors and exhibits

Needs: 20, 21.

Files: `src/scene/skins/interiors/`, `src/scene/exhibits/`.

- 24.1 Receptions: each centrepiece at final quality.
- 24.2 Floors, ceilings, furniture, plants and light for every type of room, varied by district.
- 24.3 The eleven exhibit types and four signature exhibits at final quality.
- 24.4 Stairs and elevators worth taking: views, materials, the years on Atlas's stairs.
- 24.5 Typography and graphics for walls, plates and screens.

Tests: automated visits; text contrast and size; downloads per floor within budget.

Done when: every one of the 82 floors has been looked at and approved by a person.

## Phase 25: Sound and voice

Needs: 23, and the owner's answers to open questions 1 and 2.

Files: `src/sound/`, `src/lib/audio/`, `src/lib/speech/`, `scripts/voices.ts`, `public/assets/sounds/`.

Phase 10C.9 already built most of 25.1 and 25.2.

- 25.1 Ambient sound for the city, districts, rooms and elevators, placed in space.
- 25.2 Footsteps by surface, doors, buttons, exhibits, robot movement.
- 25.3 Robot voices as decided by the owner. If generated: check the licence, try one robot, then all; each building's audio loads only when needed.
- 25.4 Quiet music, off by default.
- 25.5 Separate volume for voice, effects, ambience and music.

Tests: nothing plays before the visitor's first action; every line has sound or falls back to subtitles; muted means silent.

Done when: closing the eyes in any place still tells you where you are.

## Phase 26: Opening and hidden discoveries

Needs: 22, 23, 24, 25.

Files: `src/scene/opening/`, `src/content/secrets.ts`.

- 26.1 An opening: the city from above, down to the plaza, Pico waves. It can be skipped, and is short on later visits.
- 26.2 Transitions between menu, city, panels and normal pages.
- 26.3 Hidden places and facts from the projects, listed in the journal and never needed.
- 26.4 A complete play-through with the owner, and a list of everything that is not yet beautiful. Fix it.

Tests: the opening hides loading and never blocks; skip works at every moment; reduced motion replaces camera flights.

Done when: the owner says it is beautiful.

---

# Stage 3: Release

## Phase 27: Phones

Needs: 17, 24.

Files: `src/ui/touch/`, `src/scene/skins/light.ts`.

- 27.1 Phones open the normal portfolio and offer the light city.
- 27.2 Touch controls: movement, camera, interact, jump, robot dialogue.
- 27.3 The light city: smaller textures, fewer objects, simpler light, same places and robots.
- 27.4 Interface for small and tall screens.

Tests: on at least one real mid-range Android phone and one iPhone, or their absence is recorded; phone budgets.

Done when: a visitor can complete a robot tour on a phone.

## Phase 28: Performance, accessibility and browsers

Needs: 26, 27.

Files: `scripts/measure.ts`, `tests/e2e/`.

- 28.1 Measure all districts on the agreed computers and fix what misses the targets.
- 28.2 One hour of play without growing memory or a crash; recovery when the browser drops the 3D view.
- 28.3 Accessibility: keyboard, screen reader on all pages and menus, contrast, subtitles, reduced motion, no flashing.
- 28.4 Chrome, Edge, Firefox and Safari; a clear message and the normal portfolio when 3D is not available.

Tests: full test run on each browser; accessibility check on every page.

Done when: every target in the blueprint is met, or the owner has accepted the exception in writing.

## Phase 29: Release, docs and context

Needs: 28.

Files: `README.md`, `CHANGELOG.md`, `LICENSES.md`, `.agents/context/**`, `.agents/knowledge/**`.

- 29.1 The owner reads all visible text and robot lines, and confirms the visibility review.
- 29.2 `check:names` on the final build, and a check of the repository history for private files.
- 29.3 The owner chooses hosting and address. Page titles, preview pictures and search information.
- 29.4 Readme, asset licences and credits, and a guide for adding a project.
- 29.5 Update the project context and the knowledge folder to match what was built.
- 29.6 Publish when the owner says so. Check the public address, and keep the way back to the previous version.
- 29.7 Fill the media slots with everything the owner has supplied by then, and look once at each slot that is still empty.

Tests: the complete test run on the release build; the public site visited once by the automated visitor.

Done when: Pr's Land is public and the owner has approved it.

---

## Every phase

- `npm run lint`, `typecheck`, `test` and `build` pass, and `check:content` from phase 2. From phase 8, `test:visits` passes for the buildings touched; long suites run in parallel parts.
- From phase 2, `check:names` finds nothing in the built site.
- No secret, contact detail, client name or hidden project in code, tests, logs or pictures.
- New assets have a recorded licence. New facts have a source in the knowledge folder.
- Stage 1: `measure` within half of the desktop budget, from phase 9. Stages 2 and 3: within the full budget.
- The progress file is updated as each task is finished, and the project context when architecture or rules changed.

## Out of scope

- Everything listed under "Out of scope" in the blueprint.
- Choosing a look before phase 18.
- Buying assets or services without the owner's approval.
