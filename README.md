# Pr's Land

The portfolio of [AbdoPrDZ](https://github.com/AbdoPrDZ) (Abderrahmane GUERGUER), built as a 3D city in the browser.

Visitors walk or drive through a city of 24 buildings. In each open building a robot greets them, walks with them from floor to
floor and explains the projects. Who prefers normal pages finds the same content in `/portfolio`.

![The plaza of Pr's Land: a fountain around a tower of blue slabs, trees, robots who walk by, and mountains behind](docs/pictures/plaza.webp)

|                                                                                                                    |                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| ![A waterfall that falls into a lake between green hills](docs/pictures/lake.webp)                                 | ![A large screen that shows how a module is installed into an empty database](docs/pictures/exhibit.webp) |
| ![The test track for the model of an autonomous car, with walls that can be placed](docs/pictures/test-track.webp) | ![The plaza at night, with the lit fountain and street lamps](docs/pictures/night.webp)                   |
| ![The bay at sunset: a round place with a car, a promenade with lamps, a beach and waves](docs/pictures/sea.webp)  | ![The ERP & Odoo Tower with its glass hall, stone, wood and bronze](docs/pictures/tower.webp)             |

## State

Version 0.1.0, the first one. Visit the [live site](https://abdopr.duckdns.org), or run it on your own computer. What changed is
in the [changelog](CHANGELOG.md).

- The whole city can be walked and driven. All 24 buildings stand.
- **7 buildings are open**: the Welcome Pavilion, Enterprise Systems (4) and Robotics & Embedded (2).
- The other 17 are closed. They open district by district: Artificial Intelligence, Software Engineering, Career & Knowledge,
  Infrastructure.
- The ERP & Odoo Tower and its square show the look that the city is going to have. The other buildings follow when it is
  approved. Music and the work for phones come later.

## What is inside

- Stairs and elevators in every building, a guide that lights the way to any room and calls the elevator, and exhibits that can be used, such as a test track for a self-driving model car.
- A robot in each building, with subtitles, a voice and a menu. It says written lines only, never live AI.
- The sun stands where it is at the visitor's local time. Every hour of the day can be chosen.
- Hills, a fountain, a lake with a waterfall, a long road to the sea with a promenade and a beach, cars to drive, drones to fly, and robots who live in the city.
- Real sounds, only after the visitor's first action.
- Settings for graphics, sound and mouse. They stay on the visitor's device.
- Everything works with the keyboard alone, with sound off and with reduced motion.
- No tracking, no account, no camera, no microphone, and no server that stores anything about visitors.

## Start it

Needs [Node.js](https://nodejs.org) 22.18 or newer, and a browser with WebGL 2.

```bash
git clone https://github.com/AbdoPrDZ/Portfolio.git
cd Portfolio
npm ci
npm run dev
```

Then open <http://localhost:3000>. For the fast version, as visitors will get it:

```bash
npm run build
npm start
```

### Run it with Docker

Needs Docker Engine with Docker Compose.

```bash
docker compose up --build -d
```

Open <http://localhost:3000>. Stop the app with:

```bash
docker compose down
```

On the VPS, use the [live site](https://abdopr.duckdns.org). Compose binds port 3000 to localhost so the app is served
through Nginx instead of exposing that port publicly.

## Move around

| Key               | On foot                                               | In a car                     | With a drone               |
| ----------------- | ----------------------------------------------------- | ---------------------------- | -------------------------- |
| W A S D or arrows | Walk                                                  | Drive and steer              | Fly                        |
| Shift             | Run. Each further click is faster, up to three        | Turbo. Twice: extra turbo    | Faster. Twice: turbo       |
| Space             | Jump. Again in the air: a long one, then a somersault | Brake, and drift in a bend   | Up                         |
| C                 |                                                       |                              | Down                       |
| E                 | Use what is in front of you                           | Get out                      | Take the goggles off       |
| T                 | Talk to the robot                                     |                              |                            |
| 1 to 9            |                                                       | The car takes you to a place |                            |
| H                 |                                                       | Horn                         |                            |
| Mouse, or J and L | Look around. Click once to begin, Esc frees the mouse | The same                     | Turn, and look up and down |
| V                 | See through your own eyes, or from behind             | From the driver's seat       | From behind the drone      |
| F                 | In a building: choose a floor or a room               |                              |                            |
| N                 | Change the time of day                                |                              |                            |
| M                 | Sound on or off                                       | The same                     | The same                   |
| O                 | Settings: graphics, sound and mouse                   | The same                     | The same                   |
| ?                 | Show or hide this list                                | The same                     | The same                   |

On a touch screen there are a stick and buttons.

## Work on it

Next.js, React, TypeScript, Three.js with React Three Fiber, Rapier for physics, Zustand, Zod and Tailwind CSS.

| Folder                     | Holds                                                                        |
| -------------------------- | ---------------------------------------------------------------------------- |
| `src/content/`             | Every text: projects, exhibits, robot lines, credits                         |
| `src/city/`                | The city as data, and the kit that turns data into buildings and streets     |
| `src/sim/`                 | The game itself: walking, cars, elevators, robots. It runs without a browser |
| `src/scene/`, `src/sound/` | What is seen and heard                                                       |
| `src/ui/`                  | Subtitles, panels, controls                                                  |
| `src/app/`                 | Pages. `/dev/*` exists only with `npm run dev`                               |
| `scripts/`                 | Checks, measurements, and the making of models, pictures and sounds          |
| `tests/`                   | Unit tests, automated visits of all buildings, browser tests                 |
| `.agents/`                 | Design, plan, progress and rules of the project                              |

| Command                                             | Does                                                                                         |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `npm run lint`, `typecheck`, `format:check`, `test` | The basic checks                                                                             |
| `npm run check:content`                             | Every text, credit and building is complete and correct. Part of `build`                     |
| `npm run test:visits`                               | An automated visitor goes through all 24 buildings                                           |
| `npm run test:e2e`                                  | Tests in a real browser. Run `build` and `build:try` first                                   |
| `npm run measure`                                   | Measures the drawing. Run `build` and `build:try` first, and close other 3D pages            |
| `npm run assets`                                    | Makes the models, pictures and sounds again from the downloads of `scripts/fetch-assets.mjs` |

`npm run check:names` looks for private names. It needs a folder that exists only on the owner's computer.

Before a larger change, read [AGENTS.md](AGENTS.md) and [the project context](.agents/context/README.md). What is done and what
is next is in [the progress file](.agents/plans.progress/PRS_LAND.progress.md).

## Credits

Everything here that somebody else made is listed on the page `/credits`, from [`src/content/assets.ts`](src/content/assets.ts), with
its author, source, licence and changes. Most of it is CC0. Some of it asks for credit:

- **Cars**: based on [this model](https://sketchfab.com/3d-models/dodge-challenger-srt-hellcat-2015-94208b77d32a4934afd88f52615fd4b8) by
  preslav.petkov0606, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), changed. No car maker has a part in this project.
- **Sounds**: CC0 recordings from freesound.org, collected in [FSD50K](https://huggingface.co/datasets/Fhrozen/FSD50k) (CC BY 4.0).

## Licence

Pr's Land is free software under the [GNU General Public License, version 3](LICENSE). You may use, study, change and share it. Who
shares it, changed or not, shares its source code under the same licence.

The files of other people keep their own licences. They are listed under [Credits](#credits).
