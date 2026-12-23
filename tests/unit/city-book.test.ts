import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildings } from "@/city/data/buildings";
import { districts } from "@/city/data/districts";
import { exhibitsIn, findBuilding } from "@/city/places";
import type { Building, BuildingId, Floor } from "@/city/schema";
import { lines } from "@/content/lines";
import { projects } from "@/content/projects";

// The City Book and the data describe the same city. Whoever changes one changes the other.

const book = readFileSync(".agents/blueprints/PRS_LAND.city.md", "utf8").replaceAll("\r", "");
const chapters = new Map(
  book
    .split(/\n### (?=[A-Z]\d\. )/)
    .slice(1)
    .map((chapter) => [chapter.slice(0, 2).toLowerCase(), chapter] as const),
);
/** The same words, whatever the line breaks and the kind of apostrophe. */
const plain = (text: string) => text.replace(/\s+/g, " ").replaceAll("’", "'").trim();
const nameOf = (id: string) => {
  const project = projects.find((item) => item.id === id)!;
  return project.visibility === "limited" ? `${project.name} (L)` : project.name;
};
const list = (text: string) => (text === "none" ? [] : text.split(", "));

const typesOf = (rooms: Floor["rooms"]) =>
  [
    ...new Set(
      rooms.flatMap(({ exhibits }) => exhibits.map(({ type }) => type.replaceAll("-", " "))),
    ),
  ].sort();

function read(building: Building) {
  const chapter = chapters.get(building.id)!;
  const rows = chapter.split("\n").flatMap((row) => {
    const cells = row.split("|").map((cell) => cell.trim());
    if (!/^(G|\d|Outside)$/.test(cells[1] ?? "")) return [];
    const types = [...cells.at(-2)!.matchAll(/\*([^*]+)\*/g)].map(([, type]) =>
      type!.replace("Signature: ", "").toLowerCase(),
    );
    return [{ level: cells[1]!, types: types.sort() }];
  });
  const end = plain(chapter.slice(chapter.indexOf("\nHome: ")).split("\n\n")[0]!);
  const [, home = "", seeAlso = "", next = ""] =
    /^Home: (.+)\. See also: (.+)\. Next: (.+)\.$/.exec(end) ?? [];
  return {
    name: chapter.slice(4, chapter.indexOf("\n")).replace(/ \(landmark.*\)$/, ""),
    landmark: /^.+\(landmark/.test(chapter),
    robot: /\*\*Robot: ([A-Za-z]+)/.exec(chapter)?.[1],
    greeting: plain(/\*"([^"]+)"\*/.exec(chapter)?.[1] ?? ""),
    rows,
    home: list(home),
    seeAlso: [...seeAlso.matchAll(/\(([A-Z]\d)\)/g)].map(([, code]) => code!.toLowerCase()),
    next: next.split(", or "),
  };
}

describe("the City Book", () => {
  it("has the same buildings in the same order", () => {
    expect([...chapters.keys()]).toEqual(buildings.map(({ id }) => id));
  });

  it.each(buildings.map((building) => [building.id, building] as const))(
    "describes %s as it is",
    (id, building) => {
      const written = read(building);
      expect(written.name).toBe(building.name);
      expect(written.robot).toBe(building.robot.name);
      expect(written.greeting).toBe(plain(lines[`${id}.greeting`]!));
      expect(written.home).toEqual(building.home.map(nameOf));
      expect(written.seeAlso).toEqual(building.seeAlso);
      expect(written.next).toEqual(building.next.map((next) => findBuilding(next).name));

      const rows = building.floors.flatMap(({ rooms }, level) => {
        const outdoors = rooms.filter(({ type }) => type === "outdoor");
        const inside = rooms.filter(({ type }) => type !== "outdoor");
        return [
          { level: level ? String(level) : "G", types: typesOf(inside) },
          ...(outdoors.length ? [{ level: "Outside", types: typesOf(outdoors) }] : []),
        ];
      });
      expect(written.rows).toEqual(rows);
    },
  );

  it("has the same districts, places and landmarks", () => {
    const rows = [
      ...book.matchAll(/^\| ([A-Z])\. ([^|]+) \| [^|]+ \| (-?\d+), (-?\d+) \| ([^|,]+)/gm),
    ];
    expect(
      rows.map(([, id, name, x, y, landmark]) => [
        id!.toLowerCase(),
        name,
        [Number(x), Number(y)],
        landmark!.trim(),
      ]),
    ).toEqual(
      districts.map(({ id, name, position, landmark }) => [
        id,
        plain(name),
        position,
        findBuilding(landmark).name,
      ]),
    );
    for (const { id, landmark } of districts.filter(({ square }) => square)) {
      for (const building of buildings.filter((item) => item.id[0] === id)) {
        expect(read(building).landmark, building.id).toBe(building.id === landmark);
      }
    }
  });
});

it("shows every picture where media/README.md says", () => {
  const readme = readFileSync("media/README.md", "utf8");
  const promised = readme.split(/\r?\n/).flatMap((line) => {
    if (!/^\| [12] \|/.test(line)) return [];
    const [, , folder = "", names = "", , , where = ""] = line
      .split("|")
      .map((cell) => cell.trim());
    const places = [...where.matchAll(/([A-F]\d), (?:floor (\d)|ground floor)/g)].map(
      ([, code, level]) => `${code!.toLowerCase()}.${level ?? 0}`,
    );
    return [...names.matchAll(/`([^`]+)`/g)].flatMap(([, name]) =>
      places.map((place) => `${folder.replaceAll("`", "")}/${name} in ${place}`),
    );
  });
  const placed = buildings.flatMap((building) =>
    exhibitsIn(building).flatMap(({ level, exhibit }) =>
      (exhibit.media ?? []).map((slot) => `${slot} in ${building.id as BuildingId}.${level}`),
    ),
  );
  expect(placed.sort()).toEqual(promised.sort());
});
