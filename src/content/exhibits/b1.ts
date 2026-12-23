import type { ExhibitTexts } from "../schema.ts";

export const b1: ExhibitTexts = {
  "b1.0.reception.company": {
    title: "A company in miniature",
    text: "Sell one item. Stock, invoice and accounts move together, and nobody types anything twice.",
    show: {
      type: "flow-line",
      travels: "One sale",
      stations: [
        {
          title: "Sale",
          text: "Somebody buys one item. This is the only step that a person types in.",
        },
        { title: "Stock", text: "One item less on the shelf. The warehouse sees it at once." },
        {
          title: "Invoice",
          text: "The invoice is made from the sale: same customer, same item, same price.",
        },
        { title: "Accounts", text: "The income is booked, and every report already counts it." },
      ],
    },
  },
  "b1.1.odoo.versions": {
    title: "Odoo, versions 8 to 18",
    text: "What a developer meets from the oldest to the newest. As a freelancer, AbdoPrDZ delivered more than 20 solutions across these versions.",
    show: {
      type: "timeline",
      points: [
        {
          when: "Version 8",
          title: "The old name",
          text: "The server program is still called openerp-server, from the time before the name Odoo.",
        },
        {
          when: "Version 9",
          title: "Two editions",
          text: "From here on there is Community, free for everybody, and Enterprise, for customers.",
        },
        {
          when: "Version 10",
          title: "The new name",
          text: "The program becomes odoo-bin, and the folder openerp becomes odoo. Old modules have to follow.",
        },
        {
          when: "Version 11",
          title: "Python 3",
          text: "The server now runs on Python 3. Code written for Python 2 has to be adapted.",
        },
        {
          when: "Version 14",
          title: "OWL",
          text: "A new JavaScript library, OWL, comes to the web client. AbdoPrDZ’s first AI assistant is for this version.",
        },
        {
          when: "Version 18",
          title: "AI and spreadsheets",
          text: "AbdoPrDZ’s Odoo AI Spreadsheet Analytics is made for this version. You find it in the Data Management Center.",
        },
      ],
    },
  },
  "b1.1.odoo.command-line": {
    title: "odoo-command_line",
    text: "A command line inside Odoo, for the people who develop it.",
    show: {
      type: "story-wall",
      panels: [
        {
          title: "Side by side",
          text: "Several command lines are open at the same time, in the browser.",
        },
        {
          title: "Nothing twice",
          text: "It keeps the history of commands, ready to be used again.",
        },
        {
          title: "At home in the project",
          text: "The base path and the environment variables can be set.",
        },
      ],
    },
  },
  "b1.2.idea.layers": {
    title: "The layers of J-ERP",
    text: "Choose a layer to see what it does, and what passes between them.",
    show: {
      type: "layer-model",
      passes: { up: "Records", down: "Questions" },
      layers: [
        { title: "PostgreSQL", text: "One server holds many databases. Each has its own modules." },
        {
          title: "Models",
          text: "Python describes the data: relations, computed fields, and who may see what.",
        },
        { title: "Modules", text: "A module brings its models, its menus and its pages together." },
        {
          title: "One address",
          text: "Every page reaches every model in the same way. No controller for each screen.",
        },
        { title: "Pages", text: "Put together from parts such as page, table and form." },
      ],
    },
  },
  "b1.2.install.module": {
    title: "A module arrives",
    text: "Install a real J-ERP module into an empty database, and watch the wall. Then let a step fail.",
    show: {
      type: "module-install",
      core: {
        tables: ["sys_module", "sys_contact", "sys_country", "sys_state"],
        menus: [
          { title: "Home", place: 1 },
          { title: "Contacts", place: 20 },
          { title: "Configuration", place: 90 },
        ],
      },
      modules: [
        {
          name: "stock",
          text: "Products with their prices.",
          tables: [
            { name: "stock_product", columns: ["name", "image", "standard_price", "price"] },
          ],
          menus: [{ title: "Stock", place: 30, items: ["Products"] }],
          page: { title: "Products", columns: ["Name", "Image"] },
        },
        {
          name: "sale",
          text: "Orders and their lines.",
          needs: [0],
          tables: [
            {
              name: "sale_order",
              columns: ["name", "client_id", "date_order", "state", "amount_total", "note"],
            },
            {
              name: "sale_order_line",
              columns: [
                "order_id",
                "product_id",
                "name",
                "quantity",
                "standard_price",
                "price_unit",
                "subtotal",
                "margin",
              ],
            },
          ],
          menus: [{ title: "Sales", place: 40, items: ["Orders", "Order Lines"] }],
          page: {
            title: "Sales Orders",
            columns: ["Order", "Customer", "Order date", "Status", "Total"],
          },
        },
        {
          name: "sale_margin",
          text: "Adds one field and one column to what “sale” brought.",
          needs: [1],
          adds: { table: "sale_order", column: "margin", heading: "Margin" },
          menus: [{ title: "Quotations", place: 41 }],
        },
        {
          name: "l10n_dz",
          text: "Algeria. Only data, no table of its own.",
          rows: [
            { table: "sys_country", count: 1 },
            { table: "sys_state", count: 69 },
          ],
        },
      ],
    },
  },
  "b1.2.security.permissions": {
    title: "Where do permissions live?",
    text: "A user may see some records and not others. Where should that be decided?",
    show: {
      type: "decision-wall",
      options: [
        {
          title: "On the screens",
          text: "Each page hides what a user may not see. Quick to write, and easy to forget once.",
        },
        {
          title: "In the data layer",
          text: "The models refuse. Whoever asks, and from wherever, gets the same answer.",
        },
      ],
      chosen: 1,
      reason:
        "Groups, record rules and field permissions sit in the ORM, so every path to the data is covered. A model that nobody opened is closed to all but the superuser.",
    },
  },
  "b1.5.practice.areas": {
    title: "The parts of a company",
    text: "AbdoPrDZ has delivered Odoo solutions for all of these. Switch one on to see what it takes care of.",
    show: {
      type: "switchboard",
      choose: "many",
      nothing: "Everything is off. A company can begin with one part and add the others later.",
      options: [
        {
          title: "Accounting",
          result: "Books every invoice and payment, and shows where the money is.",
        },
        {
          title: "Inventory",
          result: "Knows how many of each item there are, and where they lie.",
        },
        {
          title: "Purchasing",
          result: "Orders goods from suppliers. What arrives goes straight into the stock.",
        },
        { title: "HR", result: "Employees, contracts, and days off." },
        {
          title: "Point of sale",
          result: "The till in the shop. Each sale reaches the stock and the accounts.",
        },
        {
          title: "Reporting",
          result: "Answers questions with the numbers that the other parts share.",
        },
        {
          title: "Warehouse work",
          result: "Receiving, moving and picking goods, for the people who do it on their feet.",
        },
      ],
    },
  },
};
