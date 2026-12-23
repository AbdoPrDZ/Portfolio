import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { mediaSlots } from "@/content/media";

it("has the same places as the list in media/README.md", () => {
  const readme = readFileSync("media/README.md", "utf8");
  const listed = readme.split(/\r?\n/).flatMap((line) => {
    if (!/^\| [12] \|/.test(line)) return [];
    const [, , folder = "", names = "", , kind = ""] = line.split("|").map((cell) => cell.trim());
    return [...names.matchAll(/`([^`]+)`/g)].map(
      ([, name]) => `${folder.replaceAll("`", "")}/${name} ${kind.toLowerCase()}`,
    );
  });
  expect(listed.sort()).toEqual(mediaSlots.map(({ id, kind }) => `${id} ${kind}`).sort());
});
