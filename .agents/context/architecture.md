# Architecture

Status: partly built. The stack, the routes, the content layer, the city data, the building kit, the city with its streets and outsides, the
simulation and the scene exist; the other buildings, the menus and saved progress are planned. Reasons and alternatives: [blueprint, "Architecture"](../blueprints/PRS_LAND.md#architecture).

## Stack

Next.js App Router, TypeScript, React Three Fiber, Three.js, Drei, Rapier, Zustand, Tailwind CSS, Motion, Zod. Tests with
Vitest and Playwright. npm is the package manager. Exact versions: [plan, "Versions"](../plans/PRS_LAND.md#versions).

Unusual choices to keep until their reason is gone:

- `three` stays below 0.188, because the effects library does not support it yet.
- TypeScript stays on 6.0, because the ESLint tools do not support 7 yet.
- Rapier is used directly, not through `@react-three/rapier`, so physics can run without React.
- ESLint stays on 9, because the React rules inside `eslint-config-next` do not support 10 yet.
- `cacheComponents` stays off in `next.config.ts`: it keeps pages alive after the visitor leaves them, and a hidden 3D view
  would keep using the graphics card.
- `agentRules` and `agentUpgrade` stay off in `next.config.ts`: otherwise `next dev` writes its own text into `AGENTS.md`.

## Layers

```text
content records -> city data -> building kit -> simulation -> scene
                \                                         \-> interface
                 \-> normal pages (/portfolio)
```

| Layer | Folder | Rule |
|---|---|---|
| Content | `src/content/` | Knows nothing about 3D |
| City data | `src/city/data/` | Places only; refers to content by id and holds no project text |
| Positions | `src/city/plan.ts` | The only place that turns the data into metres in the city. Map, streets and outsides use it |
| Ground | `src/city/kit/streets.ts` | `landOf()` makes the plaza, streets, squares, trees and the edge from the same data. `landSolids()` is what people bump into there |
| Building kit | `src/city/kit/` | `layoutOf(building)` gives one list of boxes; drawing, collision, robot paths and floor plan all come from it. In the space of the building: x to the right on arrival, z toward the street |
| Simulation | `src/sim/` | Decides everything that moves. Fixed step; `createGame(level)` is the whole game, and a level is a list of solids, doors and buildings. **Never imports React, React Three Fiber or Three.js** |
| Scene | `src/scene/` | Draws the simulation's state and decides nothing |
| Skins | `src/scene/skins/` | What each material and object role looks like. Never changes layout or collision |
| Sound | `src/sound/` | Plays what the simulation does and decides nothing. Loaded with the scene, and its files only after the first action of the visitor |
| Interface | `src/ui/` | Subtitles, dialogue, map, panels, menus. Sends actions, moves nothing |

## Routes

| Route | Shows |
|---|---|
| `/` | Choice between the city and the normal view |
| `/city` | The 3D world. The only public route that loads 3D code |
| `/portfolio`, `/portfolio/<project>` | Normal pages, with the same content records |
| `/credits` | Everything on the site that somebody else made, from `src/content/assets.ts` |
| `/dev/*` | Developer pages. The file is named `page.dev.tsx`, an extension that only `next dev` knows, so a build does not see it |

## One step of the simulation

`createGame` runs these in order: remember where everybody was, doors, elevators (they carry who stands inside), physics,
cars, visitor (who does not walk while a car or a seat holds them), exhibits, robots, inhabitants. These two come last, so they
answer to where the visitor is now. The camera runs once per picture. Whatever the visitor can do somewhere is an *offer* (`src/sim/interaction/`): the
game chooses one, the prompt shows it, and `game.interact()` does it.

An exhibit is a machine (`src/sim/interaction/machine.ts`) with one state. The panel (`src/ui/panels/`) and the 3D model
(`src/scene/exhibits/`) both show that state. What it tells comes from `contentOf()` in `src/city/exhibits.ts`, which lets
nothing through about a limited project except its name and summary.

A robot is made of small parts, each of them testable alone. `src/sim/nav/` knows where it may stand and which way leads
there. `src/sim/robot/` has its body (moving), its sight (when is the visitor out of sight), its speech (one line at a time,
and the memory of what was said) and its guide, which decides. `src/scene/robot/` draws it and adds the gestures.
`src/sim/crowd/` has the inhabitants: `citizen.ts` is one of them, `walks.ts` and `rooms.ts` tell where they may go outside
and inside, with the same answers (`area.ts`), and `crowd.ts` decides who comes and who goes. They use the body of the
robots. `src/lib/speech/` is the voice, behind one interface. `src/ui/dialogue/` shows the lines and the menu.

`src/sim/nav/finder.ts` brings a visitor to a room that they chose: it lights the way, calls the elevator and chooses the floor.
Getting into a car is a row of places and movements in the space of the car (`src/sim/car/boarding.ts`), and sitting is
`src/sim/player/rest.ts`. Both only hold the body of the visitor; a key always lets them go. The camera has one switch,
`camera.see(first)`; in a car it takes the eyes of the driver from `cars.eyes()`.

**Who flies a drone is at two places.** `game.player` stays where the figure stands, and `game.eye()` is where the picture comes from.
What loads, who lives in the streets, light and sound follow `game.eye()`. Doors, guides, exhibits and offers follow the
player. New code has to choose one of them. `src/sim/drone/` has the flight, the air with everything that is in the way
(`air.ts`, without Rapier), and the ways of the drones that fly by themselves, which come from `src/city/kit/airways.ts`.
`src/scene/player/pilot.ts` leads the hands of the figure to the goggles and the remote after the clip.

## How it is drawn

A picture may cost at most 140 draw calls in Stage 1 (blueprint, "Interim budget"), so nothing is drawn by itself that could
be drawn with its neighbours.

- **Colours are in the points of a shape** (`src/scene/paint.ts`), also those of the models in `public/assets/models/`:
  `scripts/assets.ts` puts them there. So a few materials are enough for everything (`src/scene/surfaces.ts`): matte, outer,
  satin, clear and glow, `veil` for windows that fade, and `airy` for street objects, which open before the camera. Photos
  of furniture and of plants are in two pictures, `objects.webp` and `plants.webp`.
- **The final look** ([art guide](../blueprints/PRS_LAND.art.md)) is a second skin, `src/scene/skins/final.ts`, and `skinOf()` says which
  building wears it. There a point also says which *grain* it has, how rough and how metallic it is
  (`src/scene/materials/boxes.ts`). One program, `fine.ts`, draws all of these, so a building stays one draw call. All grains are
  in one picture without colours, `materials.webp`; the colour stays in the points.
- A building with `finish: "crafted"` also gets the parts of `modules.ts`, `portal.ts`, `fittings.ts`, `garden.ts` and `walls.ts` in the
  kit. They are only put on: `facade.test.ts` and `crafted.test.ts` check that they block nobody.
- The light in the rooms of a crafted building is worked out once from its plan (`materials/room-light.ts`), and the shade under
  things in the streets is painted once for the whole city (`materials/contact.ts`).
- **`lit(material, "outside" | "inside")`** in `src/scene/sky/air.ts` gives every surface the light of its place: sun or moon,
  sky, haze, far shadows and headlights outside, lamps inside. A material without it looks wrong at night. Programs of our own
  (water, smoke) use `OPEN_LIGHT` from the same file.
- **Never add, remove or switch a light, or `castShadow`, while the city runs.** Every program would be made again. Change its
  strength instead.
- Figures made in code are put together with `src/scene/model/maker.ts`: the guides (`robot/body.ts`), the drones
  (`drone/shapes.ts`), and the two bodies of the visitor and the inhabitants (`people/person.ts`, with the plates of `model/plates.ts`).
  A body asks only for the places of the bones, so the site makes the one of the visitor when it loads, and `npm run assets` packs those of the
  inhabitants. After a change in `person.ts`, make `people.bin` again. `/dev/people` shows all of them.
   Drones use the paint and the glass of the cars, so they need no program of their own.
- Plants are one draw call (`src/scene/foliage/`), cars and drones two each (`src/scene/car/`, `drone/`), tyre marks and smoke one each. The marks only
  darken what is there, so they are right in every light.
- Inhabitants are two draw calls, near and far (`src/scene/crowd/`). They have no bones in Three.js: all moments of their
  movements are rows of one table, `people.bin`, and the graphics card reads its row by itself. A new movement is a line in
  `CLIPS` in `scripts/lib/people.ts`.
- What stands still on a floor is one shape. What moves and looks the same is drawn with `<Many>` (`src/scene/Many.tsx`).
- `ORDER` in `surfaces.ts` draws near things first, so hidden ones cost nothing.
- The things of a street are one shape with two versions in it, and `LandView.tsx` draws one of them. A model in `objects.glb` with
  the name of another one and `-far` is its light version, from 45 m on.
- **A new kind of material, or a new combination, needs a place in `src/scene/Warm.tsx`.** Otherwise the browser prepares it when
  it is first seen, and the picture stops for a moment. The shadow of a new kind of shape counts, too. `npm run measure` fails
  when that happens. What is there from the first picture on, like water and smoke, is drawn in it even when there is nothing
  to see. `Prepare.tsx` waits for all programs before it.
- **The way into the city** is told part by part: who loads something says `tell("cars")` (`src/store/loading.ts`), and `src/ui/loading/` shows it.
  Every part has to end, also when its file does not come. `Prepare.tsx` takes the screen away after the first pictures. Only then
  the page says "The 3D view is ready", for which the browser tests wait.
- **What the visitor sets** is in `src/store/settings.ts`, on their device. The scene reads it once per picture and changes only numbers: an option
  that switches a light or a shadow would make all programs again. Measure an option before you build it.
- **`KeepSmooth.tsx` makes the picture coarser when the graphics card is too slow**, unless the visitor has chosen a sharpness. Scripts that measure set
  `scene.userData.sharp = 1`, or they would measure another picture.
- **Times are only true when nothing else uses the graphics card.** Another browser window with the city in it can make them
  twice as long. Counts of draw calls, triangles and programs stay right.
- The Three.js animation writes only the bones that change. What we add to a bone after it must be taken back before the next
  picture, or it adds up: `rest` in `Robot.tsx`, and `createMemory` in `player/bones.ts` for the visitor. The order there is: undo, clips,
  `manner.ts` (lean, look, knees, slope), `skid.ts` (the slide), `dash.ts` and `flip.ts` (the third speed), `pilot.ts` (hands with goggles and remote). `trail.ts` reads the bones last.
- Streaks of light behind the visitor, a car and a drone are the same thing with other places: `src/scene/trail.ts`. What bursts at the
  highest speed is `src/scene/sonic.ts`, once for all of them.
- **The inside of a car** is built by `scripts/lib/car-cabin.ts` and is a shape of its own in the car's file. `Cars.tsx` shows it only with the
  eyes of the driver or while a door is open; otherwise a dark box is there. `src/scene/car/seats.ts` holds the places that the script and the
  city share. After a change run `npm run assets`. The two screens are canvases (`car/screens.ts`), drawn only while somebody sees them.
- The ground and the water are cut from one net (`net` in `terrain.ts`), so the shore of the lake and of the sea fits without a gap. The net
  has fine cells in the city and at the beach (`isFine`), and large ones elsewhere.
- On foot the light of the glowing legs (`player/legs.ts`) uses the uniforms of the car's tail lights. `Cars.tsx` lets go of them when
  nobody drives.
- `src/sim/streaming/` decides which floors and exhibits are there. The scene only follows its list.
- What every building has is drawn for the whole city at once where possible: all doors are two draw calls, all name signs
  one.

## How it sounds

- **The simulation makes noises without knowing who listens** (`src/sim/noises.ts`): a door, a knock, a step. What lasts, like
  the engine, water or a voice, is read from its state once per picture (`src/scene/Ears.tsx`).
- `src/sound/car.ts` follows the car and `city.ts` everything else. `MIX` in both files says how loud each part is. Both meet in
  `mixer.ts`, which keeps the whole below the limit. `sound.ts` puts the loudness of the settings on top, once per picture.
- What has to follow a movement exactly is calculated and not recorded: `joints.ts`, `surf.ts` (the sea, wave by wave), `boom.ts`, `drone.ts`.
- The files are made by `npm run assets` from `scripts/lib/car-sounds.ts` and `city-sounds.ts`, in a form of our own
  (`src/lib/audio/bank.ts`): MP3 adds silence at both ends, and a loop would click.
- Listen on `/dev/sound`. A browser test cannot hear, so it reads `data-sound` on the canvas.

## Properties that must survive every change

- Values that change every frame stay in the simulation. React state is for what the interface shows.
- 3D code is reached only through `src/scene/SceneLoader.tsx`, which loads it on demand and never on the server. A normal
  import from a page would put it in that page's download.
- The simulation can run without a browser, faster than real time. The automated visits depend on it.
- There is no server and no visitor account. Progress is saved in the visitor's browser only.
- A project or building is added by data. If it needs engine code, extend the kit.
