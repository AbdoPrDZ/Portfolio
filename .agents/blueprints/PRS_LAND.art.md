# Art guide: Pr's Land

Part of the blueprint [`PRS_LAND.md`](PRS_LAND.md). It says how the city is going to look, and how that look is built. Objects
and their licences: [Asset Guide](PRS_LAND.assets.md). What stands where: [City Book](PRS_LAND.city.md).

**State:** a proposal, shown by one finished place: the square of the district Enterprise Systems and the ERP & Odoo Tower. The
other buildings wait until the owner approves it. Work and results: [progress](../plans.progress/PRS_LAND.progress.md), phases 18
and 19.

## The direction

The owner chose it on 2026-12-23: **stylized architectural realism**. A calm, modern quarter of a city on a clear day. The
buildings are real architecture with real materials; the shapes stay simple and clean, so that it is a drawn world and not a
bad photo.

| Wanted | Not wanted |
|---|---|
| Buildings that can be told apart by their outline | The same office block again and again |
| Materials with grain, relief, joints and reflections | Flat painted colours |
| Warm stone, bronze and wood, with planting | Loud colours |
| Blue and cyan only where technology speaks: a guide line, a door sensor, a screen | Glowing lines and panels as decoration |
| Daylight with soft shadows and haze in the distance | Even light from everywhere |
| Few words on the picture, and only when they help | Boxes of text over the city |

## What was there before

The state of version 0.1.0, looked at on 2026-12-23 from 23 fixed places.

| Part | How it is built | Judgement |
|---|---|---|
| Engine | Next.js page, React Three Fiber, Three.js with WebGL 2. The simulation knows nothing about the picture | Keep |
| City and buildings | Data, then one kit that makes parts, collision, paths and floor plan. One draw call per floor | Keep. The new look is new parts and a new skin |
| Streaming, elevators, robots, exhibits, cars, sounds | Built and tested | Keep |
| Light | Sun and moon by the time of day, near and far shadows, a sky with clouds | Keep. Reflections and the shade between things were missing |
| Materials | A colour for each point, matte light, no pictures except for furniture and leaves | The largest gap. Everything looked like painted cardboard |
| Buildings | A regular grid of windows with flat blue glass, no depth, one outline | Generic |
| Entrance | A sign over a door in a flat wall | No arrival |
| Interior | Large, empty and evenly lit rooms | No atmosphere, no scale |
| Landscape | Acid green trees with huge leaves, bare flower beds, bright blue lines | Cheap |
| People and cars | Good movements. People were too small for the doors and the furniture | Larger people |
| Interface | A help panel that was always open, and four separate corners | Too much |
| Speed | The processor needs 1 ms for a picture. The graphics chip is limited by the number of points it has to colour, not by triangles | Materials must be cheap per point |

## Visual specification

### Form

- A building is a **system of parts**: shelves of stone around each floor, upright blades in an uneven rhythm, and large framed
  boxes that are pushed through both. The middle of the front is one high hall of glass.
- Everything has a depth. The shelves stand 1.15 m out, the boxes 1.9 to 2.7 m, the entrance roof 4.1 m.
- Edges are never perfectly sharp. The light catches them in a thin line, and the shade collects between two parts.
- Each building gets its own outline: another arrangement of boxes, another crown, another material that leads.
- Nothing of this changes a wall, a path or a floor plan.

### Materials

Colour comes from the skin, grain from one shared picture. So one picture of 875 KB serves every colour.

| Role | Material | Where |
|---|---|---|
| `facade` | Light travertine, `#d9d4ca` | Shelves, frames, columns |
| `trim` | Dark bronze, brushed | Window frames, blades, door frames |
| `stone` | Dark stone, `#4b4945` | The feet of buildings, desks |
| `soffit`, `slats` | Strips of oak | Under roofs, under ceilings, behind the reception |
| `floor` | Terrazzo with a soft reflection | Halls and rooms |
| `carpet` | Warm grey | Where people sit or read |
| `inner` | Plaster, warm white | Walls of rooms |
| `glass` | Clear, reflects the sky, more so at a flat angle | Windows, rails |
| `lamp` | Warm light, `#ffe9c8` | Lines in ceilings, small round lamps |
| `signal` | Cyan, `#7fdcff` | Thin lines only: under the entrance roof, on the guide line |

Rules: at most four materials on one side of a building. Metal is never blue. White is never pure white. A cyan line is
never wider than a hand.

### Light

- Day: a warm sun, a cool sky, and shade that is still readable. Sunset: long shadows, warm stone. Night: warm windows and
  lamps, dark blue sky, never black.
- Rooms have their own light. It is worked out from the floor plan when the building is loaded: how much each lamp gives, how
  much comes through the windows, and where furniture stands so close that it gets darker.
- What shines reflects the sky outside, and the ceiling lamps and windows inside.
- The ground has a soft shade under everything that stands on it. So nothing floats.
- There are no added screen effects, such as bloom or a blurred background. Each pass over the
  whole picture takes time that the materials need.

### Landscape

- Trees in a natural, slightly grey green, with a real crown. Tall grass in two colours, and low bushes.
- Planting is architecture too: beds along the walls, troughs in the boxes, small trees on the roof, and grass along the ways of a
  square.
- Ground: large stone slabs with joints, asphalt, short grass. The blue guide lines are thin and dark at the edges.

### People, robots, cars and drones

- People are 1.18 times as large as in their file. Doors, desks and seats fit them.
- Everybody in the city is a robot with white or dark plates over black joints, and thin lines of blue light. There are two
  bodies: **bright** has a black visor with two curved eyes of light, and **clear** has a clean helmet with an empty visor and a round
  light in its chest. The visitor is a bright one in white. The inhabitants have both, in calm colours: white, graphite, sand,
  silver, navy.
- Nobody stands like a fighter. The feet are under the hips, the arms hang, and the breath is slow. The visitor leans into a
  start and a turn, looks around when nothing happens, and puts their feet on the slope.
- At the second speed blue light runs down the legs, streaks follow shoulders, hips and feet, and the stones reflect it. It is the one place
  where the blue is strong, because it is there only for a moment.
- They sit with their weight on the seat, and get into a car through its door.
- The car has a real cabin, two headlights, and lights that shine on the street.
- A guide has a round head with a dark face, two round eyes of light, a cap of tinted glass, bronze metal and black joints. The
  colour of its building is on its chest, its ears and its knees.
- A drone is grey with four round guards and one large lens. Those of the city are white, blue or graphite, larger, and some
  carry a parcel. At night they have white lights in front and red ones behind.

### Words and signs

- Names of buildings stand in the edge of the entrance roof, small and light on bronze.
- A panel in a room is a dark board with one line of light above it. Its text is readable from 3 metres.
- Interface: one row of small buttons in the lower left corner, the present floor at the top in a building, and an offer at the
  bottom when there is something to do. Help folds itself up after the first steps. While somebody reads, everything else is
  hidden.

## A project exhibition

One floor belongs to one project. Somebody who arrives sees, in this order:

1. The introduction on the first wall: name, one sentence, what it is built with, the address of the code and its licence, the
   problem and how it works.
2. The exhibits: things to try, each with its panel.
3. The other walls: pages of the app, what exists today, and the decisions.
4. In the panel of each exhibit a second tab with the whole project: summary, stack, links to GitHub and a live demo,
   architecture as a drawing, pictures, and the sections of its record.

A picture place without a picture shows a drawing made from the code of the project, and says that it is a drawing. A demo link appears
when the record has one. A limited project shows its name and its general description, and nothing else.

## Parts

New buildings use the same parts. Only data changes.

| Part | File | What it does |
|---|---|---|
| Finish | `src/city/schema.ts`, `finish: "crafted"` | Switches the parts below on for a building |
| Modules | `src/city/kit/modules.ts` | Shelves, blades, boxes, troughs, terrace. Facade style `modules`, crown `terrace` |
| Entrance | `src/city/kit/portal.ts` | Roof, wood, lamps and name over the door |
| Fittings | `src/city/kit/fittings.ts` | Ceilings, lamps, carpets, frames of doors and walls |
| Garden | `src/city/kit/garden.ts` | What grows on and around a building |
| Project walls | `src/city/kit/walls.ts`, `src/scene/building/projectWall.ts` | Where the panels hang, and what is drawn on them |
| Skin | `src/scene/skins/final.ts` | Every colour, and which grain each role has |
| Fine surfaces | `src/scene/materials/fine.ts`, `boxes.ts` | One program for stone, wood, metal, glass and lamps |
| Ground | `src/scene/materials/ground.ts`, `contact.ts` | Ground with grain, and the shade under things |
| Room light | `src/scene/materials/room-light.ts` | The light of the rooms, from the plan |
| Grains | `scripts/lib/materials.ts` | Makes `public/assets/textures/materials.webp` from ten photos and three drawn patterns |
| Floor guide | `src/sim/nav/finder.ts`, `src/ui/hud/FloorGuide.tsx` | Chooses a room, lights the way, calls the elevator |
| Figures made in code | `src/scene/model/maker.ts` | Pieces that become one shape. `robot/body.ts` and `drone/shapes.ts` are made with it |
| Armour | `src/scene/model/plates.ts` | Plates and bands that lie on a body part and follow its form |
| The two bodies | `src/scene/people/person.ts` | Visitor and inhabitants, each in three versions. `VISITOR` in `player/figure.ts` says which one the visitor has |
| Manner | `src/scene/player/manner.ts` | Leaning, looking, landing and feet on a slope, added to the clips |
| Speed | `src/scene/player/legs.ts`, `trail.ts`, `skid.ts` | Glowing legs, streaks of light and the slide |
| Standing at ease | `scripts/lib/stand.ts` | Turns the fighter of the library into somebody who waits |
| Interface | `src/ui/hud/Dock.tsx`, `DockButton.tsx`, `Masthead.tsx` | The row of buttons and the head of the page |

## Budgets

| Thing | At most |
|---|---|
| A building seen from outside, near | 2 draw calls and 60,000 triangles |
| A plant, near | 2,500 triangles; far away 150 |
| A piece of furniture, near | 2,500 triangles |
| A person | The visitor 22,000 triangles; an inhabitant near 4,600, and far away 1,200 |
| A car, near | 60,000 triangles; from 24 m on 6,000 |
| Shared pictures for materials, plants and objects | 1.5 MB together |
| A new material kind | 0, if one of the grains can do it. Else it needs a place in `Warm.tsx` |

Every file needs a source and a licence in `src/content/assets.ts`.

## Roadmap

Each step ends with pictures from the same fixed places, a measurement, and the word of the owner.

| Step | What | Plan |
|---|---|---|
| 1 | **The owner approves this guide and the finished place**, or says what to change | 18, 19 |
| 2 | The three neighbours on the square: Business Automation, API & Integrations and Enterprise Hub get their own form and finish | 20 |
| 3 | The plaza, the fountain and the Welcome Pavilion: the first thing that everybody sees | 20, 22 |
| 4 | District F, with another leading material: raw concrete, steel and orange | 20, 24 |
| 5 | A style for each of the districts A, C, D and E, before their contents are built. So nothing is built twice | 20, then 13 to 16 |
| 6 | Light: reflections of a building in wet stone and in the lake, better dusk, street lamps that light walls | 21 |
| 7 | The skyline, the streets between the districts, signs that can be read at night | 22 |
| 8 | Visitor and inhabitants: the bodies are done. Choices of appearance, more gestures | 23 |
| 9 | Real pictures and recordings of the projects | 29.7 |
| 10 | Quality levels: a light version for weak computers and phones | 19.3, 27 |
