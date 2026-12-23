---
name: blueprint-plan-progress
class: discipline
description: >-
  Design, plan and track larger changes in three files that share one name: a
  blueprint (.agents/blueprints/<NAME>.md, the why and what), a plan
  (.agents/plans/<NAME>.md, the how) and a progress file
  (.agents/plans.progress/<NAME>.progress.md, the status). Use when the user
  asks for a blueprint, design, plan or roadmap for a feature; when writing a
  plan from a blueprint; when continuing or resuming work from a plan; when
  recording progress, test results or a deviation; when a decision changes
  while implementing; when a new design replaces or reverses an earlier one; or
  on /blueprint, /plan, /plan-continue and /plan-status.
---

# Blueprint, Plan, Progress

A larger change is described by three files with one shared `<NAME>` (upper snake case, for example `BILLING_INVOICE_EXPORT`):

| File | Holds | Changes when |
|---|---|---|
| `.agents/blueprints/<NAME>.md` | Design: goal, reasons, decisions, data and interfaces, risks, alternatives. The *why* and *what*. | A design decision is made or changed |
| `.agents/plans/<NAME>.md` | Work: phases, files, tasks, tests, a "done when" check per phase. The *how*. Links to the blueprint, never repeats its reasoning. | The plan itself changes |
| `.agents/plans.progress/<NAME>.progress.md` | Status: a checkbox per task and test, phase status and dates, dated results, decisions and deviations log. | Every time work is done |

## Critical Rules

1. **Code wins.** The three files are derived; when they disagree with the code, find out which is right, correct the documents and log it. Never change code to match a stale document.
2. **Status lives only in the progress file.** No ticks, dates or "done" in the blueprint or plan (the blueprint keeps only its one-line `Status:`).
3. **Read all three before working**, then continue from the first unchecked item of the current phase. Do not start a phase whose dependencies are not `done`.
4. **Update progress as each step is done**, not at the end of the session. Tick a box only when the task is done **and** its tests pass.
5. **Ask before changing a user decision.** Decisions under the blueprint's dated "User decisions" are changed only with the user's approval; "choices made while designing" can change and are logged.
6. **The user decides what matters.** Scope, user-visible behaviour, data model, security and privacy, destructive or irreversible steps, compatibility, cost and new dependencies are asked, never assumed: batched, numbered, each with options and a recommendation. Names and helper structure are settled alone and logged. Rules: [questions.md](./references/questions.md).
7. **Never leave code, plan and blueprint disagreeing silently**: a deviation is logged, the plan updated, and the blueprint too if the design moved.
8. No secrets, credentials, tokens, personal data or machine-specific paths in any of the three files.
9. **The project's agent instructions mention the system.** `AGENTS.md` (or the project's equivalent) has a short section on the three folders that points to this skill; add it with the first trio when missing ([authoring.md](./references/authoring.md#project-instructions)).
10. **The project's own rules come first.** Its agent instructions (`AGENTS.md`, `CLAUDE.md` or similar) win where they are stricter: tests to run, commit rules, context updates.

## Lifecycle

```text
Propose → Decide → Plan → Execute → Close (done | deferred | superseded)
```

| Step | What happens | Reference |
|---|---|---|
| Propose | Blueprint with Goal, Why, options and Open questions; `Status: proposed` | [authoring.md](./references/authoring.md), [blueprint.md](./references/blueprint.md) |
| Decide | User answers the open questions; dated "Decided" section | [questions.md](./references/questions.md) |
| Plan | Phases with files, tasks, tests, done-when; progress file created with every box unticked | [plan.md](./references/plan.md), [progress.md](./references/progress.md) |
| Execute | Work phase by phase, record results, log deviations, mark blockers | [execution.md](./references/execution.md) |
| Change | A decision moves, or a new trio replaces or reverses an earlier one | [changes.md](./references/changes.md) |
| Close | Final checks, docs and context, status line and summary updated | [execution.md](./references/execution.md#closing) |

## Commands

Each command is defined in `commands/`; agents with slash commands (for example `.claude/commands/`) wrap them with a one-line pointer:

| Command | Does | Definition |
|---|---|---|
| `/blueprint <NAME or subject>` | Prepares the blueprint, asks its open questions, records the answers | [blueprint.md](./commands/blueprint.md) |
| `/plan <NAME>` | Prepares the plan and the progress file from a decided blueprint | [plan.md](./commands/plan.md) |
| `/plan-continue <NAME> [phase]` | Continues from the first unchecked item, recording as it goes | [plan-continue.md](./commands/plan-continue.md) |
| `/plan-status [NAME]` | Reports one trio, or lists all with drift flags; read only | [plan-status.md](./commands/plan-status.md) |

## When This Skill Applies

- A change spans several sessions, modules or services, or needs user decisions: write a trio. A small, local change does not need one.
- Before touching code covered by an existing trio, read it; record what you do in its progress file.
- "Continue the plan", "where are we on X", "resume NAME": read the progress file first.

## Phase Status

`not started` · `in progress` · `blocked` · `done`, with an optional short qualifier (`in progress (waiting on the user)`). A phase is `done` only after its "done when" check and the plan's "Every phase" checks pass.

## Anti-Patterns

| Anti-pattern | Do instead |
|---|---|
| Ticking boxes in the plan, or writing "done" in the blueprint | Status only in the progress file |
| Plan repeating the blueprint's reasoning | Link to the blueprint section |
| Updating progress once at the end | Update after each task, with the date |
| Ticking a box whose tests have not run or failed | Leave it unticked; write the failure in the phase notes |
| Silently doing something other than the plan says | Log, update plan, update blueprint if the design moved |
| Rewriting an old trio when a new design replaces it | Add a superseded note and a log row; write a new trio |
| Silently reversing a user decision | Ask first |
| Assuming an answer to a scope, data or security question | Ask, with options and a recommendation |
| Asking what the code or documents already answer | Look first |

## Principle

The blueprint says why, the plan says how, the progress file says where we are; each changes for its own reason.
