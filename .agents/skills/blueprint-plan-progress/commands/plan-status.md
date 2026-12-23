---
description: Report where one trio stands, or list every trio and its status
argument-hint: [NAME]
---

# /plan-status

Report status following the `blueprint-plan-progress` skill. Read only; change nothing unless the user asks.

Arguments: `$ARGUMENTS` (a trio's `<NAME>`, or empty for all).

## With a NAME

1. Read the progress file; then the plan's current phase.
2. Report: the summary table, the current phase and its open boxes, "Waiting on the user", and the last few log rows.
3. Spot-check the claims that matter against the code (a ticked box whose code is missing, done work left unticked) and report any drift with a proposed correction.

## Without a NAME

List every trio in `.agents/plans.progress/` with: name, blueprint status line, phases done / total, current phase, and whether anything waits on the user. Flag trios with a missing file of the three, broken links between them, status written outside the progress file, or project agent instructions (`AGENTS.md` or equivalent) that do not mention the system.
