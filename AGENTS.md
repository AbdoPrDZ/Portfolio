# Pr's Land: Agent Instructions

Pr's Land is the portfolio of AbdoPrDZ, built as a game-like 3D city in the browser. Visitors walk through 24 buildings,
and in each one a robot greets them, walks with them and explains the projects. It must be beautiful, and it must be true.

The normal portfolio (`/portfolio`) and the city (`/city`) exist. All streets can be walked and driven, and all 24 buildings
stand; the Welcome Pavilion and the districts B and F are open, and the others open district by district. The current step is in the
[progress file](.agents/plans.progress/PRS_LAND.progress.md).

## Where to look

| Folder | Holds | Read it |
|---|---|---|
| [`.agents/context/`](.agents/context/README.md) | How the project works and its rules | First, before any substantial work |
| [`.agents/knowledge/`](.agents/knowledge/README.md) | Facts about the owner and their projects | Before writing any content |
| [`.agents/blueprints/`](.agents/blueprints/PRS_LAND.md) | Design and decisions. The [City Book](.agents/blueprints/PRS_LAND.city.md) describes every building | Before designing or building a part of it |
| [`.agents/plans/`](.agents/plans/PRS_LAND.md) | The phases, tasks and tests | Before starting a phase |
| [`.agents/plans.progress/`](.agents/plans.progress/PRS_LAND.progress.md) | What is done and what is next | At the start of each session |
| [`media/`](media/README.md) | The list of project pictures and recordings, and the inbox for new ones | Before adding or showing a picture or recording |
| `assets/download/` | Every downloaded 3D object, texture and sound, used or not. See the [Asset Guide](.agents/blueprints/PRS_LAND.assets.md) | Before looking for a model |
| [`CHANGELOG.md`](CHANGELOG.md) | What changed in each version, and the known limits. The [readme](README.md) is for people | When something changes that visitors or developers notice |
| `.agents/skills/` | The skills these folders follow | When working on those folders |

If documents disagree with the code, the code is right: correct the document.

## Blueprints, plans and progress

Larger changes are designed, planned and tracked with the
`blueprint-plan-progress` skill (`.agents/skills/blueprint-plan-progress/`), in
three files that share one name:

| File | Holds |
|---|---|
| `.agents/blueprints/<NAME>.md` | The design: goal, reasons, decisions, risks. The *why* and *what*. |
| `.agents/plans/<NAME>.md` | The work: phases, files, tasks, tests, "done when". The *how*. |
| `.agents/plans.progress/<NAME>.progress.md` | The status: checkboxes, results, decisions and deviations log. |

- Read all three before working on a change they cover; continue from the
  first unchecked item.
- Status lives only in the progress file; update it as each step is done.
- Ask before changing a decision the user made.
- Commands: `/blueprint`, `/plan`, `/plan-continue`, `/plan-status`. Each is
  defined in the skill's `commands/` folder; read that file when one is used.

The main trio is `PRS_LAND`. Its order is a user decision: first the city, its buildings and the projects, then vision and
aesthetics.

## Project context

`.agents/context/` follows the `project-context` skill (`.agents/skills/project-context/`). Its update mode is automatic:
when a change alters the architecture, a domain rule or a convention, update the smallest set of context files in the same
task. Ignore small changes.

## Rules

### Content and privacy

1. Content comes only from `.agents/knowledge/`. Never invent achievements, clients, figures or features. Ask for what is
   missing.
2. Respect each project's visibility: show, limited or hidden. An undecided project counts as hidden.
3. Never write a hidden project's name, a client's name, contact details or private-repository facts outside
   `.agents/knowledge/private/`. That includes code, tests, comments, commit messages and these documents.
4. `.agents/knowledge/private/`, `.agents/pre-bueprints/`, `media/inbox/` and `assets/download/` are never committed.
   Never take project lists from the draft in `.agents/pre-bueprints/`.
5. Label work honestly: in development, research, learning project (all ALX work), concept. Credit other people's work.
6. Robots speak written lines only, never live AI.
7. No tracking, no visitor camera or microphone, no server that stores visitor data.

### Code

8. `src/sim/` never imports React, React Three Fiber or Three.js.
9. Layout and looks are separate. A skin never changes a wall, a collision shape or a path.
10. Buildings, floors, exhibits and robots are data. If one needs special code, extend the kit; the four signature exhibits
    are the only exceptions.
11. Every building has a reception, a robot, an elevator, stairs and at least one upper floor with real content.
12. The visitor is never trapped or blocked, by a robot, a door, an elevator or a panel.
13. Everything works by keyboard, with sound off and with reduced motion. The normal pages never load 3D code.
14. Keep the package versions in the plan. Before changing one, check that the whole set still installs, builds and runs.

### Quality

15. A task is done when its tests pass, not when its code is written. Report failures as they are.
16. Stay within the performance budgets in the blueprint: half of them before phase 18.
17. No asset without a recorded source and licence; see the [Asset Guide](.agents/blueprints/PRS_LAND.assets.md). Ask before
    anything that costs money.
18. Look at every picture and recording before it is published. An empty media place shows its finished fallback, never
    "coming soon" and never an invented screenshot.
19. Beauty is a requirement. The owner decides when something is beautiful, from what they see running.

### Working with the owner

20. Commit, push, publish or deploy only when the owner asks.
21. Ask about scope, visible behaviour, privacy, cost and new dependencies. Decide names and internal structure yourself,
    and log them.
22. Write documents in plain, short sentences.
