# Subjects

Facts about the subjects that exhibits explain. They are not about the owner: they are here so that every sentence in the city
has a source. Checked on the date in each heading.

## Odoo, versions 8 to 18 (2026-12-22)

What a developer notices from one version to the next. Read from the public code of Odoo (`github.com/odoo/odoo`, one branch
for each version) and its documentation.

| Version | What changed | Source |
|---|---|---|
| 8 | The server is still called `openerp-server` | Branch `8.0` |
| 9 | Two editions: Community, free for everybody, and Enterprise, for customers | Documentation 9.0, "Editions" |
| 10 | The program is called `odoo-bin`, and the folder `openerp` became `odoo` | Branches `9.0` and `10.0` |
| 11 | The server runs on Python 3 | First line of `odoo-bin`, branches `10.0` and `11.0` |
| 14 | The JavaScript library OWL is part of the web client | `addons/web/static/lib`, branches `13.0` and `14.0` |
| 14 | AbdoPrDZ's first AI assistant is a module for this version | [odoo-ai-modules.md](projects/odoo-ai-modules.md) |
| 18 | Odoo AI Spreadsheet Analytics is made for this version | [odoo-ai-modules.md](projects/odoo-ai-modules.md) |

The owner's 20+ solutions "across versions 8 to 18" are one statement of the CVs. Nothing says which solution was for which
version, so no text may connect them.

## Messages in real time (2026-12-22)

The way of an event in the API & Integrations Building.

| Fact | Source |
|---|---|
| Clients connect to named channels, and the application sends events to these channels. The connection stays open, which is better than asking the server again and again | [Laravel documentation, "Broadcasting"](https://laravel.com/docs/12.x/broadcasting) |
| Private channels check who may listen | The same page, "Authorizing Channels" |
| `laravel-echo-server` listens to Redis and sends to the clients with Socket.IO. For private channels it asks the application | [README of laravel-echo-server](https://github.com/tlaverdure/laravel-echo-server) |

## APIs, records and credit limits (2026-12-22)

"What makes a good API", "Plugs and sockets", "One order, typed five times" and "From a pile to a record" are explanations in
general words, not facts about a project. Every number, name and person in the models of these buildings is made up, and the
exhibits say so where somebody could take it for real.
