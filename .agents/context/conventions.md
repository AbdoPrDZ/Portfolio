# Conventions

Status: built. All commands work.

## Code and data

- Names, folders and ids: [plan, "Naming"](../plans/PRS_LAND.md#naming). Building codes are the City Book's, in lower
  case (`b1`).
- Units are metres, seconds and radians. In the city plan x is east and y is north; in 3D, height is y and north is -z.
  Convert in one place only.
- A building is placed in its district as seen by somebody who arrives from the plaza: `across` is to the right, `along` is
  further on. `src/city/plan.ts` turns that into city metres.
- Ids of places are built only in `src/city/places.ts`. Line ids never change.
- Layouts name roles (`wall.main`, `desk.reception`), never a material, colour or model.
- Text shown to visitors lives in content records or line files, never inside a component. English first, with room for
  Arabic (right-to-left) and French.
- A key of the interface is registered with `useKey` (`src/ui/input/useKey.ts`), which is silent while somebody types. A new button
  goes into the row of `Dock.tsx`, never into a corner of its own.
- Words of the interface are in `src/content/words.ts`. Data of an exhibit is `show`, beside its title and text in
  `src/content/exhibits/`. Its lengths are what fits on the boards; `/dev/exhibits` shows every type.
- Data is checked with Zod when the site is built, not while a visitor plays. Records are plain objects that import only
  *types* from the schema, so Zod never reaches a browser.
- Files in `src/content/` and `scripts/` import each other with a relative path and the `.ts` ending. Node runs them as they
  are, and it knows neither the `@/` shortcut nor files without an ending.
- Next.js changes often. Before using a part of it, read its page in `node_modules/next/dist/docs/`.

## Tests

| Command | Checks |
|---|---|
| `npm run lint`, `typecheck`, `format:check`, `test`, `build` | The basics, before any task counts as done |
| `npm run check:content` | Records: visibility, limited rules, credits, pictures and assets with a record. City: complete buildings, one home per project, every line and text in its place, nothing overlapping. Part of `build` |
| `npm run check:names` | No hidden project, private repository, client name or contact detail in the built site or in a file that Git would take. Compares each record with the owner's review. Run `build` first. Needs the local private folder |
| `npm run test:visits` | The automated visitor in all 24 buildings, half a minute. Run it after any change to the kit, the simulation or the robots |
| `npm run test:e2e` | Real browser, on the built site: run `build` and `build:try` first |
| `npm run measure` | Performance of the streets, or of one building with `-- b1`, against the interim budget of the blueprint. Three parts of about a minute; `--only=work`, `way` or `memory` runs one. Run `build` and `build:try` first, and nothing else beside it |

- Simulation rules are tested without a browser.
- `tests/unit/city-book.test.ts` compares the City Book and `media/README.md` with the data. Change both together.
- Developer pages are not in the build. Browser tests for them are in `tests/e2e/try/` and use a second build,
  `npm run build:try`, in `.next-try/`. It is never published.
- Every new page is added to the accessibility test in `tests/e2e/portfolio.spec.ts`. It finds only part of the problems.
- Browser tests draw on the graphics card where a headless browser can reach it, and on the processor elsewhere or with
  `SOFTWARE=1`. Use a small window for 3D tests, and wait for a place or a movement (`data-at`, `data-motion`), never a time.
- `tests/support/` has a visitor for simulation tests: `play(level)`, `walkTo`, `visitorIn(layout)` for a building, and
  `ride` and `watch` for elevators.
- A visit is written with `tests/support/visit.ts`. It fails by itself when a line is said twice unasked, when a robot stands
  where it may not, or when it needed its last resort.
- Keep a full run short: split long suites into parallel parts of about a minute.

## Versions

- The number is in `package.json`. A version has a heading in `CHANGELOG.md`, one commit and the tag `v<number>`. Before 1.0.0 the
  middle number grows with each district or other large part.
- What visitors or developers notice goes under "Unreleased" in `CHANGELOG.md` in the same task. Limits that are known are
  written there too.
- Pr's Land is under the GPL, version 3 (`LICENSE`). New packages and files need a licence that fits it, such as MIT, Apache 2.0, CC0 or
  CC BY 4.0. Nothing that forbids changes or commercial use.
- A version is not a publication. Committing, pushing and publishing each need the word of the owner.
- The repository is public. A commit carries the address of its author: use the hidden address of GitHub, never a personal one.
- Run `check:names` before every commit: what is once in the history of Git stays there.
- Pictures for the readme are in `docs/pictures/`. Pictures of projects are in `media/`.

## Assets

- Where 3D objects, textures and sounds come from: [Asset Guide](../blueprints/PRS_LAND.assets.md). CC0 first, one style at a
  time. Downloads are kept in `assets/download/` (git-ignored, filled by `scripts/fetch-assets.mjs`). The site
  loads only from `public/assets/`.
- No file without a recorded source and licence. The owner approves anything that costs money.
- Models and textures are compressed, with several detail levels. Budgets: [blueprint, "Performance
  targets"](../blueprints/PRS_LAND.md#performance-targets). The interim budget there counts until the whole city has its final look.

## Accessibility

- Everything works by keyboard, with sound off, and with reduced motion.
- Subtitles are on by default. Sound starts only after the visitor's first action.
