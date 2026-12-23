import { describe, expect, it } from "vitest";
import { buildings } from "@/city/data/buildings";
import { city } from "@/city/data/city";
import { districts } from "@/city/data/districts";
import { contentOf } from "@/city/exhibits";
import { exhibitsIn } from "@/city/places";
import type { Building, District } from "@/city/schema";
import type { Lines, MediaSlot, Project, Show } from "@/content/schema";
import { lines } from "@/content/lines";
import { projects } from "@/content/projects";
import { findCityProblems, type CityContent } from "../../scripts/lib/city-rules";

const shown: Project = {
  id: "tower",
  name: "Tower",
  summary: "A tower.",
  field: "enterprise",
  visibility: "show",
  lead: false,
  stack: ["Laravel"],
  origin: "own",
  sections: [],
  links: [],
  credits: [],
};
const limited: Project = {
  id: "bridge",
  name: "Bridge",
  summary: "A bridge between Odoo and a shop.",
  field: "enterprise",
  visibility: "limited",
};

const wall = { id: "wall", type: "story-wall", basis: "real data", about: ["tower"] } as const;
const crossing = {
  id: "crossing",
  type: "checkpoint",
  basis: "concept",
  about: ["bridge"],
} as const;
const room = (id: string, exhibits: unknown[]) => ({ id, name: id, type: "exhibition", exhibits });
const reception = {
  id: "reception",
  name: "Reception",
  type: "reception",
  exhibits: [{ id: "model", type: "object-with-callouts", basis: "concept", about: [] }],
};
const upper = { title: "Work", rooms: [room("work", [wall]), room("crossing", [crossing])] };

const b1 = {
  id: "b1",
  name: "First",
  position: { across: 0, along: 44 },
  faces: "back",
  size: { width: 30, depth: 30 },
  core: "left",
  stairs: 1,
  elevators: 1,
  facade: { style: "plain" },
  robot: { name: "Ada", accent: "#2864f5", voice: { pitch: 1, rate: 1 } },
  floors: [{ title: "Reception", rooms: [reception] }, upper],
  home: ["tower", "bridge"],
  seeAlso: ["b2"],
  next: ["b2"],
  open: false,
};
const b2 = {
  ...b1,
  id: "b2",
  name: "Second",
  position: { across: 33, along: 14 },
  faces: "left",
  size: { width: 22, depth: 18 },
  robot: { name: "Bob", accent: "#ff7a33", voice: { pitch: 1, rate: 1 } },
  floors: [
    { title: "Reception", rooms: [reception] },
    { title: "Work", rooms: [room("work", [wall])] },
  ],
  home: [],
  seeAlso: ["b1"],
  next: ["b1"],
};
const linesOf = (id: string, rooms: string[]): Lines => ({
  [`${id}.greeting`]: "Hello.",
  ...Object.fromEntries(
    ["again", "stairs", "goodbye", "0.floor", "1.floor", "0.reception.room", ...rooms].map(
      (line) => [`${id}.${line}`, null],
    ),
  ),
});
const text = { title: "A title", text: "A text." };

const valid = {
  city,
  districts: [
    {
      id: "b",
      name: "Business",
      position: [190, 0],
      landmark: "b1",
      square: { width: 44, depth: 54 },
    },
  ] as District[],
  buildings: [b1, b2] as unknown as Building[],
  lines: {
    ...linesOf("b1", ["1.work.room", "1.crossing.room"]),
    ...linesOf("b2", ["1.work.room"]),
  },
  exhibitTexts: {
    "b1.0.reception.model": text,
    "b1.1.work.wall": text,
    "b2.0.reception.model": text,
    "b2.1.work.wall": text,
  },
  projects: [shown, limited],
  skills: [{ name: "Linux, Nginx and OpenResty" }],
  mediaSlots: [] as Pick<MediaSlot, "id" | "record">[],
};

const problems = (change: Record<string, unknown> = {}) =>
  findCityProblems({ ...valid, ...change } as CityContent);
/** The same city with something else in the first building. */
const withFirst = (change: object, more: Record<string, unknown> = {}) =>
  problems({ buildings: [{ ...b1, ...change }, b2], ...more });
/** The same city with another exhibit in the room of the limited project, or of the shown one. */
const withExhibit = (place: "work" | "crossing", exhibit: object, more = {}) =>
  withFirst(
    {
      floors: [
        b1.floors[0],
        {
          title: "Work",
          rooms: [
            room("work", [place === "work" ? { ...wall, ...exhibit } : wall]),
            room("crossing", [place === "crossing" ? { ...crossing, ...exhibit } : crossing]),
          ],
        },
      ],
    },
    more,
  );
const without = (texts: object, ...ids: string[]) =>
  Object.fromEntries(Object.entries(texts).filter(([id]) => !ids.includes(id)));
const withLine = (id: string, line: string | null) =>
  problems({ lines: { ...valid.lines, [id]: line } });

describe("city rules", () => {
  it("accepts a correct city", () => {
    expect(problems()).toEqual([]);
  });

  it.each([
    ["no robot", { robot: undefined }, "robot"],
    ["no stairs", { stairs: 0 }, "stairs"],
    ["no elevator", { elevators: 0 }, "elevators"],
    ["one floor only", { floors: [b1.floors[0]] }, "needs an upper floor"],
    [
      "an empty room",
      { floors: [b1.floors[0], { title: "Empty", rooms: [room("work", [])] }] },
      "needs an exhibit",
    ],
    ["nothing to suggest at the exit", { next: [] }, "next"],
    ["an unknown property", { client: "Somebody" }, "client"],
    ["a source in its name", { name: "First, see CV-A" }, "names a source"],
  ])("refuses a building with %s", (_, change, message) => {
    const found = withFirst(change);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("building b1");
    expect(found[0]).toContain(message);
  });

  it("refuses a building without a reception, and a reception upstairs", () => {
    const message = "building b1: needs one reception, on the ground floor";
    const hall = { ...reception, type: "exhibition" };
    expect(withFirst({ floors: [{ title: "Hall", rooms: [hall] }, upper] })).toEqual([message]);
    const high = { title: "Work", rooms: [...upper.rooms, { ...reception, id: "second" }] };
    expect(withFirst({ floors: [b1.floors[0], high] })).toContain(message);
  });

  it("refuses a floor where nothing is shown", () => {
    const view = {
      title: "Roof",
      rooms: [{ id: "roof", name: "Roof", type: "view", exhibits: [] }],
    };
    expect(withFirst({ floors: [...b1.floors, view] })).toContain(
      "building b1: floor 2 has no exhibit",
    );
  });

  it("refuses a project with two homes, without one, and a home that does not show it", () => {
    expect(problems({ buildings: [b1, { ...b2, home: ["tower"] }] })).toContain(
      "project tower: has 2 homes (b1,b2)",
    );
    expect(withFirst({ home: ["tower"] })).toContain("project bridge: has 0 homes");
    expect(
      problems({
        buildings: [
          { ...b1, home: ["tower"] },
          { ...b2, home: ["bridge"] },
        ],
      }),
    ).toContain("building b2: is the home of bridge, but no exhibit shows it");
  });

  it("refuses a way that leads nowhere, to itself or past the home of a project", () => {
    expect(withFirst({ next: ["b3"] })).toEqual(["building b1: leads to b3, which does not exist"]);
    expect(withFirst({ next: ["b1"] })).toEqual(["building b1: leads to itself"]);
    expect(problems({ buildings: [b1, { ...b2, seeAlso: [] }] })).toEqual([
      'building b2: shows tower, so "see also" needs its home, b1',
    ]);
  });

  it("refuses the same building or robot twice", () => {
    expect(problems({ buildings: [b1, { ...b2, robot: b1.robot }] })).toEqual([
      "robot Ada: exists twice",
    ]);
    expect(problems({ buildings: [b1, b2, b2] })).toContain("building b2: exists twice");
  });

  it("refuses unknown records and pictures, and a prepared place that is not used", () => {
    expect(withExhibit("work", { about: ["tower", "castle"] })).toEqual([
      'exhibit b1.1.work.wall: "castle" is not a record',
    ]);
    expect(withExhibit("work", { media: ["tower/top"] })).toEqual([
      'exhibit b1.1.work.wall: "tower/top" is not a prepared place for a picture',
    ]);
    const mediaSlots = [{ id: "tower/top", record: "tower" }];
    expect(problems({ mediaSlots })).toEqual(["media tower/top: has no place in the city"]);
    expect(withExhibit("work", { media: ["tower/top"] }, { mediaSlots })).toEqual([]);
  });

  it.each([
    ["anything but a concept", { basis: "real data" }],
    ["a look at the code", { type: "code-wall" }],
    ["a look inside", { type: "layer-model" }],
    ["a project shown in full beside it", { about: ["bridge", "tower"] }],
  ])("refuses %s for a limited project", (_, change) => {
    const found = withExhibit("crossing", change);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("limited project");
  });

  it("refuses a picture and a text of its own for a limited project", () => {
    const mediaSlots = [{ id: "bridge/plan", record: "bridge" }];
    expect(withExhibit("crossing", { media: ["bridge/plan"] }, { mediaSlots })).toEqual([
      "exhibit b1.1.crossing.crossing: a limited project has no pictures",
    ]);
    const exhibitTexts = { ...valid.exhibitTexts, "b1.1.crossing.crossing": text };
    expect(problems({ exhibitTexts })).toHaveLength(1);
  });

  it("refuses an exhibit without a text", () => {
    const exhibitTexts = without(valid.exhibitTexts, "b1.1.work.wall");
    expect(problems({ exhibitTexts })).toEqual(["exhibit b1.1.work.wall: has no text"]);
  });

  it("needs data that fits its type", () => {
    const withShow = (show: Show) => ({
      ...valid.exhibitTexts,
      "b1.0.reception.model": { title: "Model", text: "A model.", show },
    });
    const callout = { at: [0, 1, 0] as [number, number, number], title: "Top", text: "Is up." };
    const good: Show = { type: "object-with-callouts", object: "blocks", callouts: [callout] };
    expect(problems({ exhibitTexts: withShow(good) })).toEqual([]);
    expect(problems({ exhibitTexts: withShow({ ...good, callouts: [callout, callout] }) })).toEqual(
      ['exhibit b1.0.reception.model: has "Top" twice'],
    );
    const wrong: Show = { type: "story-wall", panels: [{ title: "One", text: "Panel." }] };
    expect(problems({ exhibitTexts: withShow(wrong) })).toEqual([
      "exhibit b1.0.reception.model: is a object-with-callouts, but its data is for a story-wall",
    ]);
  });

  it("refuses a place without a line, and a line without a place", () => {
    const rest = without(valid.lines, "b1.1.work.room", "b1.1.floor");
    expect(problems({ lines: rest }).sort()).toEqual([
      "line b1.1.floor: is missing",
      "line b1.1.work.room: is missing",
    ]);
    expect(withLine("b1.7.floor", "Hello.")).toEqual([
      "line b1.7.floor: belongs to nothing in the city",
    ]);
    expect(withLine("b1.greeting", null)).toEqual(["line b1.greeting: is not written"]);
  });

  it("refuses a line that is too long", () => {
    expect(withLine("b1.greeting", "word ".repeat(45).trim())).toEqual([]);
    expect(withLine("b1.greeting", "word ".repeat(46).trim())).toEqual([
      "line b1.greeting: has 46 words, 45 at most",
    ]);
  });

  it("lets a robot say about a limited project only what is approved", () => {
    expect(withLine("b1.1.crossing.room", "It joins Odoo and a shop.")).toEqual([]);
    for (const term of ["Laravel", "Nginx"]) {
      expect(withLine("b1.1.crossing.room", `It is made with ${term}.`)).toEqual([
        `line b1.1.crossing.room: names ${term} beside a limited project`,
      ]);
    }
    expect(withLine("b1.1.work.room", "It is made with Laravel.")).toEqual([]);
    // The floor line speaks about both rooms, and Laravel is approved for one of them.
    expect(withLine("b1.1.floor", "Laravel, and a bridge.")).toEqual([]);
    expect(withLine("b1.1.crossing.more", "There is more.")).toEqual([
      "line b1.1.crossing.more: belongs to nothing in the city",
    ]);
  });

  it("keeps a building closed until every line is written", () => {
    expect(withFirst({ open: true })).toEqual([
      "building b1: cannot be open: 8 of its lines are not written yet",
    ]);
    const written = Object.fromEntries(
      Object.entries(valid.lines).map(([id, line]) => [id, line ?? "Hello."]),
    );
    expect(withFirst({ open: true }, { lines: written })).toEqual([]);
  });

  it("refuses buildings that stand in each other's way", () => {
    expect(withFirst({ position: { across: 20, along: 30 } })).toEqual(
      expect.arrayContaining(["b1 overlaps b2", "b1 overlaps the square of b"]),
    );
  });
});

describe("the real city", () => {
  it("has the size that was decided", () => {
    const floors = buildings.flatMap((building) => building.floors);
    expect(districts).toHaveLength(7);
    expect(buildings).toHaveLength(24);
    expect(floors).toHaveLength(82);
    expect(floors.flatMap(({ rooms }) => rooms)).toHaveLength(89);
    expect(new Set(buildings.flatMap(({ home }) => home)).size).toBe(39);
    expect(projects).toHaveLength(39);
  });

  it("has all lines of the first two buildings, and a greeting everywhere", () => {
    for (const [id, line] of Object.entries(lines)) {
      if (/^(p1|b1)\.|\.greeting$/.test(id)) expect(line, id).toBeTruthy();
    }
  });

  it("opens a building only when each of its exhibits has something to show", () => {
    const open = buildings.filter((building) => building.open);
    expect(open.length).toBeGreaterThan(0);
    for (const { id, exhibit } of open.flatMap(exhibitsIn)) {
      const { show, limited, type } = contentOf(id, exhibit);
      expect(Boolean(show) || limited || type === "screen", id).toBe(true);
    }
  });
});
