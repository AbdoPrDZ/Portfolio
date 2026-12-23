# J-ERP

A modular, self-hosted ERP framework where modules own everything: models, schema, menus, pages and views.

| | |
|---|---|
| Field | Enterprise systems |
| Repository | https://github.com/AbdoPrDZ/J-ERP (public, Apache 2.0) |
| Created / last push | 2026-10 / 2026-11-28 |
| Stack | Python 3.15, PostgreSQL 14+, React 19, TypeScript, Tailwind CSS, esbuild, Vite, Docker |
| Publish | yes |
| Source | README, `docker-compose.yml` and file list, 2026-12-22; CV-C, CV-D |

## Problem

Building business software usually means writing controllers, screens and migration files for every feature. J-ERP lets
one module declare all of it, and installs it per database.

## How it works

- **Python ORM over PostgreSQL**, Odoo-style: recordsets, relational fields, computed fields, on-change.
- **Modules per database**: one server, many independent databases, each with its own modules and schema.
- **Schema sync without migration files**: the schema is compared and synchronized in one transaction on install or
  update. Optional versioned scripts transform data in the same transaction.
- **Server-side drafts**: forms edit a draft that survives a reload, then parent and child records commit together.
- **Declarative pages**: views are composed from `Page`, `Table`, `Form` and similar; bundles are built on install.
- **One typed model endpoint** (`POST /api/model/<model>/<func>`) instead of a controller per screen.
- **Security in the ORM**: groups, model access, record rules and field permissions, not only at the API. Server-side
  sessions, PBKDF2 passwords, login throttling. A model with no access lines is reachable by the superuser only.
- **Safe deletion**: a record that others refer to cannot be deleted.
- **Docker setup**: application, PostgreSQL and pgAdmin. The application and pgAdmin wait until PostgreSQL is healthy.
- **Tests**: unit tests, and integration tests against temporary PostgreSQL databases.
- **Translations** stored in the database, with English, French and Arabic.

Modules in the repository: `core`, `stock`, `sale`, `sale_margin`, `l10n_dz` (Algeria), `l10n_us`.

## Installing a module, step by step

Read from the code on 2026-12-22, commit `4910c52` (`jerp/modules/registry.py`, `manager.py`, `menus.py`, and the
`configure.json` and models of each module). The exhibit on floor 2 of the ERP & Odoo Tower follows it.

1. The modules it needs are found, and those that are missing are installed with it, in order.
2. Its pages are built. This happens **before** and outside the transaction.
3. **One transaction** for everything else: tables and columns, the version of each module, the data that a module brings,
   menus, translations, access rules.
4. If one step fails, the whole transaction is undone. The files of the built pages stay, but no menu leads to them.

`core` is always installed first. A server can hold many databases, and each one has its own modules.

| Module | Needs | Tables | Menus | Else |
|---|---|---|---|---|
| `core` | - | `sys_module`, `sys_contact`, `sys_country`, `sys_state` and others | Home, Contacts, Configuration | |
| `stock` | `core` | `stock_product`: name, image, standard_price, price | Stock: Products | Page "Products" |
| `sale` | `core`, `stock` | `sale_order`: name, client_id, date_order, state, amount_total, note. `sale_order_line`: order_id, product_id, name, quantity, standard_price, price_unit, subtotal, margin | Sales: Orders, Order Lines | Page "Sales Orders" with order, customer, order date, status, total |
| `sale_margin` | `sale` | None of its own. Adds `margin` to `sale_order` | Quotations | Adds a "Margin" column to the page "Sales Orders" |
| `l10n_dz` | `core` | None | None | Loads 1 country and 69 wilayas |

Computed fields such as `amount_total` are stored in columns.

## Technical decisions worth explaining

1. Synchronizing the schema transactionally instead of writing migration files.
2. Enforcing permissions inside the ORM, so every path is covered.
3. Keeping form drafts on the server.

## Roadmap (from the README)

Menu and view groups, upload quotas, reporting and export, more demonstration modules.

## Exhibition

- Centrepiece: a 3D model of the layers (browser shell, HTTP, ORM, modules, PostgreSQL). Visitors "install" a module and
  watch its tables, menus and views appear.
- Media available: logos only. Screenshots needed.
