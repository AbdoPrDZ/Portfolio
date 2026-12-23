# Other projects

Publish: **show**, unless a row says **limited** (name and general description only). Owner's review, 2026-12-22.

## Support

| Project | What it is | Note |
|---|---|---|
| [7isab](https://github.com/AbdoPrDZ/7isab) | End-to-end encrypted, offline-first app for prayers, Quran, tasks and wallet. Expo and Laravel. 2026-11 | Show. Technically strong (encryption on the device, sync, three languages). On-device testing is still going on |
| [ai-skills](https://github.com/AbdoPrDZ/ai-skills) | Behaviour rules for AI coding agents: project memory, planning, verification. 2026-08 | This project is planned with one of them |
| [Stock Management System](https://github.com/AbdoPrDZ/StockManager) | Inventory, brands and orders with dashboards. Laravel. 2025-01 | In CV-A, CV-B, CV-C |
| sawa9ly-api | Unofficial Python client and API for a shop with no public API. 2026-09 | **Limited**. Do not link the repository |
| [USSDCommand](https://github.com/AbdoPrDZ/USSDCommand) | Android app that runs USSD commands through a local server. Kotlin. 2025-03 | No README |

## Early work, for the career timeline

| Project | What it is | Media |
|---|---|---|
| [Islamic-Chat](https://github.com/AbdoPrDZ/Islamic-Chat) | Flutter chat app, 2021 | 10 screenshots and a video in the repository. Which ones may be used: [`media/README.md`](../../../media/README.md) |
| [Beda3a](https://github.com/AbdoPrDZ/beda3a_v2) | Delivery-driver manager in Flutter, 2023; version 2 has its own SQLite migration layer | A diagram |
| [Factory-System-Lite](https://github.com/AbdoPrDZ/Factory-System-Lite) | Factory management app in Flutter, 2022 | None |
| RLC circuit tool | Python desktop tool for RLC circuits: graphs and Fresnel diagram. Repository from 2019-12 | **Limited**. None. Good link between electricity and programming. Do not link the repository |
| [Digital-Clock](https://github.com/AbdoPrDZ/Digital-Clock) | Desktop clock overlay in Python and Tkinter, 2025-12 | 3 screenshots in the repository |
| Wallet app: [app](https://github.com/AbdoPrDZ/Wallet-App), [server](https://github.com/AbdoPrDZ/Wallet-App-Server) | Early wallet app in Flutter with GetX, and its server in JavaScript, 2022-05 | None |

## Limited, general description only

| Project | General description |
|---|---|
| Odoo-Ecom | An e-commerce project built on Odoo |
| Project Timeline | A project work timeline for Odoo, with a companion app |
| Small Odoo modules | Small additions to Odoo: notifications, search, logging, purchasing |
| Kaizen Exchange | An exchange app with its own server |
| Service Electronic | A mobile app with its own server |
| Transfer tracking | A backend for tracking transfers |

`odoo-command_line` (show): a command line inside Odoo for development. https://github.com/AbdoPrDZ/odoo-command_line

## More facts, from READMEs and source files

Read 2026-12-22.

- **7isab:** prayer times are calculated on the phone; Quran reader; daily, weekly, monthly or yearly tasks with
  reminders; wallet with several currencies, budgets, savings
  plans, debts and zakat. Arabic, English and French, light and dark. Records are encrypted on the phone
  (XChaCha20-Poly1305) before they are stored or sent. The server keeps encrypted records, ids, types and times only.
  Expo, React Native, TypeScript; Laravel 13, PostgreSQL.
- **ai-skills:** "discipline, not knowledge". Four skills, for any agent that supports the skills format: `project-context`
  keeps a description of the project that is read before work; `blueprint-plan-progress` designs, plans and tracks larger
  changes in three files and asks about important decisions; `odoo-module-manifest` keeps a module's description and
  changelog up to date; `local-mind-project` builds an application on LocalMind without rewriting it. Pr's Land uses the
  first two.
- **Islamic-Chat:** pages for groups, notifications, a profile and settings.
- **Stock Management System:** products, brands, a cart and orders. Laravel 10 and Livewire 3.
- **USSDCommand:** the app runs a small web server on the phone. Commands can also arrive through Redis. The SIM card can be
  chosen.
- **odoo-command_line:** several command lines side by side, a saved history, and settings for paths and environment
  variables.
- **Digital-Clock:** transparent, stays above other windows, moved by dragging. Fonts, colours and sizes are settings.
  Windows, macOS and Linux.
- **Beda3a:** its data model holds drivers, trucks, trips, orders, loads and expenses.
- **Factory-System-Lite:** Flutter, GetX and Firebase, with the owner's `storage_database` package.

Real-time Chat App (Laravel, Flutter, Pusher; encrypted messaging) is described in CV-A. No repository was matched to it.
