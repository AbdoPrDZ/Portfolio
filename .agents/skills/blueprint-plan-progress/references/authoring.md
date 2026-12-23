# Authoring a New Trio

How to start a blueprint, plan and progress file for a new change.

## Is a trio needed?

Write one when the change:

- spans several sessions, modules, services or repositories;
- needs decisions from the user (scope, data model, security, user-visible behaviour);
- changes architecture, data model, auth, deployment or a rule other code relies on.

A local fix, a small feature or a refactor that fits in one session does not need one.

## Naming

- One `<NAME>` for all three files: upper snake case, optionally prefixed with the area it belongs to (`API_`, `WEB_`, `INFRA_`...), for example `API_RATE_LIMITS`. If the project already has trios, follow their naming.
- Paths:

```text
.agents/blueprints/<NAME>.md
.agents/plans/<NAME>.md
.agents/plans.progress/<NAME>.progress.md
```

- Check the three folders first: an existing trio on the same subject is extended or superseded ([changes.md](./changes.md)), never duplicated.

## Order

1. **Read first.** The project's agent instructions, the project context (`.agents/context/`, when it exists), the code the change touches, and any blueprint it builds on or replaces. Record what exists today; do not design against a guess.
2. **Blueprint, proposed.** Goal, Why, the options, Risks, Alternatives and the **Open questions** the user must answer. `Status: **proposed, not started**`. See [blueprint.md](./blueprint.md).
3. **Ask the user** the open questions. Give a recommendation for each; do not decide for them.
4. **Blueprint, decided.** Move the answers into "Decided" under a dated "User decisions" list; keep your own design choices in a separate list. Empty "Open questions" (write "None. Answered <date>: ..."). Status `decided, not started`.
5. **Plan.** Phases in dependency order, each with files, tasks, tests and "done when". See [plan.md](./plan.md).
6. **Progress file.** Every phase `not started`, every box unticked, empty log. See [progress.md](./progress.md).
7. Tell the user the trio is ready and which phase starts first; start only when asked or already authorised.

## Project instructions

The project's agent instructions (`AGENTS.md`, or `CLAUDE.md` and similar when that is what the project uses) must tell every agent that this system exists, even an agent that never loads this skill. When the first trio is created, or the section is missing, add it and tell the user. Keep it short and point to the skill; do not copy the skill's rules into it.

```markdown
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
- Commands: `/blueprint`, `/plan`, `/plan-continue`, `/plan-status`.
```

If the instructions already describe the system in their own words, leave them and add only the pointer to the skill when it is missing. The project's wording wins where it is stricter.

## Drafts and inputs

- A rough design from the user or another tool (a `<NAME>.draft.md`, notes, diagrams, a document) is input: write the real blueprint from it, note "Rewritten from <source> (<date>)" in its status block, and leave the draft alone.

## Writing style

- Plain, short sentences; tables for comparisons, risks and naming.
- Name real files, modules, commands and settings, and verify each exists (or is marked as new).
- Dates are absolute (`2026-12-05`), never "today" or "last week".
- Link files to each other with relative links.
- No secrets, personal data, sensitive values or machine paths.
