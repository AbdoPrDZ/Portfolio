# Knowledge: Abderrahmane GUERGUER (AbdoPrDZ)

What is known about the owner of this portfolio and their projects. It is the **only source for portfolio content**:
anything shown in Pr's Land comes from here, and anything missing here is asked for, never invented.

Snapshot: 2026-12-22. Sources: four CVs supplied by the owner and the `AbdoPrDZ` GitHub account.

## Files

| File | Holds |
|---|---|
| [profile.md](profile.md) | Identity, experience, education, languages, links, timeline |
| [skills.md](skills.md) | Skills, each tied to the projects that prove it |
| [projects/](projects/) | One file per project worth an exhibition |
| [repositories.md](repositories.md) | Public repositories of the approved projects, grouped by field |
| [subjects.md](subjects.md) | Facts about the subjects that exhibits explain, such as the versions of Odoo, each with a source |
| [gaps.md](gaps.md) | Conflicts between sources, missing evidence, questions for the owner |
| `private/` | Contact details, private-repository facts, the visibility review, and `check-names.json` with the client names that `npm run check:names` looks for. Git-ignored, local only |

## Projects

Weight: **lead** = a full exhibition floor; **support** = a room or shared floor; **early** = a career-timeline item.

| Project | Field | Weight | State |
|---|---|---|---|
| [J-ERP](projects/j-erp.md) | Enterprise systems | lead | Public, usable, active |
| [Odoo Bridge](projects/odoo-bridge.md) | Enterprise systems, integration | lead | Limited: general description only |
| [ALG-Mart](projects/alg-mart.md) | Enterprise systems, commerce | lead | Limited: general description only |
| [Odoo AI modules](projects/odoo-ai-modules.md) | Enterprise systems, AI | support | Public |
| [Odoo mobile apps](projects/odoo-mobile-apps.md) | Mobile, enterprise | support | Limited: general description only |
| [OTACenter](projects/otacenter.md) | Mobile, distribution | lead | Public, released |
| [LocalMind](projects/localmind.md) | AI | lead | Public, command-line version done |
| [Darija-LLM-Lab](projects/darija-llm-lab.md) | AI, machine learning | support | Research; no usable model yet |
| [IT-AI-Agent](projects/it-ai-agent.md) | AI agents | support | Limited: general description only |
| [Face recognition](projects/face-recognition.md) | Computer vision | support | 2019 learning project, adapted code |
| [Autonomous car](projects/autonomous-car.md) | Robotics | lead | 2019, guide and 3D parts public |
| [CodeSecretary](projects/codesecretary.md) | Developer tools | support | Public, in development |
| [Real-time and storage packages](projects/packages.md) | Open source | support | Public; pinned on GitHub |
| [Smart Proxy Pass](projects/smart-proxy-pass.md) | Infrastructure | support | Limited: general description only |
| [ALX learning projects](projects/alx-learning.md) | Learning | support | Learning projects, not production |
| [Other projects](projects/others.md) | Mixed | support / early | Mixed |

## Rules

1. **The owner's visibility review wins** (`private/visibility.md`): show, limited or hide, per project. **An empty
   "Decided" cell means `ask`, whatever the project file says.** Copy each answer into the project file's Publish row,
   because the review itself is git-ignored.
2. **Publish flag.** `yes` = may be shown; `ask` = the owner must approve first; `no` = never shown. No flag means `ask`.
3. **Source.** Every claim names a source. A CV claim is the owner's statement; a repository claim was read from the
   repository (README, manifest or file list). Nothing here was tested by running the software.
4. **"Not found on GitHub" is not "does not exist".** Files are matched by name only.
5. **Maturity is stated honestly.** Work in progress, coursework and adapted code are labelled as such.
6. **Clients, employers' clients and private repositories** are not named outside `private/`. The same goes for the technical
   details of a **limited** project: its file here has the name and the general description, nothing else.
7. When a fact changes, update the file, its source and the snapshot date.
