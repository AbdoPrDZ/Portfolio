# Progress: Pr's Land

Plan: [`../plans/PRS_LAND.md`](../plans/PRS_LAND.md).
Design: [`../blueprints/PRS_LAND.md`](../blueprints/PRS_LAND.md) and the City Book
[`../blueprints/PRS_LAND.city.md`](../blueprints/PRS_LAND.city.md).

Tick a box when the task is done **and** its tests pass. Status per phase:
`not started` · `in progress` · `blocked` · `done`.

**Working mode since 2026-12-22:** the owner said "continue to the end and stop just when really need to stop". So the work
goes from phase to phase without waiting. Real reasons to stop: the choice of a look (phase 18), money, a new dependency,
publishing, or something only the owner knows. What the owner should look at is collected under "Waiting on the user".

**Since 2026-12-23 phases 18 and 19 come before phase 13.** The owner asked for a new look in one finished place first
(blueprint, decisions 30 to 53). No other building is redesigned before they approve it.

**Version 0.1.0** was made on 2026-12-23 at the wish of the owner: readme, changelog, commit and the tag `v0.1.0`. The owner
made the public repository `AbdoPrDZ/Portfolio` on the same day, pushed the version, and put the site online with Docker.

**Next step:** run all browser tests once on the present state, then tick 19.1r and 19.1s. The owner looks at the finished place (phase 19) and approves it or says what to change. After that, the order of
the art guide, part "What comes after". Still open from before: close every other 3D page, then run `npm run measure -- city --only=work` and `--only=way`, and `measure` in b1 to b4, f1 and
f2. With good times, tick "Tests" and "Every phase" in phases 10 to 12. Then phase 13: its drafts and a list of what is missing are in
`.agents/knowledge/private/drafts-phase-13/README.md`.

## Summary

### Stage 1. City, buildings and projects

| # | Phase | Status | Started | Finished |
|---|---|---|---|---|
| 0 | Discovery and knowledge | in progress (waiting on the owner's material) | 2026-12-22 | |
| 1 | Project setup | done | 2026-12-22 | 2026-12-22 |
| 2 | Project records and normal portfolio | done | 2026-12-22 | 2026-12-22 |
| 3 | The city as data | done | 2026-12-22 | 2026-12-22 |
| 4 | Player, camera and physics | done | 2026-12-22 | 2026-12-22 |
| 5 | Building kit | done | 2026-12-22 | 2026-12-22 |
| 6 | Elevators | done | 2026-12-22 | 2026-12-22 |
| 7 | Interaction and exhibits | done | 2026-12-22 | 2026-12-22 |
| 8 | Robot guides | done | 2026-12-22 | 2026-12-22 |
| 9 | First complete building | in progress (built and tested; waiting on the owner's walk, 9.4 and 9.7) | 2026-12-22 | |
| 10 | The city | in progress (built and tested; the times have to be measured again) | 2026-12-22 | |
| 10B | Land, water, sun and sky | in progress (built and tested; times, and the word of the owner) | 2026-12-22 | |
| 10C | Car, inhabitants and realistic objects | in progress (built and tested; times, and the word of the owner) | 2026-12-22 | |
| 11 | District B, Enterprise Systems | in progress (open and tested; lines to be read once, times) | 2026-12-22 | |
| 12 | District F, Robotics & Embedded | in progress (open and tested; times) | 2026-12-22 | |
| 13 | District C, Artificial Intelligence | not started (texts are drafted) | | |
| 14 | District A, Software Engineering | not started | | |
| 15 | District E, Career & Knowledge | not started | | |
| 16 | District D, Infrastructure | not started | | |
| 17 | Finding your way | not started | | |

### Stage 2. Vision and aesthetics

| # | Phase | Status | Started | Finished |
|---|---|---|---|---|
| 18 | Art direction | in progress (guide written; waiting on the word of the owner) | 2026-12-23 | |
| 19 | The reference place | in progress (built and tested; waiting on the word of the owner) | 2026-12-23 | |
| 20 | Architecture and materials | not started | | |
| 21 | Light, sky, day and night | not started | | |
| 22 | Landscape and street life | not started | | |
| 23 | Visitor and robots | not started | | |
| 24 | Interiors and exhibits | not started | | |
| 25 | Sound and voice | not started | | |
| 26 | Opening and hidden discoveries | not started | | |

### Stage 3. Release

| # | Phase | Status | Started | Finished |
|---|---|---|---|---|
| 27 | Phones | not started | | |
| 28 | Performance, accessibility and browsers | not started | | |
| 29 | Release, docs and context | not started | | |

---

# Stage 1. City, buildings and projects

## Phase 0: Discovery and knowledge

- [x] 0.1 Read the CVs and every GitHub repository, and write the knowledge folder: profile, skills, projects, repositories, gaps, private notes.
- [x] 0.2 Agree on the visibility of each project with the owner, and copy limited and learning labels into the project files.
- [ ] 0.3 Go through [`gaps.md`](../knowledge/gaps.md) with the owner: years of experience, result figures, face-recognition authorship.
- [ ] 0.4 Write a case study for each lead project shown in full (J-ERP, OTACenter, LocalMind, Autonomous car): problem, decisions, challenges, lessons, each with a source.
- [ ] 0.5 Complete the facts for smaller projects that have a room: Stock Management System, USSDCommand, Real-time Chat App, Client Debt Limit, E-commerce Bridge, early apps.
- [x] 0.6 Prepare the place for project pictures and recordings: the list in [`media/README.md`](../../media/README.md) and a git-ignored inbox.
- [x] 0.7 Settle the robotics and object-detection material with the owner, and add what exists.
- [ ] 0.8 Record a real LocalMind run for the request-walk exhibit, with nothing private in it.
- [x] 0.9 Find free sources for 3D objects, download them into `assets/download/`, check them, and write the [Asset Guide](../blueprints/PRS_LAND.assets.md).
- [ ] Tests: every repository of the account is covered by a project file or listed as left out. Read every project file against the City Book: each room with a home project has enough facts for its exhibit and its robot lines, or an entry in `gaps.md`.
- [ ] Done when: every room in the City Book is either covered or listed in `gaps.md` with a fallback. Missing media does not block the next phases.

### Phase 0 notes

- 2026-12-22: 0.1 done from four CVs and the GitHub account. 126 of 126 repositories covered (86 public, 40 private),
  grouped into 61 projects. The shared repository list holds only the approved projects; the complete one is private.
- 2026-12-22: 0.2 done. The owner answered "ok" to the proposed list without changes, which was taken as acceptance:
  39 projects are shown, 14 of them as limited. The owner confirms the list again before the first public release (29.1).
- 2026-12-22: 0.6 done. No pictures or recordings exist for the lead projects, so the city is built with prepared places.
  The list has a place for each *Screen* in the City Book. Pictures of Islamic-Chat, Digital-Clock and Beda3a already exist.
- 2026-12-22: 0.7 done. The owner has no other Arduino material, and object detection is left out for now.
- 2026-12-22: 0.9 done. 74 of 74 packs downloaded, 663 MB, all CC0. The structure and file links of 1,358 GLTF and GLB files
  were checked; none has been drawn on screen yet. Only the sci-fi
  interiors pack has broken links: its textures are in another folder, and one decal file is missing. No free model with a
  clear licence was found for the Arduino parts.

## Phase 1: Project setup

- [x] 1.1 Write `.gitignore` before anything else, covering `.agents/knowledge/private/`, `.agents/pre-bueprints/`, `media/inbox/`, `assets/download/`, environment files, builds and test output. Then run `git init`.
- [x] 1.2 Create the Next.js app in a temporary folder and copy it in, so `AGENTS.md`, `.gitignore` and `.agents/` are not overwritten. Pin the versions above exactly.
- [x] 1.3 Turn on strict TypeScript, linting and formatting. Add a lint rule that stops `src/sim/` from importing React, React Three Fiber or Three.js.
- [x] 1.4 Set up unit tests, browser tests and their commands. Each other command in the naming table comes with the phase that needs it.
- [x] 1.5 Show a test scene on `/city`: a lit floor and a box dropped by Rapier, with visual effects switched on once to prove that the versions work together.
- [x] 1.6 Check that `/` and `/portfolio` do not download any 3D code.
- [x] Tests (`npm run lint && npm run typecheck && npm test && npm run build && npm run test:e2e`): clean install works; `/city` draws a frame without console errors; the forbidden import fails the linter; `git status` shows no private file.
- [x] Done when: a clean copy (a clone, once the owner has allowed the first commit) installs, builds and shows the falling box, and the version table is confirmed or corrected.
- [x] The plan's "Every phase" checks

### Phase 1 notes

- 2026-12-22: 1.1 done. `.gitignore` was written with the downloads. The repository was created outside this work, has no
  commits, and `git status` lists nothing from the private folder, the draft, the inbox or the downloads.
- 2026-12-22: only version compatibility was tested, by resolving the packages with npm. `three` 0.188.0 and TypeScript 7
  failed, and the versions in the plan resolved. Nothing has been built yet.
- 2026-12-22: 1.2 done. The packages install without known vulnerabilities. `next dev` was run and left `AGENTS.md`
  unchanged. The icon of the browser tab is drawn for this site.
- 2026-12-22: 1.3 done. The import rule is tested with 11 forbidden and 4 allowed imports. Unused code is reported by
  ESLint, not by TypeScript: Next.js writes type files with unused names, and they broke the build after `next dev`.
- 2026-12-22: 1.4 done. 20 unit tests (about 3 s) and 6 browser tests (13 to 22 s).
- 2026-12-22: 1.5 done. The box falls, rests and can be dropped again, with and without effects. Leaving `/city` and
  coming back works. This was seen in Chromium with 3D drawn on the processor. A real graphics card, other browsers and
  phones were not tested.
- 2026-12-22: 1.6 done. Downloads: `/` 0.22 MB, `/portfolio` 0.21 MB, `/city` 2.15 MB. The first two load no 3D code, even
  when the visitor points at the link to the city.
- 2026-12-22: clean copy done in a temporary folder, from the files Git would take: install, lint, types, format, tests,
  build and browser tests all pass. That list has no file from the private folder, the draft, the inbox or the downloads.
- 2026-12-22: names checked by a script over the same 86 files: no hidden project, contact detail or recorded client name.
  A client whose name is not written in the private folder cannot be found this way. Task 2.7 makes this check permanent.
- Known and harmless today: React Three Fiber prints a "THREE.Clock is deprecated" warning. ESLint 9 is marked as no longer
  supported, but its React rules do not work with 10 yet. A build needs the internet, because it fetches the fonts.

## Phase 2: Project records and normal portfolio

- [x] 2.1 Define the records with `zod`: project, skill, career entry, profile, credit, media slot, asset. A limited project cannot hold a stack, sections, media or links.
- [x] 2.2 Write the records for all 39 approved projects from the knowledge folder.
- [x] 2.3 Write skills, career and profile. Contact details only as approved.
- [x] 2.4 Build `/portfolio`: introduction, projects by field, skills with their evidence, career, contact links.
- [x] 2.5 Build `/portfolio/<project>` for projects shown in full; limited projects appear only as a card.
- [x] 2.6 Add `check:content` to the build: visibility present, limited rules kept, credits present, sources not shipped.
- [x] 2.7 Add `check:names`, a local check that compares the built site with the git-ignored review and fails if a hidden project, client name, email or phone appears.
- [x] 2.8 Enter every media slot from [`media/README.md`](../../media/README.md) with its caption. An empty slot is left out of the normal pages, and `/dev/media` lists which slots are empty.
- [x] 2.9 Add `npm run media`: it takes files from the inbox that were looked at and approved, removes hidden file data, makes web sizes and fills the slots. Pictures first; recordings need a converter, which is agreed with the owner when the first one arrives.
- [x] Tests: schema tests with one valid and one broken record per rule; browser tests for the pages with keyboard only; automatic accessibility check; `npm run check:names` on the build.
- [x] Done when: a recruiter could use `/portfolio` today, and a broken visibility rule stops the build.
- [x] The plan's "Every phase" checks

### Phase 2 notes

- 2026-12-22: 2.1 done. Objects are strict: a limited project with a stack, sections, links or media is an error. Tested with
  one correct record and a broken one per rule.
- 2026-12-22: 2.2 done. 39 records, 25 shown in full and 14 limited. More facts and the authors of three continued packages
  were read from public READMEs and licence files, and written into the knowledge folder first.
- 2026-12-22: 2.3 done. Contact is LinkedIn and GitHub (user decision 18). Skills never name a limited project as evidence.
- 2026-12-22: 2.4 and 2.5 done. The page opens with a skyline: each building is a field, each window a project, and lit
  windows have a page. 25 project pages. The address of a limited project is not found. Seen on a computer and a phone size.
- 2026-12-22: 2.6 done. A limited project was given a stack on purpose: `npm run build` stopped and named it.
- 2026-12-22: 2.7 done. It also reads every file that Git would take, checks each record against the owner's review, and checks
  the links to repositories. A planted private name, client, email, phone and link were all found. It closes the open point
  of phase 1: the company names found so far are in its private list, and none is in a shareable file.
- 2026-12-22: 2.8 done. 28 places: the 24 of the list, and 4 for pictures that already existed. `/dev/media` shows 24 empty.
- 2026-12-22: 2.9 done for pictures. Three Digital-Clock pictures and the Beda3a diagram were looked at and published with it.
  The Islamic-Chat pictures wait: they need cutting first. Recordings wait for the first one.
- 2026-12-22: tests: 74 unit tests, 17 browser tests, and a clean copy from the files Git would take (install, lint, types,
  format, tests, build and browser tests). The accessibility check found a button just under the contrast limit and two
  areas with the same name; both are fixed. It cannot replace a person with a screen reader, which was not tried.
- 2026-12-22: every sentence was compared with the knowledge folder once more. Corrected: the freelance years in the
  introduction, a state for J-ERP that nobody had given, "remote-ready", and the description of Beda3a.
- Two repositories are shown without a link for now. The reason is in the private folder.
- "Done when": the build stops on a broken rule. Whether a recruiter could use the page is the owner's call. The agent looked
  at the pages, and the browser tests find, open and read a project with the keyboard alone and without JavaScript.

## Phase 3: The city as data

- [x] 3.1 Define district, building, floor, room, exhibit, robot and line as schemas.
- [x] 3.2 Enter all 7 districts, 24 buildings and 82 floors from the City Book, with positions, sizes and next buildings.
- [x] 3.3 Place the exhibits: type, basis, record. Every approved project gets exactly one home.
- [x] 3.4 Write the robot lines for the plaza and the ERP & Odoo Tower in full. For the others, enter the greeting now and a placeholder line per floor and room; the real lines come in their district phase.
- [x] 3.5 Extend the build check: reception, robot, stairs and elevator in every building; at least two floors; no unknown record; line lengths; a line for every floor and room. A building with placeholder lines cannot be opened to visitors.
- [x] 3.6 Draw the whole city as a 2D plan on `/dev/map`: districts, buildings, floors and rooms, each clickable to see its content and lines. Developer pages are excluded from production.
- [x] Tests: counts match the City Book (24, 82, 39); a building without a robot or a project with two homes fails; no buildings or streets overlap; `/dev/map` is missing from the production build.
- [x] Done when: the owner can click through the entire city on the map and read what every room will show.
- [x] The plan's "Every phase" checks

### Phase 3 notes

- 2026-12-22: 3.1 done. A floor has no number of its own: its place in the list is its level, so there can be no gap.
  Fields that nothing uses yet are left out, see the log.
- 2026-12-22: 3.2 done. 7 districts, 24 buildings, 82 floors and 89 rooms. The landmark of each district stands at the end of
  its street. The Welcome Pavilion is on the south side of the plaza and looks over it.
- 2026-12-22: 3.3 done. 112 exhibits, 39 projects with one home each. All 28 places for pictures have an exhibit. Limited
  projects show only their approved summary.
- 2026-12-22: 3.4 done. 278 lines, of which 61 are written: all of Pico and Ledger, and the greeting of the other 22. They were
  compared with the knowledge folder. The owner has not read them yet, and nobody has heard them aloud (9.4).
- 2026-12-22: 3.5 done. Broken on purpose, each found with a clear message: a building without a robot (this stopped
  `npm run build`), a project with two homes, a robot that names a technology of a limited project.
- 2026-12-22: 3.6 done. `/dev/map` shows the city, zooms into a district, and cuts a building open. Every place is a link, so
  it works by keyboard, with the back button and as a shared address. A script opened all 195 buildings, floors and rooms in
  Chromium without an error.
- 2026-12-22: tests: 149 unit tests (75 new, about 5 s) and 17 browser tests (about 19 s), lint, types, format and build pass.
  `check:names` finds nothing in 168 files of the site and 220 of the project. `/dev/map` answers "not found" on the built
  site. A clean copy was not made again.
- The City Book was corrected where the data needed more: an exhibit for the security room of J-ERP, a screen for OTAStore, a
  wall for Odoo-Ecom and one for the car guide. "By domain and role" for OTACenter became "by domain", the only part with a
  source.
- The cross-section on the map is only a drawing. Real rooms, with sizes, come from the building kit in phase 5.
- For task 7.4: `basisOf` calls a whole screen "recorded" as soon as one of its places is filled. Two screens show two
  projects each (A2 floor 2, E1 floor 1), so the plate has to be set per place, not per screen.
- For the owner to know, nothing is wrong: the "next building" suggestions form circles (D1 to D4, and C4 with E3), and
  none leads to A1, A5 or district D. Visitors find those by the map and the streets. Phase 11 connects the suggestions and
  can change them.
- "Done when": every room can be opened on the map, with what it shows. Whether it reads well is the owner's call.

## Phase 4: Player, camera and physics

- [x] 4.1 Fixed-step loop with smooth drawing between steps; pause and resume; safe after the browser tab was hidden.
- [x] 4.2 Physics world with named collision groups: ground, wall, stairs, door, visitor, robot, sensor.
- [x] 4.3 Visitor movement: walk, run, jump, slopes, small steps, smooth start and stop.
- [x] 4.4 Follow camera: mouse, distance, collision with walls, indoor and outdoor settings.
- [x] 4.5 Keyboard, mouse and touch input behind one interface, so nothing else knows which is used.
- [x] 4.6 A simple animated visitor from the Asset Guide: idle, walk, run, jump, land, interact.
- [x] 4.7 A playground with ramps, stairs, narrow doors and low ceilings.
- [x] 4.8 The asset record: source, author, licence, date and changes for every model, texture and sound. The build fails for a file without one, and a credits page lists them.
- [x] Tests: simulation tests without a browser for slopes, stairs up and down, jumping under a ceiling, running into corners for one minute without leaving the room; a browser test that walks across the playground.
- [x] Done when: walking feels smooth in the playground and no test finds a way through a wall.
- [x] The plan's "Every phase" checks

### Phase 4 notes

- 2026-12-22: 4.1 to 4.3 done, tested without a browser: slopes, stairs, kerbs, low ceilings, doors of 0.9 m, corners for a
  minute, ten minutes of random keys, the same result at 30 and 120 pictures a second.
- The ready-made character controller of Rapier is not used. On flat ground it dropped the speed to zero now and then, which
  a visitor feels as a stutter. `src/sim/player/walker.ts` moves people with shape casts instead.
- 2026-12-22: 4.4 to 4.7 done. The camera also turns by keyboard (J, L, I, K) and swings behind the visitor, so the keyboard
  alone is enough. Dragging looks around; the mouse is not captured. On a touch screen the left side is a stick.
- 2026-12-22: 4.8 done. `npm run assets` packs a model from `assets/download/`: the visitor went from 6.7 MB to 441 KB. The
  credits are on `/credits`, linked from the portfolio.
- `/city` shows the playground until the plaza stands (phase 9). The falling box and its effects are gone.
- 2026-12-22: tests: 173 unit tests (about 2 s) and 23 browser tests (14 s) pass, with lint, types, format and build.
  `check:names` finds nothing in 173 files of the site and 245 of the project. The browser tests now draw on the graphics
  card where there is one; `SOFTWARE=1` draws on the processor. On this computer: 60 pictures a second, 10 draw calls.
- "Walking feels smooth" is measured (steady 60 pictures a second, no lost speed), not yet felt by the owner. It is on the
  waiting list.

## Phase 5: Building kit

- [x] 5.1 Turn building data into a layout: outer walls, core with stairs and elevator shaft, corridor, rooms, doors, windows. Several plan shapes, so buildings differ.
- [x] 5.2 From the same layout, make the visible model, the collision shapes, the path network and the 2D floor plan.
- [x] 5.3 Stairs from the ground to the top floor, with landings, rails and ramp collision.
- [x] 5.4 Reception kit: desk, robot place, floor directory, seating, space for the centrepiece.
- [x] 5.5 Doors: automatic entrance, room doors that open for visitor and robot, never closing on anyone.
- [x] 5.6 Base skin: material and object roles with the palette, readable signs, soft daylight inside. Layouts name roles, never materials.
- [x] 5.7 A page that opens any building by its code.
- [x] 5.8 Take the Stage 1 furniture from `assets/download/`, compress it into `public/assets/`, and connect it to the object roles.
- [x] Tests: every one of the 24 buildings generates; every room can be reached from the entrance through the path network; no doorway is blocked; stairs climbed from bottom to top and back in simulation; layouts do not change when the skin changes.
- [x] Done when: all 24 buildings can be entered on the developer page and walked by stairs from reception to top floor.
- [x] The plan's "Every phase" checks

### Phase 5 notes

- 2026-12-22: 5.1 and 5.2 done. `layoutOf` turns a building into one list of boxes, and drawing, collision, paths and the 2D
  plan all come from it. The stairs and elevators form a strip along one wall. A new field, `core`, says where: at the back
  or at one side, left or right. The six buildings of 30 by 30 m have an open hall behind the entrance, up to the roof.
- 2026-12-22: 5.3 and 5.4 done. People walk on a plank and see steps, so stairs feel smooth.
- 2026-12-22: 5.5 done. As soon as a door starts to open it stops nobody, and it is solid again only when closed. So it cannot
  push or catch a person.
- 2026-12-22: 5.6 to 5.8 done. `/dev/building/<code>` opens any building with its floor plan. The furniture is by Kay
  Lousberg (CC0, 68 KB for five models), turned to the blue of the city. Plants are made in code: no pack had one that the
  site can read.
- 2026-12-22: tests: in each of the 24 buildings a simulated visitor walks from the street to every exhibit, up by the stairs
  and down again. All places are reached by stairs and by elevator. In Chromium all 24 can be entered without an error, with
  42 to 50 draw calls and 52,000 to 147,000 triangles. 354 unit tests (10 s) and 23 browser tests (14 s) pass, with lint,
  types, format, build and `check:names`.
- The exhibits are empty stages until phase 7, and the elevator doors stay open holes in the drawing until phase 6.
- The owner tried the playground and found walking slow. It went from 3.2 to 6.2 m/s; running is 8.6 m/s, which is good.

## Phase 6: Elevators

- [x] 6.1 The state machine from the blueprint, with calls from any floor and a queue.
- [x] 6.2 A moving cabin that carries visitor and robot without shaking or slipping.
- [x] 6.3 Doors that reopen for anyone in the way; no movement unless they are fully closed.
- [x] 6.4 Call buttons, a cabin panel with only real floors and their names, a floor display.
- [x] 6.5 More than one elevator in a building, for landmarks.
- [x] 6.6 Recovery: a stuck elevator opens at the nearest floor, and nobody can end up inside a wall.
- [x] Tests: simulation tests for every state change; doors never open while moving; two calls at once; the visitor leaves while the doors close; a thousand random rides without a stuck visitor, in under a minute.
- [x] Done when: every floor of all 24 buildings can be reached by elevator and by stairs.
- [x] The plan's "Every phase" checks

### Phase 6 notes

- 2026-12-22: all tasks done. The elevator goes at 4.5 m/s and stops for a call that comes in time on its way. Its doors
  open for everybody in the way, and they stop people only when they are fully closed. Somebody who stands inside and does
  nothing gets open doors again within 9 seconds.
- 2026-12-22: in a cabin the camera comes near, and the visitor and the view turn to the door once the ride starts. The floors
  pass behind the glass. The setting "camera turns by itself" switches that off.
- 2026-12-22: tests: every state change, blocked doors, two calls, a call on the way, leaving while closing, a jump during a
  ride, a stuck motor, and a thousand random rides (four parts at the same time, 13 s). In all 24 buildings every elevator
  reaches every floor, and the stairs still do. No visitor ever had to be taken out of a shaft; a test makes sure that this
  rescue works. Two browser tests ride with the keyboard and with the mouse. 395 unit tests and 25 browser tests pass.
- 2026-12-22: one unit test failed once while everything ran at the same time, and its name was not caught. It did not happen again
  in five runs. The likely cause is the limit of 5 seconds for one test on a busy computer. The limit is now 30 seconds.
- The robot's own place in the cabin comes with the robot, in phase 8. Until phase 9 the elevators can be tried only on the
  developer pages, because `/city` still shows the playground.

## Phase 7: Interaction and exhibits

- [x] 7.1 One contract for every interactive object: range, prompt, condition, action. One target at a time.
- [x] 7.2 Project panel: description, stack, decisions, credits, link to the normal page. It pauses movement and is fully usable by keyboard.
- [x] 7.3 The eleven exhibit types from the City Book, each driven by data. A *Screen* with an empty media slot shows its finished fallback panel.
- [x] 7.4 The small plate on every exhibit: real data, recorded, simulation or concept.
- [x] 7.5 A gallery page that shows every type with example data.
- [x] Tests: target choice when objects are close together; every type draws with minimum and maximum content; limited projects show only their general description; text is readable from standing distance; keyboard-only use of the panel.
- [x] Done when: any room in the City Book, apart from the four signature exhibits, can be filled by data alone.
- [x] The plan's "Every phase" checks

### Phase 7 notes

- 2026-12-22: 7.1 done. Everything the visitor can do somewhere is an *offer* with a place, a reach, a label and an action.
  The game chooses one: near, and in front of the visitor rather than behind them.
- 2026-12-22: 7.2 done. The panel is a normal dialog with text and buttons. Tab stays inside, Escape or E closes it, and the
  camera moves in front of the exhibit and aside, so the panel hides nothing. On a phone it is the lower half of the screen.
- 2026-12-22: 7.3 to 7.5 done. An exhibit is one small machine (choose, switch, travel, send), and the panel and the 3D model
  both show its state. Its data is `show` beside the title and the text in `src/content/exhibits/`. Without it, a flow line, a
  checkpoint and a switchboard still move, without a word: that is what limited projects show. `/dev/exhibits` shows every
  type three times: without data, with the least and with the most.
- 2026-12-22: text lengths are limited to what fits in letters of 8 cm, about 14 pixels high from where a visitor stands. A
  browser test opens every type, uses every button and fails when one text does not fit. `check:content` compares the data
  with the type.
- 2026-12-22: 412 unit tests pass, and in the browser the keyboard, the answers of the checkpoint and a small screen are tested.
  Entering the ERP & Odoo Tower costs 86 draw calls and 147,000 triangles. The limit for this stage is 100, so phase 9 has
  to join shapes before robots and the plaza come.
- 2026-12-22: the browser tests found a real defect of the normal portfolio. With fast keys on a slow computer, a jump to a
  part of the page got lost: 25 of 60 tries. The browser drops a smooth scroll that starts during another one. With the
  keyboard the page now jumps at once, and 66 of 66 tries work.
- The data of the 112 exhibits is written with each building, from phase 9 on. The four signature exhibits show their title and
  text until their phase.

## Phase 8: Robot guides

- [x] 8.1 Path finding on the building's network, with smooth walking and steering around the visitor.
- [x] 8.2 The states from the blueprint, from `idle` to `returning`.
- [x] 8.3 **Lead me**: a tour made from the building's data, with stops, pointing, and waiting for the visitor.
- [x] 8.4 **Follow me**: keeps near the visitor and describes each floor and room on entering it.
- [x] 8.5 Changing floors: rides the elevator in its own spot, takes the stairs when the visitor does, and catches up if left behind.
- [x] 8.6 Never in the way: steps aside, can be passed through, stays out of doorways, stairs and elevator doors. Recovers when stuck.
- [x] 8.7 Speech: one interface with the browser voice as the first version, subtitles, skip, repeat, mute, log. Without a voice, subtitles run on reading time.
- [x] 8.8 Dialogue menu: lead, follow, tell me about this place, tell me more, repeat, take me to, stop following, no thanks.
- [x] 8.9 Memory: does not repeat itself, greets a returning visitor briefly, says goodbye and suggests the next building.
- [x] 8.10 A first robot from RobotExpressive: its own idle, walk and wave; turning, pointing and talking made in code by moving its bones; a coloured accent per building.
- [x] 8.11 The automated visitor: enters a building, takes the full tour, visits every floor by elevator and by stairs, and leaves.
- [x] Tests (`npm run test:visits`): the automated visitor in all 24 buildings, leading, following and without the robot, split into parallel parts of about a minute; a visitor who runs away, blocks the robot, turns back or leaves mid-sentence; no line spoken twice unasked; everything usable with sound off.
- [x] Done when: in every building the robot can guide a visitor through all floors and back, and no automated visit gets stuck.
- [x] The plan's "Every phase" checks

### Phase 8 notes

- 2026-12-22: 8.1 done. A robot walks on the same path network that the building kit makes for the drawing and the walls. It
  walks at 6 m/s, hurries at 9.6 m/s, and goes around the visitor where there is room.
- 2026-12-22: 8.2 to 8.5 done. What the robot was asked to do (lead, follow, take me to) and what it does now (the nine
  states) are kept apart. When it leads, it goes into its own corner of the cabin first and holds the doors. When it follows,
  it holds a door for 1.5 seconds at most. Alone it always takes the stairs.
- 2026-12-22: 8.6 done. The robot has no collision shape, so nobody can be blocked by it. It chooses its places outside of
  doorways, stairs and elevator doors. If the visitor keeps standing in its place, it starts to explain after 2 seconds from
  where it can stand. No visit so far needed the last resort, reappearing out of sight. The tests count it and expect 0.
- 2026-12-22: 8.7 to 8.9 done. Subtitles always work; the voice is an extra. Keys: T talks to the robot, N skips, 1 to 9 choose.
  While an exhibit is open, the spoken line is inside its panel. A line is said once, unless the visitor asks.
- 2026-12-22: 8.10 done. RobotExpressive, 213 KB, one drawing for each robot plus its shadow. Pointing, talking and looking at
  the visitor are made in code. `/dev/robots` shows all 24.
- 2026-12-22: 8.11 and the tests done. 191 automated visits pass in about half a minute: all 24 buildings led, followed and without
  the robot, by elevator and by stairs; 60 restless visitors; one that stands in the robot's place; buildings that are placed and
  turned. 518 unit tests and 35 browser tests pass. A further search with 420 restless visitors found nothing.
- 2026-12-22: one browser test failed on the last run. It read the visitor's place before the visitor had arrived. That was a
  mistake in the test, not in the game. Corrected, it passed 30 times in a row.
- The ERP & Odoo Tower with its robot costs up to 89 draw calls. The limit for this stage is 100.
- Not tested: how the voices of real browsers sound, a screen reader, other browsers, real phones.

## Phase 9: First complete building

- [x] 9.1 The plaza outside: paving, trees, benches, signs, and the street to the tower, in the base look.
- [x] 9.2 The ERP & Odoo Tower with all six floors filled as in the City Book.
- [x] 9.3 Signature exhibit: install a J-ERP module and watch its tables, menus and pages appear.
- [ ] 9.4 All of Ledger's lines, read aloud and corrected until they sound natural.
- [x] 9.5 Loading and unloading of floors, with the elevator ride hiding the wait.
- [x] 9.6 `npm run measure`: frame time, draw calls, triangles, memory and downloads on a fixed route.
- [ ] 9.7 The owner plays it and gives feedback. Corrections go into the kit, not only into this building.
- [x] Tests: automated visit from plaza to top floor and back; ten visits in a row without growing memory; `measure` within half of each desktop budget.
- [ ] Done when: the owner has walked the tower with Ledger and approves building the rest this way.
- [x] The plan's "Every phase" checks

### Phase 9 notes

- **9.1** `src/city/data/plaza.ts` holds the rings of the plaza, `src/city/kit/streets.ts` makes the ground from it and from
  the map: the plaza, six streets, six squares, the ring road, the grass with trees, and a hedge as the edge. So most of
  10.1, and parts of 10.3 and 10.5, exist already. The start is on the plaza at (-15, 9).
- **The ground is made of plates of 60 m.** On one box as large as the city the physics lifted the feet by up to 7 cm. A
  test now walks the whole city and allows one millimetre.
- **9.2** All exhibits of the tower have their own texts and data. Facts about Odoo are in `knowledge/subjects.md`, each with
  its source. The building is open. The look of the exhibits from behind is plain until Stage 2.
- **9.3** The order of the installation is the one of the real framework: pages are built first, and then everything else in
  one transaction. A switch breaks one step, and everything goes back. "Uninstall" is not shown, because the notes about
  J-ERP say nothing about it: the visitor starts again with a new database.
- **9.4** Read as text and compared with the notes about the projects. One line was corrected: J-ERP has optional scripts
  for data, so only the files for the tables are gone. **Nobody has read the lines aloud yet**, and how the voices sound is
  still for the owner to judge.
- **9.5** Only the exhibits are loaded and freed (`src/sim/streaming/`): those within 42 m on the same floor, and on a ride
  those of the destination. The walls and the furniture stay. At most one exhibit is made per picture, and it is freed 4 s
  after the visitor left. Phase 10 adds the loading of whole buildings.
- **Drawing.** Colours are in the points of the shapes, so four materials are enough for everything. All that stands
  still on a floor is one shape. Draw calls inside the tower went from 72-110 to 28-70.
- **9.6** `npm run measure` walks the route twice. With the limit of the screen off, the total time divided by the pictures
  is what a picture costs. With the limit on, as for a visitor, it counts the pictures that come late. The first version
  judged single pictures with the limit off and reported 1 to 2 seconds for some: they had only waited for each other.
- **What it led to:** walls and ground no longer shine, near things are drawn before far ones, and the floor of the visitor
  before the other floors. Together that saves little outside, and about a tenth to a fifth of the work on the upper floors.
  All shaders are prepared while loading (`src/scene/Warm.tsx`); before, one was made at the door and took 0.1 s.
- **Tried and taken back:** shadows for every second picture. It saved about 1 ms, but the shadow of a running visitor would
  have jumped 14 cm back and forth.
- **Result of `npm run measure -- b1`** (production build, 1920 x 1080, Intel UHD Graphics 630, 10,084 pictures; nothing else
  ran beside it but the writing of files). All limits are met:

  | What | Value | Limit |
  |---|---|---|
  | Typical time of a picture | 7.8 ms | 8.3 ms |
  | Slow time, 1 in 100 | 16.8 ms, that is the screen itself | 16.7 ms and 0.2 ms for rounding |
  | Pictures that came late | 2 of 10,084 | |
  | Programs that come late | 0 | 0 |
  | Draw calls | 70 | 100 |
  | Triangles | 298,000 | 500,000 |
  | Download before walking | 2.4 MB | 7.5 MB |
  | Download for one floor | 0 MB | 2.5 MB |

  It is close: on a ride a picture needs 10 to 12 ms on this computer. Ten more visits after the first one: 47 shapes and 12
  pictures as before, memory from 18.8 to 19.4 MB. These ten jump from exhibit to exhibit, they do not walk.
- **Open:** 9.4, because nobody has read the lines aloud, and 9.7 with "Done when", because only the owner can decide them.
- **Not tested:** other browsers than Chromium, real phones, a screen reader.

## Phase 10: The city

- [x] 10.1 Streets, sidewalks, crossings, ring road, district squares and parks from data.
- [x] 10.2 The outside of all 24 buildings, with facade variants, entrances, signs, and crowns for the towers.
- [x] 10.3 The unnamed skyline around the city, and a natural edge that stops the visitor.
- [x] 10.4 Loading by district and distance, with simple versions far away.
- [x] 10.5 Repeated objects drawn together: trees, lamps, benches, bins, signs.
- [x] 10.6 Street signs and floor markings that lead to every building.
- [x] 10.7 The Welcome Pavilion, complete, with Pico and the city model. The visitor starts at its door.
- [x] 10.8 Buildings that are not filled yet stay closed to visitors and are opened by their district phase.
- [ ] Tests: an automated walk through all streets, along the ring road and to every door; no gap in the ground; ten laps without growing memory; `measure` on the busiest view.
- [x] Done when: the visitor can walk the whole city without a loading screen, and always finds the way to a building.
- [ ] The plan's "Every phase" checks

### Phase 10 notes

2026-12-23:

- All streets, squares, the ring road and the 24 buildings stand. What a visitor comes near to is loaded one floor for each picture, before
  they arrive. There is no loading screen after the start.
- Tests: a visitor walks from the pavilion through every street and along each line to every door, and once around the ring road; no
  hole in the ground; ten rounds without growing memory.
- **Measured** in 1920 x 1080 on the owner's computer (i7-10700, UHD 630):

| What | Limit | First round | After two repairs | After the light benches |
|---|---|---|---|---|
| Typical picture | 12.5 ms | 13.2 | **13.0** | not certain, see below |
| Busiest place | 16.67 ms | 16.2 | 15.2 | not certain, see below |
| Slow picture on the way, 1 in 100 | 16.87 ms | 16.8 | 16.8 | not certain, see below |
| Programs that come late | 0 | 2 | 0 | 0 |
| Draw calls | 140 | 106 | 109 | 108 |
| Triangles | 700,000 | 726,000 | 733,000 | 616,000 |
| Download before walking | 10 MB | 3.9 | | 3.9 |
| Memory after ten rounds | +10 % | +6.8 % | | +7.5 % |

- All checks pass with this version: 753 unit tests, 200 automated visits, 48 browser tests, both builds, names and content.
- Repairs: the skyline is drawn after the ground that hides it; two programs are prepared while the city loads; benches and bins have
  a light version from 45 m on.
- **Still open: the times.** The last two rounds gave 13.0 and 14.2 ms for a typical picture, 18.8 and 20.3 ms at the busiest place, and
  33.4 ms for the slow pictures. All of them are over their limits. Shortly after, another browser window used about 75 % of the
  graphics chip. That is the likely reason, but nobody looked while the rounds ran. Switched on and off in turn on one page, the light benches need 0.94 to 1.03 of the time without them. Measure again
  with every other 3D page closed.
- The typical picture missed its limit in the quiet round too, by 0.5 ms. A comparison
  of its parts was too noisy to name one cause.

## Phase 10B: Land, water, sun and sky

- [x] 10B.1 The height of the ground at every place, as data and one function: flat plateaus under squares and buildings, sloping streets, hills, small mountains around the city.
- [x] 10B.2 Streets, grass, objects, buildings, visitor and camera all follow that ground.
- [x] 10B.3 The sun: its real position from the visitor's local time, date and rough latitude. At night a moon.
- [x] 10B.4 A realistic sky: scattered light, clouds lit by the sun, stars and moon.
- [x] 10B.5 Light and shadows that follow the sun, for the whole city and not only near the visitor. Street lamps, signs and windows by night, and rooms that are bright at any time.
- [x] 10B.6 A control for the time of day, with a way back to the visitor's own time, remembered in the browser.
- [x] 10B.7 A fountain with moving water in the middle of the plaza.
- [x] 10B.8 A small mountain with a waterfall that falls into a lake, with a path to a place to look at it.
- [ ] Tests: an automated walk over every slope, up to every door and along the lake; the visitor never falls through, hangs in the air or gets stuck in water; the sun against known positions; the time control by keyboard; `measure` at noon, at sunset and at night.
- [ ] Done when: the city is beautiful at noon, at sunset and at night, and its shadows are where the sun says.
- [ ] The plan's "Every phase" checks

### Phase 10B notes

2026-12-23:

- The ground has one height function for feet, wheels, camera and shapes. Streets are never steeper than one in seven.
- The sun stands where it is for the time zone of the visitor. No place is asked for. `N` or the button changes the hour, and leads back
  to the own time; the browser remembers it. By night there is always a full moon.
- Visitors can walk through the fountain and swim in the lake. They get out on every side.
- Tests: `terrain.test.ts`, `sky.test.ts`, the time of day by keyboard in the browser, and `measure` at noon, at sunset and at night.
- Open: the times (see phase 10), and the word of the owner whether it is beautiful at noon, at sunset and at night.

## Phase 10C: Car, inhabitants and realistic objects

- [x] 10C.1 Realistic objects: seating, tables, shelves, plants, benches, lamps and bins from free models, reduced and with their pictures in one atlas.
- [x] 10C.2 Realistic trees and bushes, made from photos of leaves and bark. Far away they are flat pictures.
- [x] 10C.3 Cars at the plaza and in every district. The visitor gets in, drives and gets out, by keyboard, mouse and touch.
- [x] 10C.4 The car drives by itself to a district that the visitor chooses.
- [x] 10C.5 Robots as inhabitants, in the streets: they walk, stop, look around and talk to each other.
- [x] 10C.6 Robots as visitors inside the buildings.
- [x] 10C.7 The car is fun to drive: 80 to 100 km/h, light steering, a boost, drifting, tyre marks and smoke.
- [x] 10C.8 The car becomes a black Challenger, without names and logos.
- [x] 10C.9 Real sounds: the car, water, birds, wind, the night, steps, doors, elevators and people who talk. One key turns them off.
- [x] 10C.10 After one click the mouse turns the view without a button held down, until Escape. Panels that need clicks give the mouse back.
- [ ] Tests: a drive to every district by hand and by itself; the car never enters a building, water or a person; getting out always finds a free place; inhabitants never block a door or the visitor; reduced motion; no sound is loaded or played before the first action, and off means silent; loops have no seam; the engine that is heard turns as fast as the simulated one; `measure` on the busiest street and in the busiest building.
- [ ] Done when: a visitor can drive around the city, meets inhabitants on the way, and finds nothing that looks like a toy.
- [ ] The plan's "Every phase" checks

### Phase 10C notes

2026-12-22, cars (10C.3, 10C.4, 10C.7):

- Seven cars wait: one beside the way to the pavilion, and one in each square. Each is driven by keyboard, mouse or touch, or it
  drives by itself to a district or to the lake. The visitor can take over at any moment and get out anywhere.
- The model was CarConcept by Khronos until 2026-12-23.
- 90 km/h, with Shift 100, with the boost 130. By itself it drives up to 86. The boost lasts 3.2 seconds and fills by itself,
  faster in a drift. Space is the handbrake; with it, or in a fast bend, the car drifts. Tyres leave marks and smoke.
- A car goes through nothing and drives into no deep water and up no steep slope. 23 tests, among them random drivers.
- The picture becomes coarser in two steps when the graphics card is too slow (`KeepSmooth`), and sharp again when it can.

2026-12-22, inhabitants (10C.5, 10C.6):

- Up to 16 robots live in the streets near the visitor, and 2 or 3 on each floor of the building that the visitor is in. They
  walk, stop, look around, look at the visitor, sit on benches and sofas, and talk in pairs. Nine looks.
- They are the figure of the visitor with a visor, ears and lights of our own. No text, no prompt, no names.
- They run out of the way of a car, also at 130 km/h, and make room for one that drives by itself. If the visitor stands in
  the same place, they step aside. With reduced motion nobody walks around.
- Two draw calls for all of them, and two for their shadows. The graphics card moves them from a table of 263 KB.
- Tests: `crowd.test.ts` (11) and `shapes.test.ts` (16). They found two faults: a robot walked through a chair, because its seat
  had no way to it; and a car that drives by itself waited for robots that waited for the car.

2026-12-23, the new car, sounds and mouse (10C.8 to 10C.10):

- The car is a black Challenger (CC BY 4.0, credited), about 56,000 triangles near and 5,400 far. Its windows are dark, so
  nobody sees a driver whose legs do not fit.
- The engine has turns, gears and load (`src/sim/car/engine.ts`). Eight recorded loops of real V8 engines follow it, and the
  whine of the supercharger is made. Measured on a drive of 22 seconds: the loudest parts of the sound lie at the turns of the
  engine. It stands at -24 dB, and pulls at -13 dB.
- 44 recordings, all CC0, are cut and turned into loops without a seam: 445 KB for the car, 1,112 KB for the city. They are
  loaded after the first key or click, and never before.
- Inhabitants who talk are heard, up to four at once. The voices of four men are mixed syllable by syllable, so nobody seems
  to say something. Near a pair, syllables stand 13 dB above the background.
- A foot meets the ground within 4 % of the moment at which its step is heard, in all three gaits (measured in the model).
- `M` turns all sound off and on, `H` is the horn. The browser remembers the choice. A robot that speaks makes the rest quieter.
- `/dev/sound` plays every sound alone, and a whole drive.
- Checked by numbers and pictures of the sound. **Nobody has listened yet.** The real Escape key can only be tried by hand:
  the browser handles it before the page.
- Open: the times (see phase 10), `measure` in the busiest building with this version, and the word of the owner.

## Phase 11: District B, Enterprise Systems

- [x] 11.1 Business Automation Center with Relay: all floors, exhibits and lines.
- [x] 11.2 API & Integrations Building with Link: all floors, exhibits and lines.
- [x] 11.3 Data Management Center with Index: all floors, exhibits and lines.
- [x] 11.4 Open the district and connect the "next building" suggestions.
- [ ] Tests: automated visits of the three buildings; content and name checks; every line read once by a person.
- [x] Done when: the four enterprise buildings are open and a visitor can spend a visit in this district alone.
- [ ] The plan's "Every phase" checks

### Phase 11 notes

2026-12-23:

- Relay, Link and Index guide through their buildings. All lines and exhibits are written, and the district is open.
- The automated visits of all 24 buildings pass, b1 to b4 among them. Content and name checks pass.
- Open: one person has to read every line once, and `measure` in b1 to b4 has to run again with this version.

## Phase 12: District F, Robotics & Embedded

- [x] 12.1 The car logic from the 2019 guide, written as a testable simulation: sensor, servo sweep, stop distance, choice of side, reverse.
- [x] 12.2 The outdoor test track: turn the knob, place walls, start, watch.
- [x] 12.3 The car model, built in code from the guide: chassis, Arduino Uno, motor driver, ultrasonic sensor, servo, breadboard, potentiometer, battery and wheels, each a separate named part.
- [x] 12.4 Robotics Workshop with Servo: all floors, the wiring table, the guide pages, the lesson from the wrong comparison.
- [x] 12.5 Electronics Lab with Ohm: all floors, the learning shelf labelled as learning.
- [x] Tests: the car against known situations (open road, wall ahead, corner, dead end) and the stop distance at both ends of the knob; it never leaves the track; automated visits.
- [x] Done when: a visitor can play with the car for minutes, and it behaves as the guide describes.
- [ ] The plan's "Every phase" checks

### Phase 12 notes

2026-12-23:

- **The car** (12.1) follows what the program of 2019 was meant to do: look ahead, compare with the knob (6 to 56 cm), stop, look to
  45 and 135 degrees, turn to the side with more room, or drive back for two seconds. The model is five times as large as the
  real car, so its centimetres are 5 cm wide. It also stops for a visitor.
- **It has no memory**, so in a dead end it tries the same way again and again. That is shown, not repaired: the visitor takes a
  wall away.
- **The track** (12.2): 97 places for walls, five situations, a desk with a knob, a start button and the live distances. A place is chosen by
  looking at it, or on the panel. A wall never appears on the car or on a visitor, and can be jumped over. The car starts by itself
  once, for the first visitor who comes near.
- **The model** (12.3) is built after the pictures on page 9 of the guide, in eight named parts. The same parts float apart in the
  reception.
- **Servo and Ohm** (12.4, 12.5): all lines, all exhibits, both buildings open. The code on the wall was copied by hand from the
  pictures in the guide, and each piece names its page. Servo stays inside and speaks through a loudspeaker at the track.
- **The giant circuit** is a flow line whose stations are parts: charges move on the wire, columns show current and voltage. It is
  as wide as the reception.
- Tests: `autonomous-car.test.ts` (15), `yard.test.ts` (6), `track.spec.ts` in the browser, and the automatic visits of f1 and f2.
- They found: a robot that stood still in the middle of a street, because a tree was in its way; and a start maze that the car could
  not leave after its sensor had moved to its true place.
- Looked at: the floating car in the reception, and the track at noon and at night. Boards and console can be read at night.
- Open: `measure` in f1 and f2 has to run again with this version.

## Phase 13: District C, Artificial Intelligence

- [ ] 13.1 Local AI Laboratory with Token, including the request walk. It uses the recorded run from 0.8, or the documented steps labelled *simulation* until there is one.
- [ ] 13.2 AI Engineering Center with Vector.
- [ ] 13.3 Machine Learning & Vision Lab with Iris: prepared pictures only, and the credit wall.
- [ ] 13.4 Intelligent Agents Center with Prompt.
- [ ] Tests: automated visits; credits shown; Darija-LLM-Lab labelled as research; no request for the camera.
- [ ] Done when: the four AI buildings are open and every unfinished project says so.
- [ ] The plan's "Every phase" checks

### Phase 13 notes

None yet.

## Phase 14: District A, Software Engineering

- [ ] 14.1 Mobile Development Center with Swipe, including the update wall with its rollback.
- [ ] 14.2 Backend Engineering Tower with Route.
- [ ] 14.3 Frontend Development Tower with Pixel, including the room that flips to right-to-left.
- [ ] 14.4 Open Source House with Fork, with credit to the original projects.
- [ ] 14.5 Software Architecture Building with Layer, including the floor about this city.
- [ ] Tests: automated visits of the five buildings; the broken update always rolls back; Arabic text is shaped and ordered correctly.
- [ ] Done when: the five software buildings are open.
- [ ] The plan's "Every phase" checks

### Phase 14 notes

None yet.

## Phase 15: District E, Career & Knowledge

- [ ] 15.1 Professional Journey Center with Atlas: a timeline that rises with the floors, years on the stairs.
- [ ] 15.2 Education Building with Byte: ALX labelled as learning projects on every plate and in every line.
- [ ] 15.3 Technical Library with Page: CodeSecretary, lessons learned, the working clock.
- [ ] 15.4 Personal Profile Headquarters with Echo: the skills map and the approved contact links.
- [ ] Tests: automated visits; dates match `profile.md`; the ALX label is present everywhere ALX appears; no unapproved contact detail.
- [ ] Done when: a visitor can learn who AbdoPrDZ is, how they got here and how to reach them.
- [ ] The plan's "Every phase" checks

### Phase 15 notes

None yet.

## Phase 16: District D, Infrastructure

- [ ] 16.1 Networking & Security Center with Cipher.
- [ ] 16.2 DevOps Tower with Patch.
- [ ] 16.3 Cloud & Containers Center with Crate. Check the start order against the real J-ERP setup.
- [ ] 16.4 Database Center with Query.
- [ ] Tests: automated visits; every technical statement checked against its source.
- [ ] Done when: all 24 buildings are open.
- [ ] The plan's "Every phase" checks

### Phase 16 notes

None yet.

## Phase 17: Finding your way

- [ ] 17.1 City map with districts, buildings, floors, current place and visited places, made from the same data.
- [ ] 17.2 Directory and search for projects, skills and buildings, in the city and on the normal pages.
- [ ] 17.3 Guidance: a line on the ground to any building, and to the right floor inside.
- [ ] 17.4 Optional fast travel to a building's entrance.
- [ ] 17.5 Journal: what was visited, heard and discovered.
- [ ] 17.6 Saving in the browser, with a version number and a reset button.
- [ ] 17.7 Menus: welcome, controls, pause, settings for sound, subtitles, graphics, camera and reduced motion.
- [ ] Tests: every project is found by name, skill and field; guidance reaches every building and floor; an old or damaged save does not break the start; everything works by keyboard.
- [ ] Done when: a visitor can reach any project in under a minute, and Stage 1 is complete and could be published.
- [ ] The plan's "Every phase" checks

### Phase 17 notes

None yet.

---

# Stage 2. Vision and aesthetics

## Phase 18: Art direction

- [x] 18.1 Look at everything that exists, from fixed places and at several hours, and write down what is strong and what is weak.
- [x] 18.2 Take over the direction that the owner gave (decision 31), instead of three looks to choose from.
- [x] 18.3 Show the direction in the running city, in the finished place of phase 19, not as separate pictures.
- [x] 18.4 Write the art guide: shapes, materials, colours, light, signs, district styles, what to avoid.
- [ ] 18.5 Design the robot and the visitor as drawings before any model is made; the owner chooses.
- [ ] 18.6 Set a budget per object, and rules for asset licences and file sizes.
- [ ] Tests: the look runs in the browser within budget, not only as pictures.
- [ ] Done when: the owner has approved the art guide, and it is recorded as a user decision in the blueprint.
- [ ] The plan's "Every phase" checks

### Phase 18 notes

2026-12-23:

- **What was there** (18.1): 23 fixed views at four hours, taken before anything was changed. Strong: light, sky, land, the exhibits. Weak: every
  building was a white box with blue lines, surfaces were flat, rooms were bright and empty, the interface covered the picture.
- **The direction** (18.2) is decision 31: stylized architectural realism. It is written down in the
  [art guide](../blueprints/PRS_LAND.art.md) with materials, light, planting, signs, parts, budgets and a roadmap (18.4).
- 18.3: it is shown in the running city, on the square of Enterprise Systems and in the ERP & Odoo Tower.
- 18.5 went another way: the owner sent pictures, and the bodies were made after them (decisions 37 and 38). It is ticked when the owner
  says that they are what they wanted.
- 18.6: the budgets are in the art guide. The licence rule is as before. It is ticked when the owner approves the guide.

## Phase 19: The reference place

- [ ] 19.1 Bring one place to final quality: the square of Enterprise Systems, and the ERP & Odoo Tower with its form, its entrance and all of its rooms.
- [x] 19.1a A way to every floor and room: a list, lights on the floor, and an elevator that goes there by itself.
- [ ] 19.1b One project exhibition (J-ERP): introduction, stack, architecture, pictures, links to GitHub and a demo.
- [x] 19.1c A small interface that shows only what is needed.
- [x] 19.1d People, seats, car doors, lights and the view through the own eyes, as the owner asked while looking at it.
- [x] 19.1e Drones over the city, and one to fly with goggles and a remote (decision 36): `src/sim/drone/`, `src/scene/drone/`.
- [x] 19.1f A new body for the guides (decision 37): `src/scene/robot/body.ts`.
- [x] 19.1g Two bodies for the visitor and the inhabitants (decision 38): `src/scene/people/person.ts`.
- [x] 19.1h Better movements of the visitor (decision 39): `src/scene/player/manner.ts`, `scripts/lib/stand.ts`.
- [x] 19.1i Sounds of moving robots (decision 40): `src/sound/joints.ts`.
- [x] 19.1j A second speed with light, a slide and a long jump (decisions 41, 42): `src/sim/player/gear.ts`, `src/scene/player/legs.ts`, `trail.ts`,
  `skid.ts`.
- [x] 19.1k Faster cars with a longer boost and streaks of light (decision 43): `src/sim/car/body.ts`, `boost.ts`, `src/scene/car/streaks.ts`.
- [x] 19.1l The sea and the road to it (decision 44): `src/city/kit/coast.ts`, `terrain.ts`, `streets.ts`, `roads.ts`, `src/scene/water/`.
- [x] 19.1m Three speeds and three jumps on foot, with a drift (decision 45): `src/sim/player/gear.ts`, `player.ts`, `src/scene/player/dash.ts`,
  `flip.ts`.
- [x] 19.1n Three speeds for the car without a limit (decision 46): `src/sim/car/body.ts`, `src/ui/hud/CarPanel.tsx`.
- [x] 19.1o Orange light, bursts and waves for the third speed, streaks and turbo for the drones (decisions 47 to 49): `src/scene/sonic.ts`,
  `src/scene/drone/trails.ts`, `src/sim/drone/`, `src/sound/boom.ts`.
- [x] 19.1p Waves that carry, and the sound of the sea (decision 50): `src/city/kit/waves.ts`, `src/scene/water/`, `src/sound/surf.ts`.
- [x] 19.1q The inside of the cars (decision 51): `scripts/lib/car-cabin.ts`, `car-solids.ts`, `src/scene/car/screens.ts`, `seats.ts`.
- [ ] 19.1r A screen with the progress while the city loads (decision 52): `src/store/loading.ts`, `src/ui/loading/`, `src/scene/Prepare.tsx`.
- [ ] 19.1s Settings for graphics, sound and mouse (decision 53): `src/store/settings.ts`, `src/ui/settings/`.
- [ ] 19.2 Asset pipeline: compressed models and textures, several detail levels, a licence record for each file.
- [ ] 19.3 Quality levels that adapt to the computer.
- [x] 19.4 Compare with the approved look, side by side.
- [ ] Tests: `measure` within the full desktop budget; no layout or collision change against phase 9; pictures kept as a reference for later comparison.
- [ ] Done when: the owner says "this is it", and the targets are met with everything switched on.
- [ ] The plan's "Every phase" checks

### Phase 19 notes

2026-12-23. The prototype is built. **It waits for the word of the owner, and no other building is redesigned before that.**

- **Street and square** (19.1): stone slabs with joints, thin lines instead of blue bands, plant beds, tall grass, benches, lamps, soft shade
  under everything.
- **The tower**: its own outline from shelves, blades and framed boxes, a glass hall in the middle, an entrance roof with wood and lamps, a
  roof terrace. No wall, path or floor plan changed.
- **All its floors** have ceilings with light, wood, terrazzo and carpet. The light of each room is worked out from the plan.
- b2, b3 and b4 have only the new materials. Their form is as before.
- **The way to a floor** (19.1a): a list of floors and rooms, lights on the ground, and the elevator goes there by itself.
- **J-ERP** (19.1b): introduction, stack, architecture, pages of the app, what exists today, decisions, and a link to GitHub. Two things are missing
  because nobody has them yet: real pictures (drawings made from the code stand there, and say so) and a live demo.
- **Interface** (19.1c): one row of small buttons, a head line inside buildings, and offers only when there is something to do.
- **Asked for by the owner on the way** (19.1d): larger people, sitting, getting in and out through the car door, two headlights,
  light of the car on the ground, swimming, own eyes with V, a closed car floor.
- **Drones** (19.1e): nine ways over the city, and eight places to start one. The pilot stands with goggles and remote. Walls,
  roofs and trees stop it, and it flies home by itself.
- **Guides** (19.1f): a body made in code after the picture of the owner. The picture itself is not used.
- **Visitor and inhabitants** (19.1g): two bodies made in code after two pictures of the owner. The visitor has the one with the blue eyes,
  the inhabitants have both in nine colourings. The visitor has 21,000 triangles, an inhabitant 4,450 near and 1,060 far away. The mannequin
  of the library is gone, only its skeleton and movements are left.
- **Movements** (19.1h): everybody stood like a fighter. Now they stand at ease, and also sit down from there. The visitor leans into starts and
  turns, needs a moment to stop and to get up after a jump, looks where the camera looks, looks around when nothing happens, and puts
  their feet on slopes. Speeds, jumps and collision are the same. With reduced motion only the clips are shown.
- **Sounds** (19.1i): motors in the joints and a light tap of plates, for steps, sitting, standing up, jumping, landing, reaching and turning.
  Made in code (`src/sound/joints.ts`), so no file and no licence. `/dev/sound` plays each one. Nobody has listened to it yet but the tests:
  the owner has to say whether it sounds right.
- **Second speed** (19.1j): 21 m/s, against 8.6 m/s at a run. Glowing legs, a light on the ground, seven streaks and their reflection
  (one more draw call, only while somebody is that fast), a slide of about 11 m to a stop, and a long jump. Sounds for the soles, the air and
  the jump. On a touch screen there is a button for it. In buildings and elevators nobody gets faster than a run.
- **Faster cars** (19.1k): 122 km/h instead of 90, and 187 instead of 130 with the boost, which lasts 8 seconds instead of 3.2. In a bend the car
  holds better at high speed, and a drift still turns 1.4 times as tight as the wheels alone. A car that drives by itself goes up to 29 m/s. The
  streaks of light (`src/scene/trail.ts`) are the same thing as those of the visitor.
- **The sea** (19.1l): a road of about 260 m with trees and lamps, a last rise, a round place with a waiting car, a promenade of 104 m with eight benches,
  dunes, a beach, a bay between two capes, waves that break, and 20 buoys that swing and shine at night. The ground is now one circle and a strip of
  180 m, for people, cars, drones and inhabitants (`src/city/kit/coast.ts`). The surf is the sound of the lake, louder and in long waves:
  no new file, and nobody has listened to it yet. The model of the city in the pavilion does not show the sea.
- **Third speed, somersault and drift** (19.1m, 2026-12-24): 30 m/s, 108 km/h. A drift is a pose and a sound; the way itself follows the keys as
  before. In buildings and elevators nobody gets faster than a run.
- **The car** (19.1n): 112, 187 and 230 km/h. The store of the boost is gone, and the panel shows the present one of three speeds.
- **Bursts and orange light** (19.1o): one draw call, only while something bursts or is that fast. The city's own fast drones make the blow
  too, quieter with the distance. With reduced motion only the sound is left.
- **The sea** (19.1p): waves of up to 1.15 m on a net that follows the shore, every 7.6 seconds. The surf is calculated: a deep part, a roar and
  a hiss, at three places of the beach, each in step with the waves before it. Measured, but nobody has listened to it yet.
- **The inside of the cars** (19.1q): about 40,000 triangles that are drawn only with the eyes of the driver or through an open door. The roof
  follows the plates of the real one. The two screens cost two draw calls, only in there. The hands of the driver are not shown.
- **Loading screen** (19.1r): nine real parts with weights from measured times, and no time that only passes. The start takes as long as before. The
  city starts without somebody who does not come, after 6 seconds, and the way to the normal portfolio is always open.
- **Settings** (19.1s): each option was measured before it was built. Only sharpness helps much: 12 ms become 8 to 9 at 60%. The shadows of what
  moves cost about 1 ms where many people are, and the streaks and bursts some at the highest speed. Fewer plants, people or a simpler ground
  brought nothing, so there is no option for them. Edge smoothing cannot be changed while the city runs.
- Found on the way: from the mountain in the north somebody very fast could jump over the end of the city. The unseen wall is higher now.
- Found on the way: steps were silent through the own eyes, because a hidden figure did not move. Repaired.
- **Browser tests** run with 4 pages at once instead of 6, and wait longer. Six 3D pages on this graphics chip make the city about four times
  slower, and a test then looked for an open door before the door had its time.
- 19.2 and 19.3 are only begun: compressed pictures, two levels of detail and a licence record exist, and the sharpness adapts to the
  computer. Quality levels can be chosen since 19.1s.
- **Compared** (19.4): the same 23 views before and after. No layout or collision change: the 200 automatic visits pass.
- **Checks with the sea**: all unit tests, 200 automatic visits, 52 browser tests, both builds, types, lint, format and names. One browser test
  looked for an old help text and was corrected.
- Found while measuring: a key press that belongs to no element broke the panel of the clock. Repaired in `TimeOfDay.tsx`.
- **Checks with the third speeds, the waves, the inside of the cars, the loading screen and the settings** (2026-12-24): 888 unit tests, 200
  automatic visits, both builds, types, lint, format, content and names. The 52 browser tests passed before the loading screen and the settings
  came. With them, 56 of 59 passed while another browser used the graphics chip. The other three passed alone, after the limit of 6
  seconds got a real clock. **Open:** one run of all 59 on the last state. The owner asked to stop here and to commit.

**Speed**, on the computer of the owner (Intel UHD 630, 1920 x 1080), with the new bodies, the faster cars and the sea:

| What | City | Tower | Interim limit | Full limit (phase 19) |
|---|---|---|---|---|
| Draw calls, at most | 135 | 174 | 140 | 200 |
| Triangles, at most | 772k | 885k | 700k | 1M |
| Typical picture | 12.2 ms | 17.2 ms | 12.5 ms | |
| Busiest place | 15.2 ms | 21.1 ms | 16.67 ms | 60 pictures a second |
| Programs that come late | 0 | 0 | 0 | 0 |
| Download before walking | 4.8 MB | 4.8 MB | 10 MB | 15 MB |
| Download for floors on the way | 0 | 1.5 MB | 3.5 MB | 5 MB |
| Memory after ten rounds | +7.4 % | +6.5 % | +10 % | |

- **The city keeps all its times. The tower misses them**: its rooms with stone, wood and glass need 17 to 21 ms. Counts, downloads and late
  programs are inside the full budget of this phase. The triangles are over the interim limit.
- With the screen's own rhythm, as for a visitor, 6 of 3,258 pictures came late in the city, and 58 of 3,560 in the tower. An earlier round, while
  another browser was open, gave 15.0 and 20.5 ms, and up to 10 % late pictures.
- The page needs 3.8 to 4.1 seconds until somebody can walk. With the old look it was 2.8 to 3.1, measured in turns.
- Old and new in turns on the same day: hall 19.4 and 22.1 ms, J-ERP room 15.1 and 19.6, door 13.0 and 17.7, walking 13.3 and 15.8, street 14.4
  and 16.4. So the new look costs 2 to 5 ms.
- Tried and not taken: less texture filtering (no difference) and no smooth edges (up to 3 ms, but it looks worse).
- **With 19.1m to 19.1s** (2026-12-24): the last commit and the present state in turns, twice each: 13.2 and 12.8 ms before, 12.8 and 12.6 ms now for a
  typical picture; 15.9 and 16.7 ms before, 17.7 and 15.6 ms now at the busiest place. So the new things cost nothing there, and both miss
  12.5 ms by a little on that night. At most 132 draw calls and 781k triangles, 5.2 MB before walking, no late program, +6.4 % memory.
- A single round before that gave 14.9 and 20.1 ms, and 60 of 3,197 pictures came late on the lap. The owner's browser was in use on
  that night, and the lap was not repeated in turns. **Open:** `measure -- city --only=way` on a free computer.
- Inside a car, and with the extra turbo at night, pictures may need more than 16.7 ms. That was only measured while other programs were busy.
- Two shapes more are in memory after some rounds, and then it stays at 131. They belong to shells of buildings that are built again.
- One shape more is in memory after the second round in the city, and then the number stays the same for nine rounds. It is something that was seen
  later for the first time, not a leak.

## Phase 20: Architecture and materials

- [ ] 20.1 A district style for each of the six districts and the plaza.
- [ ] 20.2 Landmarks with their own silhouette and crown.
- [ ] 20.3 Glass, steel, concrete, stone and wood that look right near and far, and windows that suggest rooms behind them.
- [ ] 20.4 Details that make it believable: frames, joints, edges, roofs, signs, entrances.
- [ ] Tests: automated visits still pass; picture comparison per building; `measure` on the busiest view.
- [ ] Done when: each district is recognizable from one picture without signs.
- [ ] The plan's "Every phase" checks

### Phase 20 notes

None yet.

## Phase 21: Light, sky, day and night

- [ ] 21.1 Sun, sky, clouds and reflections by day; street, window and sign light by night. Phase 10B built the base; here it gets its final quality.
- [ ] 21.2 A smooth change of time, with a choice in the settings and a good default. Built in phase 10B; here it moves into the settings.
- [ ] 21.3 Indoor light for receptions, halls and rooms, without a hard change at the door.
- [ ] 21.4 Careful effects: soft glow, contact shadows, colour grading. All optional.
- [ ] Tests: signs and subtitles readable at all times of day; no flashing; `measure` by day and by night.
- [ ] Done when: the same street is beautiful at noon, at sunset and at night.
- [ ] The plan's "Every phase" checks

### Phase 21 notes

None yet.

## Phase 22: Landscape and street life

- [ ] 22.1 Trees, planting, water, paving and seating with a design for each square and park.
- [ ] 22.2 Movement that brings the city to life: leaves, water, flags, screens, birds.
- [ ] 22.3 Small service robots and quiet vehicles on fixed routes that always give way. Phase 10C built the first inhabitants.
- [ ] 22.4 Viewpoints: places made for looking and taking pictures.
- [ ] Tests: nothing blocks a path or a door; reduced motion switches ambient movement off; `measure` on the plaza.
- [ ] Done when: standing still in the plaza for a minute is pleasant.
- [ ] The plan's "Every phase" checks

### Phase 22 notes

None yet.

## Phase 23: Visitor and robots

- [ ] 23.1 The final visitor character with natural movement and a few choices of appearance.
- [ ] 23.2 The final robot: body, face or light language, 24 accents and accessories.
- [ ] 23.3 Robot expression: looks at the visitor, reacts, gestures that fit each line, waits with character.
- [ ] 23.4 Small moments: a robot straightens a sign, greets the visitor through the glass, enjoys the elevator.
- [ ] Tests: automated visits with the final models; feet do not slide; robots stay within budget.
- [ ] Done when: people who try it talk about the robots.
- [ ] The plan's "Every phase" checks

### Phase 23 notes

None yet.

## Phase 24: Interiors and exhibits

- [ ] 24.1 Receptions: each centrepiece at final quality.
- [ ] 24.2 Floors, ceilings, furniture, plants and light for every type of room, varied by district.
- [ ] 24.3 The eleven exhibit types and four signature exhibits at final quality.
- [ ] 24.4 Stairs and elevators worth taking: views, materials, the years on Atlas's stairs.
- [ ] 24.5 Typography and graphics for walls, plates and screens.
- [ ] Tests: automated visits; text contrast and size; downloads per floor within budget.
- [ ] Done when: every one of the 82 floors has been looked at and approved by a person.
- [ ] The plan's "Every phase" checks

### Phase 24 notes

None yet.

## Phase 25: Sound and voice

- [ ] 25.1 Ambient sound for the city, districts, rooms and elevators, placed in space.
- [ ] 25.2 Footsteps by surface, doors, buttons, exhibits, robot movement.
- [ ] 25.3 Robot voices as decided by the owner. If generated: check the licence, try one robot, then all; each building's audio loads only when needed.
- [ ] 25.4 Quiet music, off by default.
- [ ] 25.5 Separate volume for voice, effects, ambience and music.
- [ ] Tests: nothing plays before the visitor's first action; every line has sound or falls back to subtitles; muted means silent.
- [ ] Done when: closing the eyes in any place still tells you where you are.
- [ ] The plan's "Every phase" checks

### Phase 25 notes

None yet.

## Phase 26: Opening and hidden discoveries

- [ ] 26.1 An opening: the city from above, down to the plaza, Pico waves. It can be skipped, and is short on later visits.
- [ ] 26.2 Transitions between menu, city, panels and normal pages.
- [ ] 26.3 Hidden places and facts from the projects, listed in the journal and never needed.
- [ ] 26.4 A complete play-through with the owner, and a list of everything that is not yet beautiful. Fix it.
- [ ] Tests: the opening hides loading and never blocks; skip works at every moment; reduced motion replaces camera flights.
- [ ] Done when: the owner says it is beautiful.
- [ ] The plan's "Every phase" checks

### Phase 26 notes

None yet.

---

# Stage 3. Release

## Phase 27: Phones

- [ ] 27.1 Phones open the normal portfolio and offer the light city.
- [ ] 27.2 Touch controls: movement, camera, interact, jump, robot dialogue.
- [ ] 27.3 The light city: smaller textures, fewer objects, simpler light, same places and robots.
- [ ] 27.4 Interface for small and tall screens.
- [ ] Tests: on at least one real mid-range Android phone and one iPhone, or their absence is recorded; phone budgets.
- [ ] Done when: a visitor can complete a robot tour on a phone.
- [ ] The plan's "Every phase" checks

### Phase 27 notes

None yet.

## Phase 28: Performance, accessibility and browsers

- [ ] 28.1 Measure all districts on the agreed computers and fix what misses the targets.
- [ ] 28.2 One hour of play without growing memory or a crash; recovery when the browser drops the 3D view.
- [ ] 28.3 Accessibility: keyboard, screen reader on all pages and menus, contrast, subtitles, reduced motion, no flashing.
- [ ] 28.4 Chrome, Edge, Firefox and Safari; a clear message and the normal portfolio when 3D is not available.
- [ ] Tests: full test run on each browser; accessibility check on every page.
- [ ] Done when: every target in the blueprint is met, or the owner has accepted the exception in writing.
- [ ] The plan's "Every phase" checks

### Phase 28 notes

None yet.

## Phase 29: Release, docs and context

- [ ] 29.1 The owner reads all visible text and robot lines, and confirms the visibility review.
- [ ] 29.2 `check:names` on the final build, and a check of the repository history for private files.
- [ ] 29.3 The owner chooses hosting and address. Page titles, preview pictures and search information.
- [ ] 29.4 Readme, asset licences and credits, and a guide for adding a project.
- [ ] 29.5 Update the project context and the knowledge folder to match what was built.
- [ ] 29.6 Publish when the owner says so. Check the public address, and keep the way back to the previous version.
- [ ] 29.7 Fill the media slots with everything the owner has supplied by then, and look once at each slot that is still empty.
- [ ] Tests: the complete test run on the release build; the public site visited once by the automated visitor.
- [ ] Done when: Pr's Land is public and the owner has approved it.
- [ ] The plan's "Every phase" checks

### Phase 29 notes

2026-12-23, first version 0.1.0:

- `README.md`, `CHANGELOG.md` and five pictures exist earlier than planned. For 29.4 the asset licences as a file and the guide for
  adding a project are still missing.
- Before the first commit, the technical details and links of the limited projects went from the shareable files to `private/`.

---

## Decisions and deviations log

| Date | Phase | Change | Reason |
|---|---|---|---|
| 2026-12-22 | all | Order changed: the whole city first, then vision and aesthetics | User decision 7 |
| 2026-12-22 | all | Every building can be explored and has a robot; no exterior-only buildings | User decisions 8 to 10 |
| 2026-12-22 | 1 | `three` 0.187.0 and TypeScript 6.0.3 instead of the newest versions | The effects library and the ESLint tools do not support the newest ones yet |
| 2026-12-22 | 0, 2, 7 | Media slots with a finished fallback, instead of waiting for pictures. New tasks 2.8, 2.9 and 29.7 | User decision 15 |
| 2026-12-22 | 0, 4, 5, 8 | Asset Guide written; new tasks 0.9, 4.8 and 5.8; the first robot is RobotExpressive (CC0) | User decision 14 |
| 2026-12-22 | 0 | All downloads are kept in `assets/download/`, used or not, outside Git. A script can fetch them again | Asked by the owner |
| 2026-12-22 | 12 | The car is built in code; the 12 STL parts are not used | User decision 14; the origin of the parts is not confirmed |
| 2026-12-22 | 13 | Task 13.5, the object-detection floor, removed | User decision 17 |
| 2026-12-22 | 13 | The request walk no longer waits for a recorded run | User decision 15 |
| 2026-12-22 | 1 | Rapier used directly, without `@react-three/rapier` | Physics must run without React, and the wrapper pins an older Rapier |
| 2026-12-22 | 1 | `@tailwindcss/turbopack` instead of `@tailwindcss/postcss` | It is what Next.js 16.5 sets up |
| 2026-12-22 | 1 | Prettier added, `vite` pinned, ESLint kept on 9 | Task 1.3 needs a formatter; Vitest runs on Vite; the React rules do not support ESLint 10 |
| 2026-12-22 | 1 | `cacheComponents` left off | It keeps a page alive after the visitor leaves it, and a hidden 3D view would keep working |
| 2026-12-22 | 1 | Next.js may not write into `AGENTS.md` | That file is written by hand |
| 2026-12-22 | 1 | A small `/portfolio` page exists before phase 2 | Task 1.6 needs a page to check. It shows only profile facts marked for publishing |
| 2026-12-22 | 2 | `axe-core` and `sharp` added as development tools | Approved by the owner. Next.js and its lint rules already installed both |
| 2026-12-22 | 2 | Contact through LinkedIn and GitHub only | User decision 18 |
| 2026-12-22 | 2 | A state (`maturity`) can be missing, and is then not mentioned | Nobody stated it for 17 projects, and it may not be guessed |
| 2026-12-22 | 2 | Scripts are TypeScript run by Node itself, version 22.18 or newer | No extra tool, and the checks use the same schema as the site |
| 2026-12-22 | 2 | Records are grouped in one file per field, not one file per project | Most records are short, and a field can be read at once |
| 2026-12-22 | 2 | Developer pages are named `page.dev.tsx` | A build does not see them, so nothing has to be switched off |
| 2026-12-22 | 3 | The texts of the exhibits are in their own files, `src/content/exhibits/` | City data may hold no project text, and the map must say what every room shows |
| 2026-12-22 | 3 | Two more kinds of robot lines: `again` and `after` | The blueprint asks for a shorter second greeting, and its sample has a line for after the button |
| 2026-12-22 | 3 | A placeholder line is `null`, not a made-up sentence | It cannot be mistaken for a finished line |
| 2026-12-22 | 3 | Reception and showroom are one room; the test track is a room outdoors | Task 5.4 builds the reception as one space; the track takes ground, so it is checked with the buildings |
| 2026-12-22 | 3 | Left out until a phase uses them: facade, sign style, floor layout, room sizes, exhibit configuration, the robot's colour, accessory and voice | Nobody could check them now, and room sizes would be a second layout beside the building kit |
| 2026-12-22 | 3 | A test compares the City Book and the media list with the data | Two descriptions of one city drift apart otherwise |
| 2026-12-22 | 4 | Own walker with shape casts instead of the character controller of Rapier | On flat ground it lost its speed at random, which feels like a stutter |
| 2026-12-22 | 4 | Drag to look around, the mouse is not captured; J, L, I and K turn the view | Nothing to escape from, links stay reachable, and the keyboard alone is enough |
| 2026-12-22 | 4 | Bloom and the other effects are left out until phase 18 | They cost drawing time, and looks are chosen there |
| 2026-12-22 | 4 | Browser tests use the graphics card where there is one | 14 seconds instead of 66. On the processor with SOFTWARE=1 |
| 2026-12-22 | 4 | Walking 6.2 m/s, running 8.6 m/s | The owner found 3.2 and 4.6 slow, and said running is good |
| 2026-12-22 | 5 | New field `core` in the building data: where the stairs and elevators are | It gives four plan shapes, so buildings differ |
| 2026-12-22 | 5 | Large buildings have an open hall up to the roof | A layout change after phase 18 would be paid twice, and a hall gives the landmarks their first impression |
| 2026-12-22 | 5 | Plants made in code; lamps and shelves not used | No pack has plants in a readable format, and nothing needs the others yet |
| 2026-12-22 | 6 | A second build with the developer pages, `npm run build:try` | Elevators and exhibits must be tried in a real browser before the city shows them |
| 2026-12-22 | 6 | In a cabin the camera comes near and turns to the door | Further away it would be outside when the doors close |
| 2026-12-22 | 7 | Exhibit data has short limits, 50 letters for a title and 190 for a text | Longer texts do not fit in letters that can be read from where people stand. The panel has room for more |
| 2026-12-22 | 7 | The words of the interface are in one file, `src/content/words.ts` | The rule says no visitor text inside components, and the help had broken it |
| 2026-12-22 | 8 | Main rule: the robot leaves the floor of the visitor only together with them or to reach them. Exception: it was sent back to its desk. Alone it always takes the stairs | It cannot get lost, and it never takes the elevator away from the visitor |
| 2026-12-22 | 8 | The robot has no collision shape | It can never block or trap anybody |
| 2026-12-22 | 8 | The voice is on from the start and can be turned off beside every line. The choice is kept in the browser of the visitor | A talking robot was asked for. Sound still starts only after the first action of the visitor |
| 2026-12-22 | 8 | Accent and voice of each robot are data of its building | The plan asks for a coloured accent per building; the voice belongs to the same person |
| 2026-12-22 | 8 | Robots do not stop at outdoor exhibits yet. The line `f1.0.track.room` is needed and nobody would say it: phase 12 has to give it a place | They never leave their building, and the track is the only room outdoors |
| 2026-12-22 | 8 | A robot has nine states and, apart from them, one task: lead, follow, take me to, or none | After an elevator ride or a wait it must know what it was doing |
| 2026-12-22 | 9 | Four surfaces for everything, with the colours in the points of the shapes. The palette of the downloaded models is baked in too | Things with the same surface are drawn together: inside the tower draw calls went from 72-110 to 28-70 |
| 2026-12-22 | 9 | Walls and ground do not shine in Stage 1 | It costs half as much, and the look is chosen in phase 18 anyway |
| 2026-12-22 | 9 | What of an exhibit never moves is part of its floor, with an empty board. Only the living part is loaded and freed | From far away nothing is missing, and it costs one draw call per floor |
| 2026-12-22 | 9 | The ground is made of plates of 60 m | On one large box the physics lifted the feet by up to 7 cm |
| 2026-12-22 | 9 | A hedge is the edge of the city, and a tower of turned slabs is the landmark on the plaza | Natural, needs no invisible wall, and no model had to be bought |
| 2026-12-22 | 9 | The physics works only after something moved | With 24 buildings it needs 0.15 ms instead of 2.3 ms for a picture. So the walls of all buildings can stay |
| 2026-12-22 | 9 | `measure` walks twice: without the limit of the screen for the typical time, with it for late pictures | Without the limit single pictures only wait for each other and say nothing |
| 2026-12-22 | 9 | The story of the installation ends with "new database", not with "uninstall" | The notes about J-ERP do not say that it can uninstall |
| 2026-12-22 | 10B, 10C | Two phases are put in before 11: land, water, sun and sky; then car, inhabitants and realistic objects | User decisions 19 to 24, given after seeing the running city |
| 2026-12-22 | 10B | An interim budget between half and all of the performance targets | Features planned for Stage 2 are built in Stage 1. 16.67 ms at the busiest place stays the hard limit |
| 2026-12-22 | 10C | Inhabitants are the figure of the visitor with a visor, ears and lights, not the robot of the buildings | It has walking, sitting and talking movements of people. The robots of the buildings stay special, and nobody takes an inhabitant for a guide |
| 2026-12-22 | 10C | Inhabitants are not solid, and have no text and no prompt | They can never block anybody, and robots speak written lines only |
| 2026-12-22 | 10C | People run out of the way of a car. The car of a driver does not brake for them by itself | The owner wants fast and light driving. Tests drive at them at 130 km/h |
| 2026-12-22 | 10C | The car: 90 km/h, 100 with Shift, 130 with the boost, 86 by itself | The owner asked for 80 or 100 instead of 50, for a boost and for drifting |
| 2026-12-22 | 10C | The picture becomes coarser when the graphics card is too slow, in three levels | The owner felt heavy steering. On a large screen part of it was a slow picture |
| 2026-12-23 | 4, 10C | The mouse is captured after one click, until Escape. This replaces dragging | User decision of 2026-12-23 |
| 2026-12-23 | 10 | What a visitor comes near to is loaded one floor for each picture | A whole building at once stopped the picture |
| 2026-12-23 | 10 | Benches and bins have a light version from 45 m on, in the same shape as the full one | The lap showed 733,000 triangles; now it is 616,000. No draw call more |
| 2026-12-23 | 10 | The skyline is drawn after the ground | It was drawn first, and then hidden |
| 2026-12-23 | 10B | A key for the time of day (`N`), swimming, and a fountain that can be walked through | The owner asked why they cannot get into the water |
| 2026-12-23 | 10B | Always a full moon, and no mirror pictures in the water | Nights stay bright enough to walk, and a mirror costs a second picture of the city |
| 2026-12-23 | 10C | The Challenger is another model than the one the owner pointed at | That one comes from the game CSR Racing 2, and nobody may give it away |
| 2026-12-23 | 10C | The recordings are from FSD50K, CC0 only. Voices are mixed syllable by syllable | Free to use without conditions, and nobody seems to say something that was never said |
| 2026-12-23 | 12 | Servo stays inside and speaks through a loudspeaker at the track | Robots never leave their building, and the track needs a voice |
| 2026-12-23 | 12 | The model car is five times as large as the real one, faster, and starts by itself once | A visitor sees it from their own height, and sees at once what the track is for |
| 2026-12-23 | 12 | The giant circuit is a flow line with parts as its stations | No fifth special exhibit is needed |
| 2026-12-23 | 29 | Version 0.1.0 with readme, changelog and tag, before phase 13 | Asked by the owner. It is a version on this computer, not a publication |
| 2026-12-23 | 29 | Pr's Land is under the GNU GPL, version 3 | The owner added the file `LICENSE` |
| 2026-12-23 | 18, 19 | These phases come before phase 13 | The owner asked for one finished place first (decisions 30 to 33) |
| 2026-12-23 | 18 | The direction comes from the owner. No three looks to choose from | They described it: stylized architectural realism, daylight, little blue and cyan |
| 2026-12-23 | 19 | A building says `finish: "crafted"` and gets new parts of the kit. The others keep their form | One place can be finished without touching 23 others |
| 2026-12-23 | 19 | B2, B3 and B4 have the new materials, but their old form | They stand on the same square. White plastic beside stone would spoil the picture |
| 2026-12-23 | 19 | The light of rooms is worked out from the floor plan when a building is loaded. No new light in the scene, and no screen effects | Every light and every pass over the picture costs time in each picture |
| 2026-12-23 | 19 | Picture places without a picture show a drawing made from the code of the project, and say so | Rule 18: never an invented screenshot |
| 2026-12-23 | 19 | People are 1.18 times as large, instead of smaller furniture | The owner said that people look small. Doors and seats fit them now |
| 2026-12-23 | 19 | V changes between the own eyes and the view from behind, on foot, in the car and with the drone | Asked by the owner |
| 2026-12-23 | 19 | Near things are drawn first, and flat ground reflects only where it can be seen | It saves time on the graphics card without changing the picture |
| 2026-12-23 | 19, 23 | The guides have a new body on the old skeleton, after a picture from the owner | Decision 37. The picture has a watermark and no licence, so it is a model of our own |
| 2026-12-23 | 19 | Drones: nine on fixed ways and eight to fly. They use the paint of the cars | Decision 36. A way that is a function of time costs nothing and can be tested whole |
| 2026-12-23 | 19 | A pilot sees through the drone first, and V shows it from behind. A drone never enters a building | The owner asked for goggles with a camera. Rooms load around a visitor on foot |
| 2026-12-23 | 19, 23 | The owner sent two pictures and wrote "or this", then "use them both". The visitor has the body with the blue eyes, the inhabitants have both | Decision 38. One word in `src/scene/player/figure.ts` changes it |
| 2026-12-23 | 19, 23 | Better movements are added to the clips and change no speed | Speeds were chosen with the owner before, and every automatic visit depends on them |
| 2026-12-23 | 19 | Robot sounds are calculated, not recorded | A motor has to follow the speed of its step, and nothing has to be downloaded |
| 2026-12-23 | 19 | C goes down, not Ctrl | Ctrl with W closes the page in a browser |
| 2026-12-23 | 19 | Shift can still be held for a run. A short press stays, and the second one is the second speed | Decision 41. Who knows other games holds it, and nothing they know breaks |
| 2026-12-23 | 19 | The light of the legs uses the place of the car's tail lights in the shader | Nobody has both at once. A new lamp would make every material be prepared again |
| 2026-12-23 | 19 | The slide and the long jump are poses made in code | The library has a slide on the ground for an action game, and its long jump belongs to another skeleton |
| 2026-12-23 | 19 | The cars got faster again: 122 and 187 km/h, and a boost of 8 seconds | Asked by the owner. Their tests got new limits where the old ones only described the old speed |
| 2026-12-23 | 19, 22 | The sea is in the south, and the city is a circle and a strip | Asked by the owner. In the north is the lake, and in the south the land is lowest and no district is in the way |
| 2026-12-23 | 19 | In the water an unseen wall ends the city, shown by buoys | A hedge cannot stand in the sea, and nobody may swim for minutes to nowhere |
| 2026-12-23 | 19 | The surf uses the sound of the lake | A second recording would only repeat it. Its long waves are made by the volume |
| 2026-12-24 | 19 | Three speeds on foot, for the car and for the drone, all with clicks on Shift | Decisions 45, 46, 49. One rule for everything that moves |
| 2026-12-24 | 19 | The store of the car's boost is removed, not only made larger | The owner wants no limit, and a bar that never changes says nothing |
| 2026-12-24 | 19 | The surf is calculated and no longer the sound of the lake | Decision 50. Only so it can be heard when a wave is seen to break. This replaces the row of 2026-12-23 |
| 2026-12-24 | 19 | O opens the settings; Automatic, High, Medium and Low are words for several settings together | Decision 53. The settings stand at the side, so everybody sees at once what a change does |
| 2026-12-24 | 19 | Number of people, plants and distance cannot be set | Measured: they do not make the picture faster, and hidden people would still stand in the way |
| 2026-12-24 | 19 | The inside of the car is built in code and is part of the car's file | The free model has none. No new asset, no licence, and no sign of a maker |

## Waiting on the user

| What | Unblocks | If it does not come |
|---|---|---|
| Go through `.agents/knowledge/private/github-cleanup.md`, first row first. **Do this now, it does not depend on the project** | Sending visitors to GitHub (29.6) | Repository links are left out |
| Project pictures and recordings, from the list in `media/README.md`, at any time | 29.7 | Each place keeps its finished fallback |
| One free pack without a direct link (Asset Guide, "Downloads by hand") | More street details in phase 22 | The downloaded packs are enough |
| Answers to the conflicts in `gaps.md`: years of experience, result figures | 0.3 | Dates are shown, figures are not |
| The state of 17 projects (list in `gaps.md`): released, in development, research or learning | Their label on the site | No state is mentioned |
| A read through `/portfolio`: is every sentence right? | The first public release | The texts stay as they are, from the knowledge folder |
| Read the lines of Pico and Ledger **aloud** (`src/content/lines/`), or listen to them on a tour: does each one sound natural? | The rest of 9.4 | They stay as they are |
| Names of other clients that must never appear, for `private/check-names.json` | A complete name check | Only the names found in the sources are looked for |
| What to do with the draft in `.agents/pre-bueprints/` | Nothing now | It is git-ignored and stays local |
| Walk, run and jump on `/city`: does it feel right? Speed, camera, height of a jump | Fine-tuning at any time | The values stay as measured |
| Look at the 24 guides on `/dev/robots` with their new body, and listen to one: do they look and sound right? | Changes before every building gets its robot | They stay |
| **Walk from the plaza to the ERP & Odoo Tower on `/city`, and through all its floors with Ledger** (9.7). May the other buildings be built this way? | "Done when" of phase 9; corrections for all buildings at once | The work goes on this way, and corrections come later into the kit |
| Drive the car on `/city` with its three speeds, and look around in it with V: does it feel right? | Fine-tuning at any time | The values stay as they are |
| Look at the visitor and at the inhabitants with their two new bodies: are they what you wanted? Should the visitor have the other one? Enough of them? | Changes in number, looks and movements | They stay as they are |
| **Close other 3D pages before the next `measure`**, or say when the computer is free | The times of phases 10 to 12 | They stay open |
| Listen to the city, the car and the joints of the robots: do the sounds feel real? What is too loud or too quiet? | The rest of 10C.9 | They stay as measured |
| Press Escape once while the mouse turns the view: is the mouse free again? | A check that no test can do | It is taken as working |
| Look at water, light and night on `/city`, and at the new car: is it what you wanted? | "Done when" of phases 10B and 10C | They stay as they are |
| Read the lines of Relay, Link, Index, Servo and Ohm **aloud**, or listen to them on a tour | "Tests" of phase 11 | They stay as they are |
| Play with the car on the test track of the Robotics Workshop: is it fun, and clear without help? | Fine-tuning at any time | It stays as it is |
| The repository is public and pushed, with `.agents/knowledge/` in it (profile, open questions, conflicts between the CVs). Is that what you want? | Nothing now | It stays as it is |
| **Walk from the street to the ERP & Odoo Tower and through all its floors. Is this the look of the whole city?** | "Done when" of phases 18 and 19, and every other building | Nothing else is redesigned |
| Drive to the sea, walk on the beach and swim out in the waves: is it what you wanted? Does the new surf sound right? | Fine-tuning at any time | It stays as it is |
| Fly the drone from the plaza: speed, height, turning. Does it feel right? | Fine-tuning at any time | The values stay as they are |
| Pictures of J-ERP, or a yes to run it on this computer and take them | The picture places of the project exhibition | They show drawings made from its code |
| The address of a live demo, if a project has one | The demo link in its exhibition | No link is shown |

## Notes

- The boxes use the same words as the plan. If a task changes in the plan, change it here and add a log row.
