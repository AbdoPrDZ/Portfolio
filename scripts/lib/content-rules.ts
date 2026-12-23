import type { ZodType } from "zod";
import {
  assetSchema,
  careerEntrySchema,
  fieldSchema,
  mediaFilesSchema,
  mediaSlotSchema,
  profileSchema,
  projectSchema,
  skillSchema,
  type MediaFile,
} from "../../src/content/schema.ts";

/** Records as they are before the check, so nothing here may trust their shape. */
export type Content = {
  projects: { id: string; visibility?: string; field?: string; maturity?: string }[];
  fields: { id: string }[];
  skills: { name: string; evidence: string[] }[];
  career: { id: string }[];
  profile: object;
  assets: { file: string }[];
  mediaSlots: { id: string; record: string }[];
  mediaFiles: Partial<Record<string, MediaFile>>;
};

/** Paths inside `public/`, with `/` between the parts. */
export type PublicFiles = { assets: string[]; media: string[] };

/** Traces of the knowledge folder. Sources can name private repositories, so they are never shipped. */
const SOURCE = /\bCV-[A-D]\b|\.agents\b|\bprivate\/|\bknowledge\/|\bmedia\/inbox\b/;

function* strings(value: unknown): Generator<string> {
  if (typeof value === "string") yield value;
  else if (value && typeof value === "object")
    for (const inner of Object.values(value)) yield* strings(inner);
}

/** What is wrong with the shape of one record, and any source it gives away. */
export function recordProblems(schema: ZodType, value: unknown, name: string): string[] {
  const problems = (schema.safeParse(value).error?.issues ?? []).map(
    (issue) => `${name}: ${[...issue.path, issue.message].join(" > ")}`,
  );
  for (const found of strings(value)) {
    if (SOURCE.test(found)) problems.push(`${name}: "${found}" names a source`);
  }
  return problems;
}

export function repeated(values: string[]) {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))];
}

/** Everything that must stop a build, in words a person can act on. */
export function findContentProblems(content: Content, files: PublicFiles): string[] {
  const problems: string[] = [];

  const check = (schema: ZodType, value: unknown, name: string) =>
    problems.push(...recordProblems(schema, value, name));

  for (const project of content.projects) check(projectSchema, project, `project ${project.id}`);
  for (const field of content.fields) check(fieldSchema, field, `field ${field.id}`);
  for (const skill of content.skills) check(skillSchema, skill, `skill ${skill.name}`);
  for (const entry of content.career) check(careerEntrySchema, entry, `career ${entry.id}`);
  for (const slot of content.mediaSlots) check(mediaSlotSchema, slot, `media ${slot.id}`);
  for (const asset of content.assets) check(assetSchema, asset, `asset ${asset.file}`);
  check(profileSchema, content.profile, "profile");
  check(mediaFilesSchema, content.mediaFiles, "media files");

  const lists: Record<string, string[]> = {
    project: content.projects.map(({ id }) => id),
    skill: content.skills.map(({ name }) => name),
    career: content.career.map(({ id }) => id),
    media: content.mediaSlots.map(({ id }) => id),
  };
  for (const [kind, ids] of Object.entries(lists)) {
    for (const id of repeated(ids)) problems.push(`${kind} ${id}: exists twice`);
  }

  for (const { id, field, maturity } of content.projects) {
    if (field === "learning" && maturity !== "learning project") {
      problems.push(`project ${id}: coursework must be labelled "learning project"`);
    }
  }

  const shown = new Set(
    content.projects.filter(({ visibility }) => visibility === "show").map(({ id }) => id),
  );
  for (const skill of content.skills) {
    for (const id of skill.evidence) {
      if (!shown.has(id)) {
        problems.push(`skill ${skill.name}: "${id}" is not a project shown in full`);
      }
    }
  }
  for (const slot of content.mediaSlots) {
    if (!shown.has(slot.record)) {
      problems.push(`media ${slot.id}: "${slot.record}" is not a project shown in full`);
    }
  }

  const slots = new Set(content.mediaSlots.map(({ id }) => id));
  const published = new Set<string>();
  for (const [id, file] of Object.entries(content.mediaFiles)) {
    if (!slots.has(id)) problems.push(`media files: "${id}" has no slot`);
    for (const size of file?.sizes ?? []) published.add(size.file);
  }
  for (const file of published) {
    if (!files.media.includes(file)) problems.push(`media files: public/${file} is missing`);
  }
  for (const file of files.media) {
    if (!published.has(file)) problems.push(`public/${file}: was never approved`);
  }

  const recorded = new Set(content.assets.map(({ file }) => file));
  for (const file of files.assets) {
    if (!recorded.has(file)) problems.push(`public/${file}: has no source and licence`);
  }

  return problems;
}
