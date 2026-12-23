// Looks for anything private in the built site and in the files that Git would take: npm run check:names
//
// It compares them with the owner's review in `.agents/knowledge/private/`. That folder is never
// committed, so this runs on the owner's computer only, and it fails when the folder is missing.
// No private name may be written in this file or in its tests.

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { profile } from "../src/content/profile.ts";
import { projects } from "../src/content/projects/index.ts";
import {
  findContact,
  findNames,
  linkedRepositories,
  readReview,
  type Blocked,
} from "./lib/names.ts";

/** What the review cannot say by itself. Kept beside it, in `check-names.json`. */
type Extra = {
  /** Names of clients and their companies. */
  clients: string[];
  /** Hidden names that are ordinary words, or the owner's own name. */
  ordinary: string[];
  /** Repositories that may not be linked yet. */
  holdLinks: string[];
  /** The number of each review row that has a record, with the id of that record. */
  rows: Record<string, string>;
};

const root = join(import.meta.dirname, "..");
const privateFolder = join(root, ".agents/knowledge/private");
const problems: string[] = [];

const stop = (message: string): never => {
  console.error(message);
  process.exit(1);
};
const readPrivate = (name: string) => {
  const path = join(privateFolder, name);
  if (!existsSync(path)) {
    stop(
      `Nothing was checked: ${relative(root, path)} is missing. It exists only on the owner's computer.`,
    );
  }
  return readFileSync(path, "utf8");
};
const filesIn = (folder: string) =>
  existsSync(folder)
    ? readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => join(entry.parentPath, entry.name))
    : [];

const review = readReview(readPrivate("visibility.md"));
const extra = JSON.parse(readPrivate("check-names.json")) as Extra;
const contactText = readPrivate("contact.md");
const contact = {
  emails: contactText.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? [],
  phones: contactText.match(/\+\d[\d ]{7,}\d/g) ?? [],
};
const privateRepositories = [...readPrivate("repositories.md").matchAll(/^\| `([^`]+)`/gm)].map(
  ([, name]) => name!,
);
if (
  !review.length ||
  !contact.emails.length ||
  !contact.phones.length ||
  !privateRepositories.length
) {
  stop("Nothing was checked: a private file could not be read as expected.");
}

// 1. Every record has the visibility that the owner decided.
for (const { number, decision } of review) {
  const id = extra.rows[number];
  const record = projects.find((project) => project.id === id);
  const visibility = record?.visibility ?? "hidden";
  if (visibility !== decision) {
    problems.push(
      `review row ${number}: decided "${decision}", but the site has it as "${visibility}"`,
    );
  }
}
for (const { id } of projects) {
  const rows = Object.values(extra.rows).filter((row) => row === id).length;
  if (rows !== 1) problems.push(`record ${id}: has ${rows} rows in the review`);
}

// 2. No private name, contact detail or link.
const ordinary = new Set(extra.ordinary.map((name) => name.toLowerCase()));
const blocked = (what: string, names: string[]): Blocked[] =>
  names.filter((name) => !ordinary.has(name.toLowerCase())).map((name) => ({ what, name }));

const everywhere = [
  ...blocked(
    "a hidden project",
    review
      .filter(({ decision }) => decision === "hidden")
      .flatMap(({ project, repositories }) => [project, ...repositories]),
  ),
  ...blocked("a private repository", privateRepositories),
  ...blocked("a client", extra.clients),
];
const onSite = [
  ...everywhere,
  ...blocked(
    "a repository of a limited project",
    review
      .filter(({ decision }) => decision === "limited")
      .flatMap(({ repositories }) => repositories)
      .filter((name) => name.length > 3),
  ),
];
const shownRepositories = review
  .filter(({ decision }) => decision === "show")
  .flatMap(({ repositories }) => repositories)
  .filter((name) => !privateRepositories.includes(name));
const approved = [...projects.map(({ name }) => name), ...shownRepositories];
const linkable = shownRepositories.filter((name) => !extra.holdLinks.includes(name));

function look(path: string, names: Blocked[], links: boolean) {
  const place = relative(root, path).replaceAll("\\", "/");
  const text = readFileSync(path, "utf8");
  for (const { what, name, count } of findNames(`${place}\n${text}`, names, approved)) {
    problems.push(`${place}: ${what}, "${name}", ${count} time(s)`);
  }
  for (const what of findContact(text, contact)) problems.push(`${place}: ${what}`);
  if (links) {
    for (const name of linkedRepositories(text, profile.handle)) {
      if (!linkable.includes(name))
        problems.push(`${place}: links to "${name}", which is not approved`);
    }
  }
}

if (!existsSync(join(root, ".next/BUILD_ID")))
  stop("Nothing was checked: run `npm run build` first.");
const PICTURES = new Set([
  ".webp",
  ".png",
  ".jpg",
  ".ico",
  ".woff2",
  ".woff",
  ".mp4",
  ".wasm",
  ".glb",
]);
const readable = (path: string) => !PICTURES.has(extname(path));
const site = [
  ...filesIn(join(root, ".next/server/app")).filter((path) => /\.(html|rsc|body|meta)$/.test(path)),
  ...filesIn(join(root, ".next/static")).filter(readable),
  ...filesIn(join(root, "public")).filter(readable),
];
if (!site.some((path) => path.endsWith("portfolio.html")))
  stop("Nothing was checked: /portfolio was not built.");
for (const path of site) look(path, onSite, true);

const tracked = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], { cwd: root })
  .toString()
  .split("\0")
  .filter((file) => file && existsSync(join(root, file)));
for (const file of tracked) {
  if (
    /^(\.agents\/(knowledge\/private|pre-bueprints)|media\/inbox|assets\/download)\//.test(file)
  ) {
    problems.push(`${file}: Git would take a private file`);
  } else if (readable(file)) {
    look(join(root, file), everywhere, false);
  }
}

if (problems.length) stop(`Found ${problems.length} problem(s):\n- ${problems.join("\n- ")}`);
console.log(
  `Nothing private found in ${site.length} files of the site and ${tracked.length} files of the project (${everywhere.length} names).`,
);
