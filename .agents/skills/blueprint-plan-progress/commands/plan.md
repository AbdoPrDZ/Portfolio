---
description: Prepare the plan and progress file from a decided blueprint
argument-hint: <NAME>
---

# /plan

Prepare `.agents/plans/<NAME>.md` and `.agents/plans.progress/<NAME>.progress.md` from `.agents/blueprints/<NAME>.md`, following the `blueprint-plan-progress` skill.

Arguments: `$ARGUMENTS` (the trio's `<NAME>`).

## Steps

1. Read the skill: [SKILL.md](../SKILL.md), [plan.md](../references/plan.md), [progress.md](../references/progress.md), [questions.md](../references/questions.md).
2. Read the blueprint. If it is missing, stop and suggest `/blueprint <NAME>`. If it still has open questions, ask them first ([questions.md](../references/questions.md)); a plan is written only from decided design.
3. If a plan or progress file already exists, update it instead of replacing it: never untick boxes or delete recorded results; log changes ([changes.md](../references/changes.md)).
4. Read the project's agent instructions (`AGENTS.md`, `CLAUDE.md` or similar), the project context (`.agents/context/`, when it exists) and the source each phase touches. Verify every file, module, command and test you name exists, or mark it `(new)`.
5. Write the plan: header links, Ground rules, Naming, phases in dependency order (each with Files, tasks, Tests, Done when), a final docs-and-context phase, Every phase, Out of scope. Link to the blueprint instead of repeating its reasoning.
6. Write the progress file: preamble, Summary table with every phase `not started`, one unticked box per plan task and test with the same words, empty notes, empty Decisions and deviations log, Waiting on the user.
7. Ask the user about any important choice the planning surfaced (phase order affecting users, a migration, a manual step, a dropped item) per [questions.md](../references/questions.md).
8. Make sure the project's agent instructions mention the system ([authoring.md](../references/authoring.md#project-instructions)).
9. Update the blueprint status if needed. Do not start phase 1 unless the user asks; say that `/plan-continue <NAME>` starts it.
