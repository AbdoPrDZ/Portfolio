# Domain: The world

Status: partly built. The whole city can be walked and driven through: land, water, sky, streets, the outside of all 24 buildings,
cars and inhabitants. The pavilion and the districts B and F are open; the others follow district by district. What stands where: [City Book](../../blueprints/PRS_LAND.city.md) and `src/city/data/`. See it on `/dev/map`.

## Purpose

One city of six districts around a plaza, that a visitor can cross on foot or by car without a loading screen.

## Rules

- **Every building has** a reception or showroom, one robot, an elevator, a staircase and at least one upper floor with
  real content. No empty rooms, no "coming soon" doors. An unfinished building stays closed to visitors.
- **Every project has one home**, and is shown there. A building that shows a project from elsewhere points to its home.
- **Every entrance opens onto a street, a square or the plaza**, and nothing on the ground overlaps. The build checks it.
- **`open` is set by hand**, when a building is built. The build refuses it while a line is missing. Until then its door is
  shut and its windows are dark. There is no sign that promises anything.
- **A line on the ground leads to every door**, from the inner circle of the plaza. Signs stand where ways part.
- **`facade` changes only what a visitor can never touch**: fins, shades and a crown, all high up. Two buildings of one
  district never have the same look.
- **One layout, four results.** Visible walls, collision, robot paths and the map's floor plan come from the same layout.
  Never correct one of them by hand.
- **Stairs collide as ramps**, so walking stays smooth.
- **An elevator moves only when its doors are fully closed, and opens them only when it has stopped.** Doors reopen for
  anyone in the way. The panel lists only real floors.
- **Stairs always work**, so an elevator fault can never trap a visitor.
- **One interactive target at a time**, chosen by distance and view direction.
- **Every exhibit says what it is based on**: real data, recorded, simulation or concept.
- **An empty media place looks finished**: a designed panel from known facts, on the *concept* plate. Never "coming soon",
  never an imitation of a real interface.
- Rooms are filled with the eleven reusable exhibit types. Only four exhibits have their own code.
- **A flow line whose stations name a `part` becomes a circuit** that can be walked along (`src/scene/exhibits/circuit.tsx`).
- **The test track** (`src/sim/exhibits/car.ts`, `src/sim/interaction/track.ts`) follows what the program of 2019 was meant to do. The
  model is five times as large as the real car. It starts by itself once, for the first visitor who comes near; after that only
  the visitor starts and stops it. It stops for a visitor like for a wall. Its walls can be jumped over, so nobody is trapped.
- **The ground has one function**: `heightAt` in `src/city/kit/terrain.ts`. Whatever stands, lies or walks on it asks there.
  `world.land` gives the same answers to the simulation, with the depth of the water and the slope.
- **The land of the city is a circle and a strip to the sea in the south** (`src/city/kit/coast.ts`). Whoever asks how far something may go
  uses `roomInside` or `backInside` from there, and never the distance to the plaza. The hedge ends at the beach; in the water an
  unseen wall goes on, and buoys show it.
- **Where people stand up to the chest, they walk; deeper they swim.** The fountain, the lake and the sea can be entered and left
  everywhere. Cars stop at water deeper than 0.3 m and at slopes over 27°.
- **The sun follows the visitor's local time** (`src/sim/sky/`), from the time zone only: never ask for a location. The
  clock is passed in, so every test sets its own time. Key N changes it.
- **A car is driven by hand or drives by itself** (`src/sim/car/`). `body.ts` moves it with one of
  its three speeds (`PACE`), `way.ts` plans a trip, `cars.ts` lets people in and out. The trip and the hand share nothing but the body.
- **The sea has waves, and all of it uses one formula**: `src/city/kit/waves.ts` for who swims, floats or listens, and
  `src/scene/water/waves.ts` for the picture. A test compares them. `game.time` moves them and stands still with reduced motion.
- **Drones** (`src/sim/drone/`). Those of the city are a function of time on closed ways, also with their turbo (`paceOf`), and a test flies
  every way to see that nothing is in it. The one of the visitor stays under 62 m and inside the city, and never enters a building. The visitor can
  end the flight anywhere and stands where they stood. The drone then flies home over all roofs by itself.
- **Other robots live in the city** (`src/sim/crowd/`): up to 16 in the streets near the visitor, and two or three on each
  floor of the building they are in. They walk, look around, talk in pairs and sit. They are not solid, have no prompt and
  no text, stay on their floor, and leave the places before exhibits and doors free. They appear and go only where nobody
  looks. From a car they run to the side; a car that drives by itself stops for them. The owner wants robots here, and
  no figures of women.
- **Everything that is heard has a place and a reason in the city** (`src/sound/`). Music comes in phase 25, off by default. Voices of
  inhabitants never contain words that can be understood, because only written lines are spoken here. Whoever moves is a robot and is
  heard as one: `joints.ts` makes the motors and the plates in code, for the visitor, the inhabitants and the guides.
- **Nobody is ever locked in a car, and no car goes through anything.** If there is no free place beside it, the visitor stays
  in and can drive on.

## Connections

- The robot stands on the building's path network: [robot-guide.md](robot-guide.md).
- An exhibit refers to a content record: [content-visibility.md](content-visibility.md).
- Loading (`src/sim/streaming/`): the ground floor of buildings within 50 m, all floors of the one building that the visitor is
  in or at the door of, and the exhibits near them in that building. An exhibit under the open sky loads by distance alone. On a ride only the floor where it stops. One new thing
  per picture. Dark windows hide what is not there, and fade once it is.
- An exhibit can lead somewhere: `leads` on a callout lights arrows from the pavilion to that district (`game.lit`).

## Traps

- A place that is free is not always a place with a way to it: between a sofa, its table and its chairs there are pockets.
  Ask `isReached` in `crowd/rooms.ts` too, or somebody walks through a chair.
- In a drift the car goes in one direction and its nose looks in another: `speed` belongs to the first one, `heading` to the
  nose, and `slip` is the angle between them. What asks "does it still move?" must look at `speed`.
- **While the view has the mouse, there is no pointer to click with.** A panel with buttons asks for it with `useFreeMouse`
  (`src/ui/input/`) and gives it back when it closes. With the mouse in hand the view never turns by itself on foot.
- `noises.take()` gives each noise once, to one listener. A second one would hear nothing.
- A step is heard when the foot meets the ground (`PLANTS` in `Visitor.tsx`). Measure it again when the movements change.
- `gear.ts` decides what a click on Shift means, on foot, in a car and with a drone. The second and third speed, the long jump and the
  somersault exist only outside: `player.step` gets the highest gear that the place allows. A test level without buildings counts as outside.
- What the visitor does with their body is only a picture (`manner.ts`, `skid.ts` for the slide, `dash.ts` for the fast run and the drift, `flip.ts` for the somersault). Where they are and how fast is decided in `src/sim/player/`.
- Rooms have no size or position in the data, on purpose: the building kit makes the layout. The cross-section on `/dev/map`
  is only a drawing.
- The ground is made of plates of 60 m (`PLATE` in `streets.ts`). On one box as large as the city the physics lifts the feet
  by up to 7 cm.
- The physics works only after something was added, moved or switched. Move a collider with `world.move` and `world.enable`,
  never directly, or nobody notices it.
- With `?all` the page `/dev/city` opens every building. Look there before you add something to all buildings: many of them
  are near each other, and draw calls add up.
- Collision shapes of all buildings always stay. Only what is drawn is loaded and freed.
- The robot belongs to the building, not to a floor. Unloading a floor must not remove it.
- A visitor on a moving elevator moves with the cabin. Test at low frame rates too.
- After the browser tab was hidden, the loop must not try to catch up on all the lost time.
- Free everything a floor loaded when it is unloaded. Memory must stay flat over repeated visits.
