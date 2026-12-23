import type { Project } from "../schema.ts";

export const enterprise: Project[] = [
  {
    id: "j-erp",
    name: "J-ERP",
    summary:
      "A modular, self-hosted ERP framework. Each module brings its own data, menus and pages, and is installed per database.",
    field: "enterprise",
    visibility: "show",
    lead: true,
    years: { from: 2026 },
    stack: ["Python", "PostgreSQL", "React", "TypeScript", "Tailwind CSS", "Docker"],
    origin: "own",
    sections: [
      {
        title: "The problem",
        text: "Business software usually means writing controllers, screens and migration files for every feature. In J-ERP, one module declares all of it.",
      },
      {
        title: "How it works",
        points: [
          {
            title: "One server, many databases",
            text: "Each database is independent and has its own modules and structure.",
          },
          {
            title: "Models in Python",
            text: "Relations, computed fields and on-change rules sit on top of PostgreSQL.",
          },
          {
            title: "Pages from parts",
            text: "A module composes its pages from parts such as page, table and form. They are built when it is installed.",
          },
          {
            title: "One typed endpoint",
            text: "The interface talks to every model through the same address, instead of one controller per screen.",
          },
          {
            title: "Safe deletion",
            text: "A record that others still refer to cannot be deleted.",
          },
          {
            title: "Three languages",
            text: "Translations are stored in the database, in English, French and Arabic.",
          },
        ],
      },
      {
        title: "Decisions",
        points: [
          {
            title: "No migration files",
            text: "When a module is installed or updated, the database structure is compared with the models and synchronized in one transaction.",
          },
          {
            title: "Permissions in the data layer",
            text: "Groups, record rules and field permissions are enforced by the ORM, so every path to the data is covered. A model without access lines is open to the superuser only.",
          },
          {
            title: "Drafts on the server",
            text: "A form edits a draft that survives a reload. Then the record and its lines are saved together.",
          },
        ],
      },
      {
        title: "What exists today",
        points: [
          {
            text: "Modules for stock, sales and sales margin, with localization for Algeria and the USA.",
          },
          { text: "Unit tests, and integration tests against temporary PostgreSQL databases." },
          { text: "A Docker setup with the application, PostgreSQL and pgAdmin." },
        ],
      },
      {
        title: "What comes next",
        text: "Menu and view groups, upload quotas, reporting and export, and more example modules.",
      },
    ],
    links: [
      {
        label: "J-ERP on GitHub",
        url: "https://github.com/AbdoPrDZ/J-ERP",
        licence: "Apache 2.0",
      },
    ],
    credits: [],
  },
  {
    id: "odoo-bridge",
    name: "Odoo Bridge",
    summary: "A bridge that gives mobile apps, web apps and AI agents controlled access to Odoo.",
    field: "enterprise",
    visibility: "limited",
  },
  {
    id: "alg-mart",
    name: "ALG-Mart",
    summary: "A marketplace for wholesalers, with an ERP behind it.",
    field: "enterprise",
    visibility: "limited",
  },
  {
    id: "odoo-ai-spreadsheet",
    name: "Odoo AI Spreadsheet Analytics",
    summary: "AI inside Odoo 18: ask about business data and get a spreadsheet as the answer.",
    field: "enterprise",
    visibility: "show",
    lead: false,
    years: { from: 2026 },
    stack: ["Odoo 18", "Python", "JavaScript"],
    origin: "own",
    sections: [
      {
        title: "Three modules",
        points: [
          {
            title: "Artificial Intelligence",
            text: "Connects OpenAI, Anthropic, Gemini or a custom provider, runs the tools a model may use, and has a wizard to test them.",
          },
          {
            title: "AI Assistant",
            text: "A chat inside Odoo with history, automatic titles and a tool that finds menus.",
          },
          {
            title: "AI Spreadsheet Analytics",
            text: "Generates spreadsheets and analyses, and controls which users reach which data models.",
          },
        ],
      },
    ],
    links: [
      {
        label: "odoo-ai_spreadsheet_analytics on GitHub",
        url: "https://github.com/AbdoPrDZ/odoo-ai_spreadsheet_analytics",
      },
    ],
    credits: [],
  },
  {
    id: "client-debt-limit",
    name: "Client Debt Limit",
    summary:
      "An Odoo module that calculates credit limits and enforces them per client, company and zone.",
    field: "enterprise",
    visibility: "show",
    lead: false,
    stack: ["Odoo"],
    origin: "own",
    sections: [
      {
        title: "What it does",
        text: "A rule engine works out how much credit a client may use and enforces that limit. The rules can differ for each client, company and zone.",
      },
      {
        title: "The code",
        text: "This was freelance work. It has no public repository.",
      },
    ],
    links: [],
    credits: [],
  },
  {
    id: "ecommerce-bridge",
    name: "E-commerce Bridge",
    summary: "Keeps products, orders and customers the same in Odoo and in a Laravel shop.",
    field: "enterprise",
    visibility: "show",
    lead: false,
    stack: ["Odoo", "Laravel"],
    origin: "own",
    sections: [
      {
        title: "What it does",
        text: "A shop and an ERP both hold products, orders and customers. The bridge keeps the two sides consistent.",
      },
      { title: "The code", text: "It has no public repository." },
    ],
    links: [],
    credits: [],
  },
  {
    id: "odoo-command-line",
    name: "odoo-command_line",
    summary: "A command line inside Odoo, for the people who develop it.",
    field: "enterprise",
    visibility: "show",
    lead: false,
    years: { from: 2025 },
    stack: ["Odoo", "JavaScript"],
    origin: "own",
    sections: [
      {
        title: "What it does",
        points: [
          { text: "Opens several command lines side by side." },
          { text: "Saves the history of commands." },
          { text: "Lets a developer set the base path and the environment variables." },
        ],
      },
    ],
    links: [
      {
        label: "odoo-command_line on GitHub",
        url: "https://github.com/AbdoPrDZ/odoo-command_line",
      },
    ],
    credits: [],
  },
  {
    id: "odoo-ecom",
    name: "Odoo-Ecom",
    summary: "An e-commerce project built on Odoo.",
    field: "enterprise",
    visibility: "limited",
  },
  {
    id: "project-timeline",
    name: "Project Timeline",
    summary: "A project work timeline for Odoo, with a companion app.",
    field: "enterprise",
    visibility: "limited",
  },
  {
    id: "small-odoo-modules",
    name: "Small Odoo modules",
    summary: "Small additions to Odoo: notifications, search, logging and purchasing.",
    field: "enterprise",
    visibility: "limited",
  },
];
