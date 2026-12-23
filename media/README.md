# Project pictures and recordings

The place for screenshots and short recordings of the projects. **Nothing here is needed to start.** The city is built
with a prepared place for each file, and shows a finished fallback until the file arrives.

## How to add a file

1. Take the picture or recording from the list below, with **demo data only**.
2. Save it in `media/inbox/<project>/`, with the name from the list: `media/inbox/j-erp/modules.png`.
3. Tell the agent, or run `npm run media`. It lists what is in the inbox and what each file still needs.
4. **Look at the picture for private data.** Then publish it, and say in one sentence what it shows, for people who cannot
   see it:

   ```bash
   npm run media -- approve j-erp/modules --alt "A list of eight modules, five of them installed."
   ```

   The command removes hidden file data, makes the web sizes and fills the place. No code changes. If the file in the inbox
   changes later, it has to be approved again. `npm run media -- remove j-erp/modules` takes it off the site.

Recordings cannot be published yet. They need a converter, which is agreed with the owner when the first one arrives.

The inbox is git-ignored: a file is published only after it has been checked.

## Before you capture

- **Demo data only.** No real clients, employees, companies, phone numbers, email addresses, birth dates, addresses,
  prices, keys or server names. A blurred picture is not safe enough: use invented data.
- Hide the browser's address bar, bookmarks, tabs and notifications.
- One subject per picture. English interface, except where the list says Arabic.
- **Pictures:** PNG. Computer screens at least 1600 pixels wide, phone screens at full size.
- **Recordings:** MP4, 10 to 40 seconds, up to 1920 x 1080, no sound needed. Move the mouse slowly.

## List

Priority 1 gives the city the most.

| Priority | Folder | Name | What to show | Kind | Where it appears |
|---|---|---|---|---|---|
| 1 | `j-erp` | `install-module` | Installing a module, then its new menu and page | Recording | B1, floor 2 |
| 1 | `j-erp` | `modules` | The list of modules | Picture | B1, floor 2 |
| 2 | `j-erp` | `form` | A form with its lines, for example a sale | Picture | B1, floor 2 |
| 1 | `otacenter` | `dashboard` | The main page with several demo apps | Picture | A3, floor 1; A2, floor 2 |
| 1 | `otacenter` | `release` | Publishing a version to testers, then to everyone | Recording | A3, floor 1 |
| 2 | `otacenter` | `statistics` | Statistics of one demo app | Picture | A3, floor 1 |
| 1 | `otastore` | `store` | The store on a phone | Picture | A3, floor 2 |
| 2 | `otastore` | `update` | An app receiving an update on a phone | Recording | A3, floor 2 |
| 1 | `localmind` | `session` | A question in the terminal, a tool, the approval, the answer | Recording | C2, floor 1 |
| 2 | `localmind` | `memory` | An answer that uses something from an earlier chat | Picture | C2, floor 2 |
| 1 | `codesecretary` | `timeline` | One day as work sessions | Picture | E3, floor 1; A2, floor 2 |
| 1 | `7isab` | `home` | The first page of the app | Picture | A3, floor 3 |
| 2 | `7isab` | `prayers`, `tasks`, `wallet` | One picture each | Picture | A3, floor 3 |
| 2 | `7isab` | `arabic` | Any page in Arabic | Picture | A3, floor 3 |
| 1 | `stock-management` | `dashboard` | The dashboard with demo products | Picture | A1, floor 1 |
| 2 | `stock-management` | `products`, `orders` | One picture each | Picture | A1, floor 1 |
| 1 | `odoo-ai-spreadsheet` | `ask` | A question that becomes a spreadsheet | Recording | B4, floor 1 |
| 2 | `odoo-ai-spreadsheet` | `result` | The finished spreadsheet | Picture | B4, floor 1 |
| 1 | `odoo-ai-assistant` | `chat` | A conversation inside Odoo | Picture | C1, floor 1 |
| 2 | `wallet-app` | `home` | The first page | Picture | E1, floor 1 |
| 2 | `factory-system-lite` | `home` | The first page | Picture | E1, floor 1 |
| 2 | `digital-clock` | `default`, `hover`, `custom` | The clock, its close button, another font. **Filled** | Picture | E3, ground floor |
| 2 | `beda3a` | `data-model` | The diagram of the data model. **Filled** | Picture | E1, floor 2 |

Limited projects have no place here: only their name and general description are shown.

## Already available

| Project | What exists in its public repository | Use |
|---|---|---|
| Islamic-Chat | 10 pictures and a video (2021) | Not used yet. Pictures 1, 2, 3, 5, 6, 7, 9 and 10, after the browser frame is cut off. The video only after someone has watched it |
| Digital-Clock | 3 pictures | On the site since 2026-12-22 |
| Beda3a | A diagram of the data model | On the site since 2026-12-22 |

## What a visitor sees until a file arrives

A finished panel in the same frame: the project's name or logo, what this part does, and a simple diagram made from known
facts. It carries the *concept* plate. It never says "coming soon", and it never imitates the real interface, because that
would be an invented screenshot. On the normal pages an empty place is simply left out.
