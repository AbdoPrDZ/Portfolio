# Progress File

`.agents/plans.progress/<NAME>.progress.md`: the status. The only place a tick, a phase status, a date or a test result is written. It changes every time work is done.

## What belongs here

- A summary table: every phase with status, start and finish dates.
- Per phase: one checkbox per plan task and test, and dated notes.
- Results: test counts, baselines, comparisons, measurements.
- Surprises: anything that behaved differently from what the plan expected.
- The decisions and deviations log.
- What waits on the user.

## What does not

- Design reasoning (blueprint) or the description of the work (plan). A note says what happened and why it matters, in a line or two.
- Secrets, tokens, sensitive values, personal data, machine paths.

## Template

```markdown
# Progress: <short title>

Plan: [`../plans/<NAME>.md`](../plans/<NAME>.md).
Design: [`../blueprints/<NAME>.md`](../blueprints/<NAME>.md).

Tick a box when the task is done **and** its tests pass. Status per phase:
`not started` · `in progress` · `blocked` · `done`.

## Summary

| # | Phase | Status | Started | Finished |
|---|---|---|---|---|
| 1 | <title> | not started | | |
| 2 | <title> | not started | | |

## Phase 1: <title>

- [ ] Task (same words as the plan)
- [ ] Task
- [ ] Tests

### Phase 1 notes

- <YYYY-MM-DD>: <tests run> 12/12 (3 new: ...). <surprise or result>.

## Phase 2: <title>

...

## Decisions and deviations log

| Date | Phase | Change | Reason |
|---|---|---|---|

## Waiting on the user

- <What, and what it unblocks>.

## Notes
```

## Rules

- **Boxes mirror the plan.** One box per plan task and per test step, same words. A task added to the plan gets a box here; a task dropped from the plan is struck through or removed with a log row.
- **Tick** only when the task is done **and** its tests pass. A box that cannot be finished yet stays unticked with the reason in brackets: `- [ ] live check (needs <what>)`.
- **Status** per phase: `not started` · `in progress` · `blocked` · `done`. A short qualifier is allowed: `in progress (waiting on the user)`. Set the start date when work begins and the finish date when it is `done`.
- **Notes** start with the date. Record test counts as `passed/total`, with what is new; record commands run and their outcome; record anything the plan did not expect.
- **Decisions and deviations log**: one row per change to the plan or the design made while working ([changes.md](./changes.md)). The phase column may be `after` for changes made once the trio is closed.
- **Waiting on the user**: actions only the user can take (approvals, manual setup, browser checks, rebuilds). Remove an item once it is done, with a dated note where it happened.
- A closed trio carries a bold line under the title: `**Closed (<date>): done.**` or `**Closed (<date>): superseded.** <by what, what is void>`.
