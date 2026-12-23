import type { ExhibitTexts } from "../schema.ts";

export const d4: ExhibitTexts = {
  "d4.0.reception.vault": {
    title: "The vault",
    text: "Shelves are tables, drawers are rows, and the labels on them are the columns. Pulling a drawer shows what it holds.",
  },
  "d4.1.postgresql.separation": {
    title: "Two ways to keep data apart",
    text: "J-ERP runs many independent databases on one server. CodeSecretary keeps the rows of all workspaces together and lets each one see only its own.",
  },
  "d4.2.stores.stores": {
    title: "Small and fast stores",
    text: "Not everything needs a big database. storage_database keeps data inside a Flutter app, SQLite serves LocalMind and Beda3a, and Redis passes messages on.",
  },
};
