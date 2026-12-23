# Context Structure

Which files this folder may hold, and what belongs in each. Changes only when the organization changes.

## Files

| File | Holds | Does not hold |
|---|---|---|
| `README.md` | Entry point and navigation | Details of any subject |
| `config.md` | Update mode, detail level, scope | Project knowledge |
| `structure.md` | This specification | Project knowledge |
| `architecture.md` | Layers, who may depend on whom, data flow, stack with the reasons for unusual versions | Building descriptions, robot behaviour |
| `conventions.md` | Rules for code, data, tests, assets, and commands | Architecture |
| `domains/` | One file per important subject: purpose, rules, relations, traps | Lists of files, classes or fields |

## Never in this folder

- Facts about the owner or their projects: `.agents/knowledge/`.
- The list of buildings, floors and exhibits: the City Book, later the city data.
- Reasons and alternatives behind decisions: the blueprint. Link to it.
- Status, dates of work, test results: the progress file. What changed in a version: `CHANGELOG.md`.
- Contact details, client names, hidden project names, secrets, machine paths.

## Files that do not exist yet

| File | Create it when |
|---|---|
| `performance.md` | The rules about drawing and measuring outgrow `architecture.md`, "How it is drawn" |
| `art-direction.md` | The owner has approved the finished place (phase 19). Short rules, with a link to the art guide |
| `infrastructure.md` | Hosting is chosen (phase 29) |
| A new file in `domains/` | A subject has its own rules that several phases depend on. Never one per building |

## Detail levels

| Level | Files |
|---|---|
| minimal | `README.md`, `config.md`, `structure.md`, `architecture.md` |
| standard (used) | The above, `conventions.md` and `domains/` |
| detailed | The above, plus `decisions.md` and `workflows.md` |

## Domain files

Each one starts with a `Status:` line (`planned`, `partly built`, `built`), then: purpose, rules, how it connects to the
rest, traps. When a phase builds a domain, the file is checked against the code and its status changed.
