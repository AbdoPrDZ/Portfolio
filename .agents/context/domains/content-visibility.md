# Domain: Content and visibility

Status: built (phases 2 and 3).

## Purpose

Everything a visitor can read is true, has a source and is approved by the owner.

## From fact to screen

```text
.agents/knowledge/ -> content record -> normal page, city exhibit and robot line
```

A person or agent writes the record from the knowledge folder. The site never reads the knowledge folder, and sources are
never shipped, because they can name private repositories.

## Rules

- **A missing fact is asked for, never invented.** Conflicts between sources are in
  [`gaps.md`](../../knowledge/gaps.md), with what to use until they are answered.

| Level | What is allowed |
|---|---|
| Show | Everything that has a source |
| Limited | Name, general description, field and maturity. No stack, sections, media, links or internal design |
| Hidden | No record, and no mention of the name anywhere outside the private folder: code, tests, comments, commits, documents |

- The owner's decisions are in the private visibility review. An undecided project counts as hidden until the owner
  answers.
- `.agents/knowledge/private/` is git-ignored and must stay so. It holds contact details, client names, private
  repositories and the review.
- Private repositories are never linked. Clients are never named.
- **The technical details of a limited project are kept in the private folder**, `private/project-details.md`, also when its
  repository is public. Its file in `knowledge/projects/` has the name and the general description.
- ALX work is always labelled as learning projects.
- Code or assets by other people are credited where they are shown.
- **Do not take project lists from the draft in `.agents/pre-bueprints/`.** It is older than the owner's decisions.
- **Project pictures and recordings** go through `media/inbox/`, which is git-ignored, and are looked at before they are
  published. The list is in [`media/README.md`](../../../media/README.md). Limited projects have none.
- **A picture is published by a person who looked at it**, with `npm run media -- approve`. The command writes
  `src/content/media.files.json`, and an empty place stays out of sight.
- **A state that nobody stated is left out**, never guessed. The list is in [`gaps.md`](../../knowledge/gaps.md).
- **An exhibit about a limited project has no text of its own.** It shows the name and the summary of the record, so nothing
  else can slip in.
- Every approved project has exactly one home in the city. Other buildings point to it.

## Traps

- **The build finds a technology in a line about a limited project, but not a description of how it works.** Such lines need
  a person who compares them with the summary.
- Robot lines, image names, alt texts, page metadata and test data are content too.
- **A skill can give a limited project away.** Naming it as the evidence for a technology tells what it is built with.
  `check:content` refuses that, and the skill is then shown without evidence.
- "In brief" on the site does not mean private: some limited projects have public code. Do not call them private.
- A record with a wrong visibility looks correct to `check:content`. Only `check:names` compares it with the review.
- A client whose name is missing in `private/check-names.json` is not found.
- `check:names` reads text, not pictures. Private data inside a picture or recording is found only by looking at it.
- `check:names` needs the private folder, so it runs only on the owner's computer. Do not assume that a hosted build ran
  it.
