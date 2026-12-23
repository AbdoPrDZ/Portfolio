# blueprint-plan-progress Specification

## Intent

`blueprint-plan-progress` is a `discipline`-class skill (an engineering practice not tied to one stack). It lets AI coding agents design, plan and carry out larger changes across many sessions through three files that share one name: a blueprint (design), a plan (work) and a progress file (status).

This document is the design specification. Operational instructions live in `SKILL.md` and `references/`; they are not duplicated here.

## Why This Skill Exists

Larger changes outlive a session. Without a durable record, the next agent re-asks settled questions, redoes or skips work, reverses user decisions it never saw, and cannot tell a finished phase from an abandoned one. A single long document mixes three things that change at different rates (reasons, steps, status) and rots in all three.

Splitting them gives each file one reason to change:

- the blueprint changes when a **decision** changes;
- the plan changes when the **work** changes;
- the progress file changes **every time work is done**.

## Philosophy

> The blueprint says why, the plan says how, the progress file says where we are.

Consequences:

- Status never leaks into the blueprint or plan; reasoning never leaks into the plan or progress file.
- User decisions are separated from the agent's own design choices, so "ask before changing a decision the user made" has something concrete to check against.
- Every result is dated and recorded where it happened, so a later agent can trust a tick.
- Documents follow the code, not the other way round.

## Source Of Truth

```text
Actual project > progress file > plan > blueprint (for what is built)
User decisions in the blueprint > plan > agent choices (for what should be built)
```

The code, tests and configuration decide what exists. The blueprint's dated user decisions decide what is wanted. When they disagree, the agent finds out which is right, corrects the documents, and logs it; it never changes code to match a stale document, and never reverses a user decision without asking.

## Lifecycle

```text
Propose → Decide → Plan → Execute → Close (done | deferred | superseded)
```

1. **Propose**: blueprint with goal, reasons, options, open questions.
2. **Decide**: the user answers; decisions are dated in the blueprint.
3. **Plan**: phases with files, tasks, tests and a "done when" check; the progress file starts with every box unticked.
4. **Execute**: phase by phase, recording results, deviations and blockers as they happen.
5. **Close**: final checks pass; status lines and summaries reflect the end state. A replaced trio is closed as superseded, not rewritten.

## Format

The templates in `references/` fix one form for new files:

| Point | Form |
|---|---|
| Alternatives heading | `## Alternatives considered` |
| Phase heading | `## Phase N: Title`, same number and title in plan and progress |
| Header links | Plan: `Design:`, `Progress:`; progress file: `Plan:`, `Design:` |
| Progress summary | `## Summary` table with a `#` column |

When a project already has trios in another form, follow the project's form. Existing trios are not rewritten to match; they are corrected only when touched for another reason.

## Trigger Context

Should trigger:

- The user asks for a blueprint, design, plan or roadmap of a feature or larger change.
- Writing a plan from an existing blueprint.
- Continuing, resuming or reporting on work from a plan ("continue NAME", "where are we on NAME").
- Recording progress, test results or a deviation while implementing.
- A decision changes while implementing.
- A new design replaces or reverses an earlier one.
- The commands `/blueprint`, `/plan`, `/plan-continue`, `/plan-status`.

Should not trigger:

- Small, local changes that fit in one session and need no user decisions.
- Bug fixes not covered by an existing plan.
- Project context maintenance (`.agents/context/`): that is `project-context`.
- General documentation, reviews of documents, or one-off task lists.

## Decision Authority

The user owns decisions that shape what is built: scope, user-visible behaviour, data model, security and privacy, destructive steps, compatibility, cost and new dependencies. The agent owns choices inside a task. Questions are batched, self-contained, offered with options and a recommendation, and answers are recorded dated in the blueprint. The split exists so that an agent in a later session can tell which decisions it may revisit and which it must ask about. Rules: `references/questions.md`.

## Commands

The skill exposes four entry points, defined agent-neutrally in `commands/` and wrapped for Claude Code in `.claude/commands/`:

| Command | Lifecycle step |
|---|---|
| `/blueprint` | Propose, Decide |
| `/plan` | Plan |
| `/plan-continue` | Execute |
| `/plan-status` | Report and drift check (read only) |

A wrapper only points to its definition; behaviour changes are made in `commands/`, not in the wrapper.

## Relation To Other Skills

- `project-context` (optional) holds the current, derived knowledge of the system in `.agents/context/`. A trio holds the intent and history of one change. When a phase changes persistent knowledge, the trio's last phase updates the context under that skill's update mode.
- The project's agent instructions (`AGENTS.md`, `CLAUDE.md` or similar) carry a short section on the three folders that points to this skill, so an agent that never loads the skill still knows the system exists and reads the files. The section is added with the first trio (snippet in `references/authoring.md`). The instructions may restate or tighten the rules; the project's rules win where they are stricter.

## Evidence Model

Authoritative sources:

- `SKILL.md`: runtime rules and routing.
- `references/*.md`: templates and procedures (authoring, blueprint, plan, progress, execution, changes, questions).
- `commands/*.md`: the command procedures.
- The target project's code, tests and configuration: authoritative over every trio.

Never written into any of the three files:

- Secrets, credentials, tokens, passwords, keys.
- Personal or customer data; protected or sensitive values (refer to them by id).
- Machine-specific filesystem paths, private URLs.

## Evaluation Gates

Before shipping changes to this skill:

- `SKILL.md` at most ~1K tokens preferred, 2K hard cap; critical rules first.
- Templates in `references/` are not duplicated in `SKILL.md`.
- All internal links resolve.
- Trigger phrasings match between this spec and the frontmatter description.
- An existing finished trio fits the templates without sections left over or missing.
- A fresh agent given only a progress file can find the next unchecked item and its tests.

## Future Extensibility

- Configurable paths and names for the three folders.
- A checker that reports status written outside the progress file, unticked boxes in `done` phases and broken cross-links.
- An index of all trios and their status.

## Known Limitations

- Status lines in blueprints are free text with a bold keyword; tooling cannot read them reliably.
- Drafts and supporting material are inputs, not trios; the skill does not maintain them.

## Maintenance Notes

- Update `SPEC.md` when intent, philosophy, lifecycle or the canonical format change.
- Update `SKILL.md` when runtime rules or routing change.
- Grow `references/` rather than letting `SKILL.md` exceed its cap.
- Keep trigger phrasings in step between this spec and the frontmatter description.
