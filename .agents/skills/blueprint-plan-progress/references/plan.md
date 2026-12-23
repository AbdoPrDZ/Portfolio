# Plan

`.agents/plans/<NAME>.md`: the work. The *how*. It links to the blueprint and does not repeat its reasoning. It changes only when the plan itself changes (a phase, task, test or order).

## What belongs here

- Ground rules for this work (project rules that matter most, path conventions, what must stay working between phases).
- Naming table for new things (packages, models, routes, commands, settings, pages, capabilities).
- Phases in dependency order. Each phase: files, tasks, tests, "done when".
- "Every phase" checks that apply after each phase.
- Out of scope, and deployment or rollback notes when they apply.

## What does not

- Ticks, dates, results, test counts: those are the progress file.
- Reasons for decisions: link to the blueprint section instead.

## Phases

A good phase:

- leaves the system working (builds, tests pass, nothing half-wired is reachable);
- is small enough to finish in one or two sessions;
- names the **files** it touches (new ones marked `(new)`);
- names its **tests**: the test file, suite or command and the cases, or the manual check when no test can cover it;
- ends with a **Done when** line that someone else can check.

Order phases so that foundations come before what depends on them (for example storage, then logic, then interfaces), with docs and context last. Say which phases depend on which when it is not simply the previous one.

## Template

```markdown
# Plan: <short title>

Design: [`../blueprints/<NAME>.md`](../blueprints/<NAME>.md).
Progress: [`../plans.progress/<NAME>.progress.md`](../plans.progress/<NAME>.progress.md).

## Ground rules

- Follow the project's agent instructions; the rules that matter most here: ...
- Paths are relative to <folder> unless they start at the repository root.
- Each phase leaves the system working.

## Naming

| Thing | Name |
|---|---|
| Module | `<path>` |
| Entity | `<name>` (`<storage name>`) |
| Command | `<cli> <command> ...` |

## Phase 1: <title>

Files: `path/one.py` (new), `path/two.py`.

- Task.
- Task.

Tests (`<test file or command>`): case; case; case.

Done when: the tests pass and <observable check>.

## Phase N: docs and context

Files: the documentation the project keeps (readme, changelog, configuration examples).

- Docs updated.
- Project context (`.agents/context/`, when it exists) updated, or listed for approval when the project's rules say to ask.

## Every phase

- The tests that cover the change pass.
- The project's linters and formatters, if any, report nothing new on the changed files.
- No secret, token or sensitive value in a log, error message or test fixture.

## Out of scope

- ...
```

## Rules

- When work shows that a phase, task or order is wrong, change the plan so it describes the new approach, and log the change in the progress file ([changes.md](./changes.md)). Do not leave the plan describing work that will not be done.
- A task added during work goes into the plan and gets a box in the progress file.
- Keep the plan's phase titles and numbers identical to the progress file's.
