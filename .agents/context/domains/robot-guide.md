# Domain: Robot guides

Status: built (phase 8). Every line that a building needs has its id; the lines that are still `null` come with their
district. States and behaviour table:
[blueprint, "The robot guides"](../../blueprints/PRS_LAND.md#the-robot-guides).

## Purpose

Each building has its own robot that talks, describes the building, and walks with the visitor through every floor and
project room. One shared system; name, voice, accent, accessory and way of speaking are data.

## Rules

- **Two ways to visit**: the robot leads a tour, or it follows and explains each room on entry. The visitor can switch,
  skip, repeat or dismiss it at any time, and can do everything without it.
- **It never blocks or traps the visitor.** It steps aside and can be passed through. It never stands in a doorway, on a
  stair or between elevator doors.
- **It does not nag.** No line twice unless asked, and a shorter greeting on a second visit.
- **It leaves the visitor's floor only together with them, or to reach them.** The one exception: it was sent back to its
  desk. Alone it always takes the stairs, so it never takes an elevator away from the visitor.
- **It stays in its building** and suggests the next one at the exit.
- **It speaks written lines only.** No live AI, so it cannot invent facts about the owner.
- **Subtitles carry everything.** Voice is an extra: the browser's voice first, recorded voices decided before phase 25.

## Lines

- Id: the place and the kind, `b1.greeting`, `b1.2.floor`, `b1.2.install.room`. Ids never change, because recorded sound will
  be attached to them.
- Every building needs greeting, again (second visit), stairs and goodbye; every floor needs floor; every room needs room.
  A room can also have more ("tell me more") and after (the visitor used the exhibit).
- The longest length of each kind is in `src/content/schema.ts`, and the build checks it.
- Tone: friendly, brief, a little playful, never overselling. Says openly when something is unfinished, a concept or a
  learning project.
- A line follows the visibility of the projects in its room. For a limited project, only the general description: the build
  refuses the name of a technology that its summary does not have, and a "tell me more".
- `null` is a placeholder: the line is needed and not written yet. It keeps the building closed.

## How it works

- **Task and state are two things.** The task is what the visitor asked for: lead, follow, take me to, or none. The state is
  what the robot does now. After a ride or a wait, the task tells it how to go on.
- **It has no collision shape.** Where it may stand is worked out once for each building (`standingIn`): not in doorways, on
  stairs, in front of elevators or inside exhibits.
- **The tour** goes to the rooms not yet told about: first those on the visitor's floor, then higher, then lower, and ends
  at the entrance.
- **An outdoor room is a stop too, but the robot stays inside** (`src/sim/robot/guide.ts`). It says to go out through the open
  bay, and speaks through a loudspeaker while the visitor is in the yard. When they come in again, the tour goes on.
- **Elevator**: a leading robot goes into its own corner first and holds the doors while the visitor is on the floor. A
  following robot holds them for 1.5 seconds at most.
- A line that is `null` counts as said. So a building without lines can be tested like any other.
- **Memory** is per visit to the site: greeting, then the shorter one, then only a wave. Who comes back within 30 seconds is
  not greeted again.

## Traps

- The visitor may leave in the middle of a sentence, run ahead, or take the other way between floors. The robot must end
  up on the visitor's floor again.
- Browser voices differ by system, load late, and may be missing. Subtitle timing must not depend on them.
- When stuck, the robot takes another path, and reappears nearby only while out of sight.
