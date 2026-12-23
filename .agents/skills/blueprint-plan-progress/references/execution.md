# Working From a Plan

How to carry out, record and close a trio.

## Starting or resuming

1. Read the **progress file** first: the summary table, the current phase, "Waiting on the user" and the log.
2. Read the **plan**: the current phase, its tests and "done when", "Every phase", ground rules.
3. Read the **blueprint** sections the phase depends on, and any decision the log says changed.
4. Read the project context and the source the phase touches. Code wins over all three documents.
5. Continue from the **first unchecked item of the current phase**. Do not start a later phase whose dependencies are not `done`.

If the progress file and the code disagree (a box ticked for code that does not exist, or code done but unticked), find out which is right, correct the progress file and add a dated note.

## While working

- Set the phase to `in progress` with the start date when its first task begins.
- After each task: run its tests, tick the box if they pass, add a dated note with the result. Do this as you go, not at the end of the session.
- Run the tests that cover the change, following the project's rules for which tests to run and how.
- Record surprises in the phase notes: anything that behaved differently from the plan, a baseline that moved, an extra fix that was needed.
- A decision changes, or a task turns out wrong or unnecessary: follow [changes.md](./changes.md) before moving on.
- Anything that needs the user (approval, manual setup, a browser check): add it to "Waiting on the user" and say so in the reply.

## Finishing a phase

1. Run the phase's "done when" check and the plan's "Every phase" checks.
2. Record the results in the phase notes with the date.
3. Set the phase to `done` with the finish date only when both pass and every box is ticked (or struck through with a log row).

## Blocked

When a phase cannot go on:

1. Set its status to `blocked`.
2. In its notes write, with the date, what blocks it and what is needed to unblock it.
3. Add the action to "Waiting on the user" if the user must act.
4. Tell the user. Do not work around the block by skipping ahead to a phase that depends on it.

## Closing

When the last phase is `done`:

1. Documentation the project keeps (user docs, changelog, configuration examples) is updated as the plan's last phase says.
2. Project context (`.agents/context/`, when it exists): list the files that change and why, and update them following the project's rules (ask first when those rules say so).
3. Blueprint `Status:` becomes `done` (or keeps `in progress` with what remains, if items wait on the user).
4. Progress file: summary table complete; add `**Closed (<date>): done.**` under the title once nothing waits on the user.

Do not commit, push or tag as part of closing unless the user asks.

## Reporting

When the user asks where things are, answer from the progress file: the summary table, the current phase and its open boxes, and "Waiting on the user". Verify against the code when a claim matters.
