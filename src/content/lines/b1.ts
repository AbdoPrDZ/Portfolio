import type { Lines } from "../schema.ts";

/** What Ledger says. */
export const b1: Lines = {
  "b1.greeting":
    "Welcome to the ERP and Odoo Tower. I’m Ledger. Six floors, one idea: software that runs a whole business. Shall I lead, or would you like to explore while I follow?",
  "b1.again": "Welcome back. The books are balanced and the elevator works. Where do we continue?",

  "b1.0.floor": "Ground floor, reception. Everything here begins with one sale.",
  "b1.0.reception.room":
    "This is a small company in miniature. Sell one item and watch what follows. The stock goes down, an invoice appears, and the accounts change. One action, and nobody types it twice.",
  "b1.0.reception.more":
    "That is the point of an ERP: one system for the whole company, so everybody works with the same numbers. Without it, each department keeps its own list, and the lists slowly stop agreeing. Upstairs you will meet Odoo, which many companies use, and J-ERP, AbdoPrDZ’s own framework.",
  "b1.0.reception.after":
    "One sale, and three departments already know about it. The rest of this tower is that idea, on a larger scale.",

  "b1.1.floor": "First floor, Odoo development.",
  "b1.1.odoo.room":
    "Odoo is business software that a developer adapts to the way a company works. As a freelancer, AbdoPrDZ delivered more than twenty Odoo solutions, across versions 8 to 18. This line shows the versions.",
  "b1.1.odoo.more":
    "There are two smaller things on the wall. The Odoo command line is for the people who develop Odoo: several command lines side by side, with a saved history. The small modules add notifications, search, logging and purchasing.",

  "b1.2.floor": "Second floor, J-ERP. After you.",
  "b1.2.idea.room":
    "This is J-ERP, an open-source ERP framework AbdoPrDZ built. Business software usually needs controllers, screens and migration files for every feature. Here, one module declares all of it. Open the model and look inside.",
  "b1.2.idea.more":
    "At the bottom is PostgreSQL. One server holds many databases, each with its own modules. Above it, models in Python describe the data. On top, a module composes its pages from parts such as tables and forms. And the interface reaches every model through one address, instead of one controller per screen.",
  "b1.2.install.room":
    "Each module brings its own data, menus and pages. Press the button and install one. Watch the wall.",
  "b1.2.install.more":
    "You will not find migration files for the tables here. When a module is installed or updated, J-ERP compares the database with the models and brings it up to date in one transaction. So everything changes, or nothing does.",
  "b1.2.install.after":
    "See? Tables, menu and page arrived together. If the update fails, the database stays as it was.",
  "b1.2.security.room":
    "Where should permissions live? J-ERP keeps them in the data layer. Groups, record rules and field permissions then cover every path to the data, not only the screens.",
  "b1.2.security.more":
    "It is strict on purpose. A model without access lines is open to the superuser only, so a forgotten rule keeps people out instead of letting them in. Sessions are kept on the server, and repeated guesses of a password are slowed down.",

  "b1.3.floor": "Third floor, Odoo Bridge.",
  "b1.3.bridge.room":
    "Odoo Bridge gives mobile apps, web apps and AI agents controlled access to Odoo. Requests arrive on this side, and only some of them may cross. This is a model of the idea, not a look inside.",

  "b1.4.floor": "Fourth floor, ALG-Mart.",
  "b1.4.market.room":
    "ALG-Mart is a marketplace for wholesalers, with an ERP behind it. Follow an order from the market to the ERP. Here too, you see a model of the idea, not the real system.",

  "b1.5.floor": "Top floor. ERP in practice, and the best view in this district.",
  "b1.5.practice.room":
    "Accounting, inventory, purchasing, HR, point of sale, reporting and warehouse work. AbdoPrDZ has delivered Odoo solutions for all of these. Switch one on and see what it takes care of.",
  "b1.5.practice.more":
    "A company does not need everything on the first day. It can begin with one area and add the next one later. Because they share the same data, goods that were bought show up in the stock and in the accounts without being typed again.",
  "b1.5.gallery.room":
    "The viewing gallery. The square is below us, and straight ahead is the street to the plaza. Take your time. The numbers can wait.",

  "b1.stairs": "Stairs? Good choice. The elevator never laughs at my jokes anyway.",
  "b1.goodbye":
    "Thank you for visiting. If you enjoy watching work do itself, go to the Business Automation Center next door. Ask for Relay, and don’t type anything twice in there.",
};
