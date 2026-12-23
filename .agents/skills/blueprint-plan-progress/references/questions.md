# Asking the User

The agent designs and works; the user decides. These rules say which questions must go to the user, how to ask them, and what the agent settles on its own.

## Must ask

Never decide these alone, in a blueprint or while working:

| Area | Examples |
|---|---|
| Scope | What is in and out; which users, roles or services are affected; a phase dropped or added |
| User-visible behaviour | What a user or operator sees, can do, or can no longer do; default values that change behaviour |
| Data model | New or removed entities, ownership, retention, what is stored and for how long |
| Security and privacy | Who can see or change what; what is logged or stored; secrets handling; fail open or fail closed |
| Irreversible or destructive steps | Data migration, deletion, dropping a column or table, removing a feature |
| Compatibility | Breaking an API, a CLI, a config key, or an upgrade path; a manual step required of operators |
| Cost and dependencies | A new service, library, paid API, or infrastructure change |
| Reversing a decision | Any dated user decision in a blueprint, here or in an earlier trio |
| Conflicts | The request contradicts a project rule, an earlier decision, or the code's behaviour |

## Settle alone (and log)

- Names, file placement and helper structure inside a task.
- The order of tasks inside a phase.
- Anything the code, tests, configuration or project rules already answer: look before asking.
- Style and formatting.

Record these as "choices made while designing" in the blueprint, or as a log row in the progress file when made during work.

## How to ask

- **Batch** the questions of one round: ask them together, numbered, most important first. Prefer at most four or five per round.
- Each question **stands on its own**: what was found, why it matters, the options, and the consequence of each.
- Give a **recommendation** and mark it ("Recommended"). Never present a question without one unless the options are truly equal.
- Offer **concrete options**, not open-ended "what do you want?", while leaving room for another answer.
- Say what is **blocked** until the answer arrives, and continue meanwhile with work the answer cannot change.
- Use the interactive question tool when one is available; otherwise a numbered list in the reply.

Example:

```markdown
1. **Where are uploaded files stored?** Local disk (simple, but lost when the
   container is replaced) or object storage (survives redeploys, adds a
   dependency and a cost). Recommended: object storage.
```

## After the answer

- Write it into the blueprint's "Decided" section under "User decisions, <date>", in the user's terms.
- Remove it from "Open questions"; when none remain write "None. Answered <date>: ...".
- When the answer changes an earlier decision, follow [changes.md](./changes.md).

## When not to ask

- Do not ask for permission to follow an existing plan step or a project rule.
- Do not ask questions whose answer is in the code, the documents or the conversation.
- Do not ask "is the plan ready?" or "should I continue?" in place of finishing a step; ask only about a real decision.
