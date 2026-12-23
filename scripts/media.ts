// Puts project pictures from the inbox on the site. The list of places is in `media/README.md`.
//
//   npm run media                                          what is in the inbox, and what to do with it
//   npm run media -- approve j-erp/modules --alt "..."     publish a picture that somebody has looked at
//   npm run media -- remove j-erp/modules                  take it off the site again
//
// Approving is by hand on purpose: private data inside a picture is found only by looking at it.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, parse } from "node:path";
import { parseArgs } from "node:util";
import { mediaFiles, mediaSlots } from "../src/content/media.ts";
import type { MediaFile } from "../src/content/schema.ts";
import { makeWebSizes } from "./lib/pictures.ts";

// Another folder can be given, so the tests never touch the real files.
const root = process.env.MEDIA_ROOT ?? join(import.meta.dirname, "..");
const inbox = join(root, "media/inbox");
const list = join(root, "src/content/media.files.json");
const PICTURES = [".png", ".jpg", ".jpeg", ".webp"];

const files: Record<string, MediaFile> = process.env.MEDIA_ROOT
  ? (JSON.parse(readFileSync(list, "utf8")) as Record<string, MediaFile>)
  : ({ ...mediaFiles } as Record<string, MediaFile>);

const stop = (message: string): never => {
  console.error(message);
  process.exit(1);
};
const hash = (data: Buffer) => createHash("sha256").update(data).digest("hex");
const save = () => {
  const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(list, `${JSON.stringify(sorted, null, 2)}\n`);
};
const removePublished = (id: string) => {
  for (const { file } of files[id]?.sizes ?? [])
    rmSync(join(root, "public", file), { force: true });
  delete files[id];
};

type Waiting = { id: string; path: string; extension: string };
const waiting: Waiting[] = existsSync(inbox)
  ? readdirSync(inbox, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .flatMap(({ name: folder }) =>
        readdirSync(join(inbox, folder), { withFileTypes: true })
          .filter((entry) => entry.isFile() && !entry.name.startsWith("."))
          .map(({ name }) => ({
            id: `${folder}/${parse(name).name}`,
            path: join(inbox, folder, name),
            extension: parse(name).ext.toLowerCase(),
          })),
      )
  : [];

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { alt: { type: "string" } },
});
const [command = "list", id = ""] = positionals;
const slot = mediaSlots.find((entry) => entry.id === id);

if (command === "list") {
  for (const { id, path, extension } of waiting) {
    const place = mediaSlots.find((entry) => entry.id === id);
    const published = files[id];
    const state = !place
      ? "is not in the list of media/README.md, so it has no place on the site"
      : place.kind === "recording" || !PICTURES.includes(extension)
        ? "cannot be published yet: recordings need a converter, to be agreed on first"
        : !published
          ? "waits. Look at it, then approve it"
          : published.sha256 === hash(readFileSync(path))
            ? `is on the site since ${published.checked}`
            : "has changed since it was approved. Look at it again, then approve it";
    console.log(`${id}${extension} ${state}`);
  }
  const empty = mediaSlots.length - Object.keys(files).length;
  console.log(
    `${waiting.length} file(s) in the inbox. ${empty} of ${mediaSlots.length} places are empty.`,
  );
} else if (command === "approve") {
  if (!slot)
    stop(`"${id}" is not in the list. Use a name like j-erp/modules from media/README.md.`);
  if (slot!.kind === "recording") stop("Recordings need a converter, which is agreed on first.");
  const alt = values.alt?.trim();
  if (!alt) stop(`Say what the picture shows, for people who cannot see it: --alt "..."`);
  const found = waiting.filter((file) => file.id === id && PICTURES.includes(file.extension));
  if (found.length !== 1)
    stop(`Expected one picture for ${id} in the inbox, found ${found.length}.`);

  const original = readFileSync(found[0]!.path);
  const sizes = await makeWebSizes(original);
  removePublished(id);
  files[id] = {
    sizes: sizes.map(({ width, height }) => ({ file: `media/${id}-${width}.webp`, width, height })),
    alt: alt!,
    checked: new Date().toISOString().slice(0, 10),
    sha256: hash(original),
  };
  for (const { width, data } of sizes) {
    const path = join(root, "public/media", `${id}-${width}.webp`);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data);
  }
  save();
  const kilobytes = Math.round(sizes.at(-1)!.data.length / 1000);
  console.log(
    `${id} is on the site: ${sizes.map(({ width }) => width).join(", ")} pixels wide, ${kilobytes} kB at most.`,
  );
} else if (command === "remove") {
  if (!files[id]) stop(`"${id}" is not on the site.`);
  removePublished(id);
  save();
  console.log(`${id} was removed from the site. The file in the inbox is still there.`);
} else {
  stop(
    `Unknown command "${command}". Use: npm run media, npm run media -- approve <id> --alt "...", or npm run media -- remove <id>.`,
  );
}
