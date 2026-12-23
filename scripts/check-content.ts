// Stops a build when a record breaks a rule. Run by `npm run build`, or alone: npm run check:content

import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { buildings } from "../src/city/data/buildings/index.ts";
import { city } from "../src/city/data/city.ts";
import { districts } from "../src/city/data/districts.ts";
import { assets } from "../src/content/assets.ts";
import { career } from "../src/content/career.ts";
import { exhibitTexts } from "../src/content/exhibits/index.ts";
import { fields } from "../src/content/fields.ts";
import { lines } from "../src/content/lines/index.ts";
import { mediaFiles, mediaSlots } from "../src/content/media.ts";
import { profile } from "../src/content/profile.ts";
import { projects } from "../src/content/projects/index.ts";
import { skills } from "../src/content/skills.ts";
import { findCityProblems } from "./lib/city-rules.ts";
import { findContentProblems } from "./lib/content-rules.ts";

const root = join(import.meta.dirname, "..");

const publicFiles = (folder: string) => {
  const path = join(root, "public", folder);
  if (!existsSync(path)) return [];
  return readdirSync(path, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(join(root, "public").length + 1))
    .map((file) => file.replaceAll("\\", "/"));
};

const problems = findContentProblems(
  { projects, fields, skills, career, profile, assets, mediaSlots, mediaFiles },
  { assets: publicFiles("assets"), media: publicFiles("media") },
);

problems.push(
  ...findCityProblems({
    city,
    districts,
    buildings,
    lines,
    exhibitTexts,
    projects,
    skills,
    mediaSlots,
  }),
);

// Something in a file that nobody added to the list would be missing without a word.
async function filesOf(folder: string) {
  const files = readdirSync(join(root, "src", folder)).filter((name) => name !== "index.ts");
  return Promise.all(
    files.map(async (file) => ({
      file: `${folder}/${file}`,
      name: file.replace(/\.ts$/, ""),
      values: Object.values((await import(`../src/${folder}/${file}`)) as object) as unknown[],
    })),
  );
}
for (const { file, values } of await filesOf("content/projects")) {
  for (const record of values.flat() as typeof projects) {
    if (!projects.includes(record)) problems.push(`${file}: "${record.id}" is not in index.ts`);
  }
}
for (const { file, name, values } of await filesOf("city/data/buildings")) {
  for (const building of values as typeof buildings) {
    if (!buildings.includes(building)) problems.push(`${file}: is not in index.ts`);
    if (building.id !== name) problems.push(`${file}: holds building ${building.id}`);
  }
}
for (const [folder, all] of [
  ["content/lines", lines],
  ["content/exhibits", exhibitTexts],
] as const) {
  for (const { file, name, values } of await filesOf(folder)) {
    for (const id of values.flatMap((texts) => Object.keys(texts as object))) {
      if (!id.startsWith(`${name}.`)) problems.push(`${file}: "${id}" belongs in another file`);
      if (!(id in all)) problems.push(`${file}: "${id}" is not in index.ts`);
    }
  }
}

if (problems.length) {
  console.error(`The content has ${problems.length} problem(s):\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
const floors = buildings.flatMap((building) => building.floors);
const written = Object.values(lines).filter((line) => line !== null).length;
const limited = projects.filter(({ visibility }) => visibility === "limited").length;
console.log(
  `Content is correct: ${projects.length} projects (${limited} limited), ${skills.length} skills, ${mediaSlots.length} media places (${Object.keys(mediaFiles).length} filled).\n` +
    `The city is correct: ${buildings.length} buildings (${buildings.filter(({ open }) => open).length} open), ${floors.length} floors, ${floors.flatMap(({ rooms }) => rooms).length} rooms, ${Object.keys(lines).length} robot lines (${written} written).`,
);
