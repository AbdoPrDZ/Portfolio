# Changes, Deviations and Superseding

How decisions move without code, plan and blueprint disagreeing silently.

## Which kind of change is it?

| Change | Who decides | Files touched |
|---|---|---|
| A name, helper structure or other choice inside a task | Agent | Progress log; plan if it named the thing |
| A task is wrong, unnecessary, or needs a different approach | Agent, unless it touches a user decision | Progress log, plan |
| A "choice made while designing" in the blueprint changes | Agent | Progress log, plan, blueprint |
| A dated **user decision** in the blueprint changes | **User**: ask first | Progress log, plan, blueprint |
| The documents describe something the code does not do (drift) | Find out which is right | Whichever is wrong, plus a log row |

## Deviation procedure

When a decision changes while applying a plan:

1. **Log it**: add a row to the progress file's "Decisions and deviations log":

   ```markdown
   | <YYYY-MM-DD> | <phase> | <what changed> | <why: finding, review, user request> |
   ```

2. **Update the plan** so it describes the new approach. Add, change or strike out tasks, and mirror that in the progress boxes.
3. **Update the blueprint** if the design moved: the "Decided" section, the data and interfaces, or a risk. Write the change next to the old text with its date rather than deleting the history when the old decision was the user's.

Do all three before continuing with the work.

## Asking about a user decision

When the work shows a user decision should change:

- stop the affected task;
- tell the user what was found, what the decision says, the options, and your recommendation;
- after the answer, record it in the blueprint as a dated user decision and follow the deviation procedure.

## Code wins

If a document disagrees with the code, check which is right (tests, history, the user). Correct the document and log the correction. Never change code only to match a stale document.

## Superseding an earlier trio

When a new design replaces or reverses part of an earlier one:

1. **New blueprint** states what it replaces in its status block: "Replaces [`OLD.md`](OLD.md) ..." or "Follows [`OLD.md`](OLD.md) ...", and lists any earlier decision it reverses, as a dated user decision.
2. **Old blueprint** gets a note under its title. Do not rewrite its content.

   ```markdown
   > **Partly superseded (<date>)** by [`NEW.md`](NEW.md): <what changed, which
   > decisions below were reversed>.
   ```

   When it is replaced entirely, change its status line instead: `Status: **superseded** (user, <date>) by [`NEW.md`](NEW.md)`; add "and removed" when the code was removed.
3. **Old progress file** gets a row in its log (phase `after` if it was closed), and, when wholly replaced, a closing line under the title: `**Closed (<date>): superseded.** <by what; which open items are void>`.
4. **Old plan** is left as written.
5. Project documentation or context (`.agents/context/`, when it exists) that described the old design is updated, following the project's own rules for when to ask first.

This cross-trio step is the one most often forgotten: do it in the same session as the new blueprint's decision.

## Deferring

When the user pauses a trio: blueprint status `deferred` with who, date and why; the current phase in progress stays as it is with a dated note. Resume through [execution.md](./execution.md).
