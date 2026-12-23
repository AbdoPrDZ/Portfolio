# CodeSecretary

Automatic time tracking for developers that keeps raw activity private.

| | |
|---|---|
| Field | Developer tools |
| Repository | https://github.com/AbdoPrDZ/CodeSecretary (public, no licence detected) |
| Created / last push | 2026-11 / 2026-11-26 |
| Stack | Rust (agent), Python (ingest and engine), PostgreSQL with row-level security, React and TypeScript, Keycloak |
| Publish | yes, labelled "in development" |
| Source | `AGENTS.md`, architecture notes and CI file, 2026-12-22; CV-C, CV-D |

## How it works

- A local agent collects activity evidence (editor, Git, presence) and masks credentials before anything leaves the
  machine. It never collects file contents, keystrokes, clipboard or screenshots.
- A deterministic engine turns the evidence into work sessions per project. AI never sets a duration.
- Teammates see only the totals a user submits.
- Automatic checks (CI) run on Linux, macOS and Windows.

Planned, not built: browser and shell collectors, raw archive, AI features, Android app.

It reuses an ORM extracted from [J-ERP](j-erp.md).

## Exhibition

Room in the Technical Library or Software district: a day's raw events on one wall become a clean timeline on the other.
