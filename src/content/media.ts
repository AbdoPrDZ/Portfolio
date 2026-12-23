import files from "./media.files.json" with { type: "json" };
import type { MediaFile, MediaSlot } from "./schema.ts";

type Prepared = [name: string, kind: MediaSlot["kind"], caption: string];

/** `folder` is where the files are, in `media/inbox/` and `public/media/`. */
const slots = (folder: string, record: string, prepared: Prepared[]): MediaSlot[] =>
  prepared.map(([name, kind, caption]) => ({ id: `${folder}/${name}`, record, kind, caption }));

/** Every prepared place, the same list as in `media/README.md`. */
export const mediaSlots: MediaSlot[] = [
  ...slots("j-erp", "j-erp", [
    ["install-module", "recording", "Installing a module adds its menu and its page"],
    ["modules", "picture", "The list of modules"],
    ["form", "picture", "A form with its lines"],
  ]),
  ...slots("otacenter", "otacenter", [
    ["dashboard", "picture", "The main page with several apps"],
    ["release", "recording", "A version goes to testers, then to everyone"],
    ["statistics", "picture", "The statistics of one app"],
  ]),
  ...slots("otastore", "otacenter", [
    ["store", "picture", "OTAStore on a phone"],
    ["update", "recording", "An app receives an update on a phone"],
  ]),
  ...slots("localmind", "localmind", [
    ["session", "recording", "A question, a tool, the approval and the answer"],
    ["memory", "picture", "An answer that uses an earlier chat"],
  ]),
  ...slots("codesecretary", "codesecretary", [["timeline", "picture", "One day as work sessions"]]),
  ...slots("7isab", "7isab", [
    ["home", "picture", "The first page of the app"],
    ["prayers", "picture", "Prayers"],
    ["tasks", "picture", "Tasks"],
    ["wallet", "picture", "The wallet"],
    ["arabic", "picture", "The app in Arabic, from right to left"],
  ]),
  ...slots("stock-management", "stock-management", [
    ["dashboard", "picture", "The dashboard with demo products"],
    ["products", "picture", "Products"],
    ["orders", "picture", "Orders"],
  ]),
  ...slots("odoo-ai-spreadsheet", "odoo-ai-spreadsheet", [
    ["ask", "recording", "A question becomes a spreadsheet"],
    ["result", "picture", "The finished spreadsheet"],
  ]),
  ...slots("odoo-ai-assistant", "odoo-ai-assistant", [
    ["chat", "picture", "A conversation inside Odoo"],
  ]),
  ...slots("wallet-app", "wallet-app", [["home", "picture", "The first page"]]),
  ...slots("factory-system-lite", "factory-system-lite", [["home", "picture", "The first page"]]),
  ...slots("digital-clock", "digital-clock", [
    ["default", "picture", "The clock on a desktop"],
    ["hover", "picture", "Pointing at the clock shows the button that closes it"],
    ["custom", "picture", "Another font, chosen in the settings file"],
  ]),
  ...slots("beda3a", "beda3a", [["data-model", "picture", "The data model of the app"]]),
];

export const mediaFiles: Partial<Record<string, MediaFile>> = files;

/** The slots of a project that have an approved file. */
export const filledMedia = (record: string) =>
  mediaSlots.flatMap((slot) => {
    const file = mediaFiles[slot.id];
    return slot.record === record && file ? [{ ...slot, ...file }] : [];
  });
