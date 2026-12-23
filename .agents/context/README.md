# Project Context: Pr's Land

What an agent needs to know to work on this project without exploring it again. Derived from the project: when the two
disagree, the project is right and this folder is corrected.

**State on 2026-12-23, version 0.1.0: phases 1 to 12 are built**: the content records, the normal portfolio, the city as data, walking, the
building kit, elevators, exhibits, robots, the whole city with land, water, sky, cars and inhabitants, and seven open buildings: the
Welcome Pavilion, district B and district F. Everything else here describes the decided design. Files marked `Status: planned`
are checked against the code and corrected as each phase is built.

## The project in short

Pr's Land is AbdoPrDZ's portfolio, built as a game-like 3D city in the browser. Visitors walk through 24 buildings. In each
one a robot greets them, walks with them through every floor and explains the projects. The same content is available as
normal, fast pages.

## Which folder answers what

| Question | Folder |
|---|---|
| How does the project work, and which rules does it follow? | `.agents/context/` (here) |
| What is true about the owner and their projects? | [`.agents/knowledge/`](../knowledge/README.md) |
| Why was it designed this way, and what is in each building? | [`.agents/blueprints/`](../blueprints/PRS_LAND.md) |
| What is the work, and in what order? | [`.agents/plans/`](../plans/PRS_LAND.md) |
| What is done, and what is next? | [`.agents/plans.progress/`](../plans.progress/PRS_LAND.progress.md) |
| What does a person see first, and what changed in each version? | [`README.md`](../../README.md), [`CHANGELOG.md`](../../CHANGELOG.md) |

## Files

| File | Read it when |
|---|---|
| [config.md](config.md) | You are about to change this folder |
| [structure.md](structure.md) | You want to know where something belongs |
| [architecture.md](architecture.md) | Any code task |
| [conventions.md](conventions.md) | Any code or content task |
| [domains/world.md](domains/world.md) | Buildings, floors, stairs, elevators, doors, movement, streaming, exhibits |
| [domains/robot-guide.md](domains/robot-guide.md) | Robots, dialogue, speech, robot lines |
| [domains/content-visibility.md](domains/content-visibility.md) | Projects, profile, texts, anything a visitor can read |
