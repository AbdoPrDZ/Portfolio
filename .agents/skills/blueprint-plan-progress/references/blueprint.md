# Blueprint

`.agents/blueprints/<NAME>.md`: the design. The *why* and *what*. It changes only when a design decision is made or changed.

## What belongs here

- Goal, reasons, decisions, data model and interfaces, risks, alternatives, open questions, success criteria.
- What exists today, when the change depends on it.

## What does not

- Status beyond the one `Status:` line: no ticks, phase dates, test counts.
- Task lists, file-by-file steps: those are the plan.
- Code listings beyond short interface sketches (routes, payloads, config keys).

## Status line

The block under the title gives the state in bold, plus what the blueprint builds on or replaces, and the "code wins" reminder:

```markdown
Status: **decided, in progress** (see the progress file).
Builds on [`OTHER_NAME.md`](OTHER_NAME.md). Code always wins over this document.
```

Values in use:

| Status | Meaning |
|---|---|
| `proposed, not started` | Open questions remain; nothing is built |
| `decided, not started` | User decisions recorded; plan ready or being written |
| `decided, in progress` | Work under way; the progress file has the detail |
| `done` | Every phase done; the blueprint describes what was built |
| `deferred` (who, date, why) | Paused by the user; keep it as is |
| `partly superseded` / `superseded and removed` (date, by) | See [changes.md](./changes.md) |

Update the line when the state changes; it is the only status the blueprint carries.

## Template

```markdown
# Blueprint: <short title>

Status: **proposed, not started**. Nothing described here is implemented yet.
Builds on [`<OTHER>.md`](<OTHER>.md). Code always wins over this document.

## Goal

What the user or operator can do when this is finished, in a few sentences.

## Why

- The problem today, with the place in the code where it shows.
- What it costs, or what it blocks.

## What exists today

Optional. Only what the design depends on.

## Decided

User decisions, <YYYY-MM-DD>:

1. **<Decision in bold>.** One or two sentences of detail and consequence.
2. ...

Choices made while designing (changeable without asking):

- **<Choice>.** Why this one.

## Data and interfaces

Models, fields, routes with request and response shapes, settings, CLI commands,
UI changes. Use subsections per component when there are several.

## Risks

| Risk | Mitigation |
|---|---|
| ... | ... |

## Alternatives considered

- <Alternative>: why not.

## Out of scope

Optional. What a reader might expect here and will not find.

## Open questions

1. <Question>, with the recommended answer.

(When answered: "None. Answered <date>: ...")

## Success criteria

- Observable checks that say the goal is met.
```

## Rules

- The **Decided** section keeps two lists apart: dated **user decisions** (changed only with the user's approval) and **choices made while designing** (the agent may change them and logs it in the progress file).
- A later decision that changes an earlier one is written next to it with its date, for example "**Superseded <date> (user decision):** ...", so the history stays readable.
- Sections can be added for the subject (Privacy, Threat model, Permissions, Configuration, Measurement); keep Goal, Why, Decided, Risks, Alternatives considered and Open questions in every blueprint.
- No secrets, personal data or sensitive values; refer to them by kind or id.
