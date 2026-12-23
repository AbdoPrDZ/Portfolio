---
description: Continue a plan from its first unchecked item, recording progress as you go
argument-hint: <NAME> [phase]
---

# /plan-continue

Continue the work of the trio `<NAME>` following the `blueprint-plan-progress` skill.

Arguments: `$ARGUMENTS` (the trio's `<NAME>`, optionally a phase number).

## Steps

1. Read [execution.md](../references/execution.md), [changes.md](../references/changes.md) and [questions.md](../references/questions.md).
2. Read the progress file, the plan and the blueprint sections the current phase needs, then the context and the source.
3. Check the progress file against the code; correct drift with a dated note.
4. Continue from the first unchecked item of the current phase (or of the phase given, if its dependencies are `done`; otherwise say why not).
5. After each task: run its tests, tick the box only if they pass, add a dated note with the result.
6. A decision changes: follow [changes.md](../references/changes.md); a user decision: ask first.
7. Blocked: set the phase `blocked`, write what is needed, tell the user.
8. At the end of the phase run its "done when" and "Every phase" checks before marking it `done`. Stop after the phase and report, unless the user asked for more.
