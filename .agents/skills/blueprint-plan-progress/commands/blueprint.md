---
description: Prepare a blueprint (design) for a larger change, and ask the user its open questions
argument-hint: <NAME or subject> [notes]
---

# /blueprint

Prepare `.agents/blueprints/<NAME>.md` following the `blueprint-plan-progress` skill.

Arguments: `$ARGUMENTS` (a `<NAME>` in upper snake case, or a subject to derive one from, plus optional notes).

## Steps

1. Read the skill: [SKILL.md](../SKILL.md), [authoring.md](../references/authoring.md), [blueprint.md](../references/blueprint.md), [questions.md](../references/questions.md).
2. Derive or confirm `<NAME>`. Check `.agents/blueprints/`, `.agents/plans/` and `.agents/plans.progress/`:
   - a trio with this name exists: update its blueprint instead of creating one;
   - a trio on the same subject exists: decide with the user whether to extend it or supersede it ([changes.md](../references/changes.md));
   - a draft or supporting material for the change exists (for example a `<NAME>.draft.md`, notes or diagrams the user gave): use it as input.
3. Read the project's agent instructions, the project context (`.agents/context/`, when it exists) and the source the change touches. Write "What exists today" from the code, not from memory.
4. Write the blueprint with `Status: **proposed, not started**`: Goal, Why, What exists today, proposed design, Data and interfaces, Risks, Alternatives considered, Open questions (each with a recommendation), Success criteria.
5. Ask the user the open questions per [questions.md](../references/questions.md): batched, numbered, with options and a recommendation.
6. After the answers: move them into "Decided" under "User decisions, <date>", keep your own choices in the separate list, empty "Open questions", set `Status: **decided, not started**`.
7. Check the project's agent instructions (`AGENTS.md` or equivalent) for the "Blueprints, plans and progress" section; add it when missing ([authoring.md](../references/authoring.md#project-instructions)) and say so.
8. Do not write the plan or code. Tell the user the blueprint is ready and that `/plan <NAME>` prepares the plan.
