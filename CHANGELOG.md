# Changelog

What changed for visitors and for people who work on Pr's Land. The form follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the numbers follow [Semantic Versioning](https://semver.org/). Before 1.0.0 anything can still change.

## [Unreleased]

### Added

- **A first finished place.** The ERP & Odoo Tower is a new building of stone, bronze, wood and glass, with an entrance roof, lit
  rooms, planting and a roof terrace. Its square has stone slabs, grass and new trees. The other buildings keep their old form
  until this look is approved.
- Materials with grain, relief and reflections, soft shade under everything that stands on the ground, and light in rooms that is
  worked out from the floor plan.
- The J-ERP floor is a complete project exhibition: four large panels on its walls, and the whole project in a second tab of each
  exhibit, with its stack, architecture, links and picture places.
- **The own eyes.** V changes between the view from behind and the own eyes, also in the driver's seat.
- **A guide to every floor.** F shows all floors and rooms of a building. Lights on the floor lead to the chosen room, and the
  elevator goes there by itself.
- **Drones.** Nine of them fly over streets, squares and the lake. Eight more wait on round tables, the first one near the start.
  A visitor puts the goggles on, takes the remote and flies it over the whole city: E to begin and to end, C to go down.
- **Robots can be heard.** Small motors turn in their joints and light plates touch the ground: when the visitor, the people and the
  guides walk, sit down, stand up, jump or turn.
- **Three speeds on foot.** Each click on Shift is faster: a run, 21 m/s and 30 m/s. The next click walks again. The legs of the
  visitor glow and light the street, and streaks of light follow them, blue at the second speed and orange at the third. They stop
  in a slide, and lean into a **drift** when they turn at that speed.
- **Three jumps.** Space again in the air is a long jump, and once more a somersault. The fast speeds and these jumps work outside, and
  not in the buildings.
- **A burst of light with three waves and a deep blow** when somebody reaches their highest speed: the visitor, a car or a drone. The
  somersault has it too.
- Sounds for the slide, the drift, the fast air, the long jump and the somersault.
- **The sea.** A long road leads from the ring road to a promenade, a beach and a bay in the south. Visitors walk, drive or fly there, sit
  on a bench and look at the waves, or swim out to the buoys. In a car it is the ninth place to choose.
- **Waves that rise, break and run up the sand.** They carry swimmers and buoys, and each one is heard when it breaks: the sound of the
  sea is made in code and follows the waves that are seen.
- **Streaks of light behind the car**: red ones from its lamps, blue ones from its sides and orange ones with the extra turbo, with their
  reflection on the street.
- **Streaks of light behind the drones, and a turbo.** A pilot clicks Shift twice for it. Three of the drones over the city use theirs
  now and then.
- Visitors can sit down on couches, armchairs and benches.
- **The cars have an inside**: seats with folds and seams, a bench behind them, a roof, doors with handles and loudspeakers, a console with its
  levers, pedals and mats. A screen behind the wheel shows speed, engine and gear, and another one a map that turns with the car. A line of
  light has the colour of the turbo. Visitors get in and out through doors that open.
- **A screen while the city loads**: a skyline whose windows light up with every part that arrives, and a bar with the real progress.
- **Settings** (O): quality, sharpness, shadows, streaks of light, pictures per second and full screen; the loudness of the city, of cars and
  drones and of the robots; the speed of the mouse. They stay on the visitor's device.

### Changed

- The interface is one row of small buttons and the present floor. The help folds itself up after the first steps.
- The robots that explain the buildings have a new body: a round head with a dark face, two large eyes of light, and bronze metal.
- The visitor and the people of the city have two new bodies: white and dark armour over black joints, with thin blue lights. One
  has two curved eyes of light, the other an empty black visor.
- The visitor moves with weight: they stand at ease, lean into starts and turns, brake softly, land in their knees, look where the
  camera looks, and put their feet on the slope.
- People are larger, so they fit the doors and the furniture.
- **Cars have three speeds**: 112 km/h, 187 with the turbo and 230 with the extra turbo, instead of 90 and 130. The turbo does not run
  out any more.
- Cars have two headlights, and the light of brakes and turbo falls on the street.
- Swimmers lie in the water and not above it.
- Replaced the browser icon with the supplied monogram.

### Fixed

- The street could be seen through the floor of an open car.
- Steps were silent while looking through the own eyes.
- A car could get stuck between a lamp and a bush on the squares.
- Somebody very fast could jump out of the city from the mountain in the north.

## [0.1.0] - 2026-12-23

The first version. It is complete enough to walk through. The site is not online yet.

### Added

**The city**

- A city of six districts around a plaza, with streets, a ring road, squares, signs, and a line on the ground to every door.
- The outside of all 24 buildings. Seven are open: the Welcome Pavilion, the four buildings of Enterprise Systems, and the two of
  Robotics & Embedded.
- Hills, mountains, trees, a fountain, and a lake with a waterfall. Visitors can swim.
- Sun, moon, sky and shadows that follow the visitor's local time. Any hour of the day can be chosen.
- Robots who live in the city: they walk, sit, look around and talk to each other.

**Moving around**

- Walking, running and jumping by keyboard, mouse and touch. After one click the view follows the mouse, until Escape.
- Seven cars to drive, with boost and drift. They can also take the visitor to a district by themselves.
- Stairs and elevators in every building. Nothing can lock a visitor in.

**Inside the buildings**

- One robot for each building. It leads a tour or follows, with subtitles, a voice and a menu.
- Eleven types of exhibits, and two of the four special ones: a module that is installed, and a test track with a model of the
  autonomous car of 2019.
- Every exhibit says what it is based on: real data, a simulation or a concept.

**Sound**

- Engine, water, birds, wind, steps, doors, elevators and voices without words. Sound starts only after the visitor's first
  action, and one key turns it off.

**Normal pages**

- `/portfolio` with 39 projects, career, skills and contact, readable without JavaScript and by keyboard.
- `/credits` with everything that somebody else made.

**For the work on it**

- The licence: GNU General Public License, version 3.
- The city, its buildings and all texts are data, checked at every build.
- 753 unit tests, 200 automated visits and 48 browser tests, a check for private names, and `npm run measure`.

### Known limits

- 17 buildings are closed. There is no map, no search and no saved progress yet.
- The texts have not been read completely by the owner, and nobody has judged the sounds by ear.
- On the test computer (Intel UHD 630, 1920 x 1080) a typical picture takes 13.0 ms; the goal is 12.5 ms. The times of the last
  change have to be measured again.
- The city was tested only in Chromium. Phones work with touch, but are not tuned yet.
- English only.

[Unreleased]: https://github.com/AbdoPrDZ/Portfolio/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/AbdoPrDZ/Portfolio/releases/tag/v0.1.0
