import type { Project } from "../schema.ts";

export const early: Project[] = [
  {
    id: "beda3a",
    name: "Beda3a",
    summary: "A delivery-driver manager for trucks, trips, orders and expenses.",
    field: "early",
    visibility: "show",
    lead: false,
    years: { from: 2023 },
    stack: ["Flutter", "Dart", "SQLite"],
    origin: "own",
    sections: [
      {
        title: "The second version",
        text: "Version 2 stores its data in SQLite and has its own migration layer: tables and columns are described in Dart, and the app creates them.",
      },
    ],
    links: [
      { label: "Beda3a, version 2", url: "https://github.com/AbdoPrDZ/beda3a_v2" },
      { label: "Beda3a, version 1", url: "https://github.com/AbdoPrDZ/Beda3a" },
    ],
    credits: [],
  },
  {
    id: "factory-system-lite",
    name: "Factory-System-Lite",
    summary: "A small factory management app.",
    field: "early",
    visibility: "show",
    lead: false,
    years: { from: 2022 },
    stack: ["Flutter", "GetX", "Firebase"],
    origin: "own",
    sections: [
      {
        title: "Built on an own package",
        text: "It stores its data with storage_database, one of the published packages.",
      },
    ],
    links: [
      {
        label: "Factory-System-Lite on GitHub",
        url: "https://github.com/AbdoPrDZ/Factory-System-Lite",
      },
    ],
    credits: [],
  },
  {
    id: "wallet-app",
    name: "Wallet app",
    summary: "An early wallet app, with its own server.",
    field: "early",
    visibility: "show",
    lead: false,
    years: { from: 2022 },
    stack: ["Flutter", "GetX", "JavaScript"],
    origin: "own",
    sections: [],
    links: [
      { label: "Wallet-App on GitHub", url: "https://github.com/AbdoPrDZ/Wallet-App" },
      { label: "Wallet-App-Server", url: "https://github.com/AbdoPrDZ/Wallet-App-Server" },
    ],
    credits: [],
  },
  {
    id: "islamic-chat",
    name: "Islamic-Chat",
    summary: "An early chat app with groups, notifications and profiles.",
    field: "early",
    visibility: "show",
    lead: false,
    years: { from: 2021 },
    stack: ["Flutter", "Dart"],
    origin: "own",
    sections: [],
    links: [],
    credits: [],
  },
];
