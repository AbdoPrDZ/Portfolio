import {
  buildingSchema,
  citySchema,
  districtSchema,
  RECORD_LISTS,
  type Building,
  type City,
  type District,
  type Exhibit,
  type ExhibitType,
} from "../../src/city/schema.ts";
import { findGroundProblems } from "../../src/city/plan.ts";
import { exhibitId, floorId, roomId } from "../../src/city/places.ts";
import {
  exhibitTextSchema,
  LINE_WORDS,
  lineSchema,
  type ExhibitTexts,
  type LineKind,
  type Lines,
  type MediaSlot,
  type Project,
  type Show,
  type Skill,
} from "../../src/content/schema.ts";
import { recordProblems, repeated } from "./content-rules.ts";

export type CityContent = {
  city: City;
  districts: District[];
  buildings: Building[];
  lines: Lines;
  exhibitTexts: ExhibitTexts;
  projects: Project[];
  skills: Pick<Skill, "name">[];
  mediaSlots: Pick<MediaSlot, "id" | "record">[];
};

/** These would show how something works or looks, and that is not told about a limited project. */
const TOO_MUCH: ExhibitType[] = ["screen", "layer-model", "decision-wall", "code-wall"];

/** Lines without a place, and lines that a place may have. The rest is needed. */
const BUILDING_KINDS: LineKind[] = ["greeting", "again", "stairs", "goodbye"];
const EXTRA_KINDS: LineKind[] = ["more", "after"];

/** Names of technologies, from the projects shown in full and from the skills. */
function technologies(projects: Project[], skills: CityContent["skills"]) {
  const stacks = projects.flatMap((project) => ("stack" in project ? project.stack : []));
  const named = skills.flatMap(({ name }) => name.split(/, | and | with |[()/]/));
  return [...new Set([...stacks, ...named])]
    .map((name) => name.trim())
    .filter((name) => /^[A-Z]/.test(name) && name.length > 1);
}

const mentions = (text: string, name: string) =>
  new RegExp(`(?<![A-Za-z0-9])${name.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&")}(?![A-Za-z0-9])`).test(
    text,
  );

/** What a schema cannot see: whether the data of an exhibit fits its type, its pictures and itself. */
function showProblems(exhibit: Exhibit, show: Show): string[] {
  if (show.type !== exhibit.type)
    return [`is a ${exhibit.type}, but its data is for a ${show.type}`];
  const found: string[] = [];
  const twice = (titles: string[]) => {
    for (const title of repeated(titles)) found.push(`has "${title}" twice`);
  };
  switch (show.type) {
    case "story-wall":
      twice(show.panels.map(({ title }) => title));
      break;
    case "screen":
      twice(show.views.map(({ title }) => title));
      if (exhibit.media?.length !== show.views.length) {
        found.push(
          `has ${show.views.length} views for ${exhibit.media?.length} places for pictures`,
        );
      }
      break;
    case "object-with-callouts":
      twice(show.callouts.map(({ title }) => title));
      break;
    case "layer-model":
      twice(show.layers.map(({ title }) => title));
      break;
    case "flow-line":
      twice(show.stations.map(({ title }) => title));
      break;
    case "switchboard":
      twice(show.options.map(({ title }) => title));
      show.options.forEach(({ title, needs = [] }, i) => {
        // Only earlier ones, so nothing can wait for itself in a circle.
        if (needs.some((n) => n >= i)) found.push(`"${title}" needs an option that comes after it`);
      });
      break;
    case "checkpoint": {
      const { limits = [], requests, rules } = show;
      twice(requests.map(({ title }) => title));
      if (limits.length + rules.length > 4) found.push("has more than four limits and rules");
      for (const { title, values, start } of limits) {
        if (start >= values.length)
          found.push(`limit "${title}" starts with a value it does not have`);
      }
      for (const { title, amounts } of requests) {
        if (amounts && amounts.length !== limits.length) {
          found.push(
            `request "${title}" has ${amounts.length} amounts for ${limits.length} limits`,
          );
        }
      }
      break;
    }
    case "comparison":
      twice(show.sides.map(({ title }) => title));
      break;
    case "timeline":
      twice(show.points.map(({ when, title }) => `${when} ${title}`));
      break;
    case "decision-wall":
      twice(show.options.map(({ title }) => title));
      if (show.chosen >= show.options.length) found.push("chose an option that it does not have");
      break;
    case "code-wall":
      twice(show.samples.map(({ title }) => title));
      for (const { title, code, marks } of show.samples) {
        if (marks.some((mark) => mark > code.split("\n").length)) {
          found.push(`"${title}" marks a line that it does not have`);
        }
      }
      break;
    case "module-install": {
      const { core, modules } = show;
      twice(modules.map(({ name }) => name));
      const tables = modules.flatMap((module) => module.tables?.map(({ name }) => name) ?? []);
      twice([...core.tables, ...tables]);
      if (tables.length > 3) found.push("has more than three tables, and the wall has no room");
      modules.forEach(({ name, needs = [], adds, rows = [] }, i) => {
        if (needs.some((n) => n >= i)) found.push(`"${name}" needs a module that comes after it`);
        const reachable = needs.flatMap(
          (n) => modules[n]?.tables?.map((table) => table.name) ?? [],
        );
        if (adds && !reachable.includes(adds.table)) {
          found.push(`"${name}" adds to ${adds.table}, which no module that it needs has`);
        }
        for (const { table } of rows) {
          if (!core.tables.includes(table))
            found.push(`"${name}" fills ${table}, which is missing`);
        }
      });
    }
  }
  return found;
}

/** Everything in the city that must stop a build, in words a person can act on. */
export function findCityProblems(content: CityContent): string[] {
  const { city, districts, buildings, lines, exhibitTexts, projects, mediaSlots } = content;

  // The rest reads the data, so it needs data of the right shape first.
  const shape = [
    ...recordProblems(citySchema, city, "city"),
    ...districts.flatMap((item) => recordProblems(districtSchema, item, `district ${item.id}`)),
    ...buildings.flatMap((item) => recordProblems(buildingSchema, item, `building ${item.id}`)),
    ...Object.entries(lines).flatMap(([id, line]) =>
      recordProblems(lineSchema, line, `line ${id}`),
    ),
    ...Object.entries(exhibitTexts).flatMap(([id, item]) =>
      recordProblems(exhibitTextSchema, item, `exhibit ${id}`),
    ),
  ];
  if (shape.length) return shape;

  const problems: string[] = [];
  const project = new Map(projects.map((item) => [item.id, item]));
  const slots = new Map(mediaSlots.map(({ id, record }) => [id, record]));
  const known = new Set(buildings.map(({ id }) => id));
  const terms = technologies(projects, content.skills);

  const unique: Record<string, string[]> = {
    district: districts.map(({ id }) => id),
    building: buildings.map(({ id }) => id),
    robot: buildings.map(({ robot }) => robot.name),
  };
  for (const [kind, ids] of Object.entries(unique)) {
    for (const id of repeated(ids)) problems.push(`${kind} ${id}: exists twice`);
  }

  for (const { id, landmark } of districts) {
    if (landmark[0] !== id || !known.has(landmark)) {
      problems.push(`district ${id}: its landmark ${landmark} is not one of its buildings`);
    }
  }
  for (const { id } of buildings) {
    if (!districts.some((district) => district.id === id[0])) {
      problems.push(`building ${id}: has no district`);
    }
  }

  // Every project has one home.
  for (const { id } of projects) {
    const homes = buildings.filter(({ home }) => home.includes(id)).map((building) => building.id);
    if (homes.length !== 1) {
      problems.push(`project ${id}: has ${homes.length} homes${homes.length ? ` (${homes})` : ""}`);
    }
  }

  const needed = new Set<string>();
  const allowed = new Set<string>();
  const described = new Set<string>();
  /** The projects that a line may be about, by the id of the line. */
  const subjects = new Map<string, string[]>();
  const placed = new Set<string>();

  for (const building of buildings) {
    const { id, floors, home, next, seeAlso } = building;
    const say = (problem: string) => problems.push(`building ${id}: ${problem}`);
    for (const kind of BUILDING_KINDS) needed.add(`${id}.${kind}`);

    const receptions = floors.map(
      ({ rooms }) => rooms.filter(({ type }) => type === "reception").length,
    );
    if (receptions[0] !== 1 || receptions.slice(1).some(Boolean)) {
      say("needs one reception, on the ground floor");
    }

    const shown = new Set<string>();
    for (const [level, floor] of floors.entries()) {
      const onFloor: string[] = [];
      needed.add(`${floorId(id, level)}.floor`);
      if (level > 0 && !floor.rooms.some(({ exhibits }) => exhibits.length)) {
        say(`floor ${level} has no exhibit`);
      }
      for (const name of repeated(floor.rooms.map((room) => room.id))) {
        say(`floor ${level} has two rooms "${name}"`);
      }
      for (const room of floor.rooms) {
        const place = roomId(id, level, room.id);
        if (room.type === "outdoor" && level > 0)
          say(`${place} is outdoors, but not on the ground`);
        for (const name of repeated(room.exhibits.map((exhibit) => exhibit.id))) {
          say(`${place} has two exhibits "${name}"`);
        }
        for (const exhibit of room.exhibits) {
          const name = exhibitId(id, level, room.id, exhibit.id);
          for (const problem of exhibitProblems(exhibit))
            problems.push(`exhibit ${name}: ${problem}`);
          if (!isLimited(exhibit)) described.add(name);
          const show = exhibitTexts[name]?.show;
          for (const problem of show ? showProblems(exhibit, show) : []) {
            problems.push(`exhibit ${name}: ${problem}`);
          }
          for (const slot of exhibit.media ?? []) placed.add(slot);
          for (const about of exhibit.about) if (project.has(about)) shown.add(about);
        }
        const inRoom = room.exhibits
          .flatMap(({ about }) => about)
          .filter((one) => project.has(one));
        onFloor.push(...inRoom);

        needed.add(`${place}.room`);
        const onlyLimited =
          inRoom.length > 0 && room.exhibits.every((exhibit) => isLimited(exhibit));
        for (const kind of EXTRA_KINDS) {
          if (kind !== "more" || !onlyLimited) allowed.add(`${place}.${kind}`);
        }
        for (const kind of ["room", ...EXTRA_KINDS]) subjects.set(`${place}.${kind}`, inRoom);
      }
      subjects.set(`${floorId(id, level)}.floor`, onFloor);
    }

    for (const one of home) {
      if (!project.has(one)) say(`"${one}" is not a project`);
      else if (!shown.has(one)) say(`is the home of ${one}, but no exhibit shows it`);
    }
    for (const list of [next, seeAlso]) {
      for (const other of list) {
        if (other === id) say("leads to itself");
        else if (!known.has(other)) say(`leads to ${other}, which does not exist`);
      }
      for (const other of repeated(list)) say(`leads to ${other} twice`);
    }
    for (const one of shown) {
      const elsewhere = buildings.find((other) => other.home.includes(one));
      if (elsewhere && elsewhere.id !== id && !seeAlso.includes(elsewhere.id)) {
        say(`shows ${one}, so "see also" needs its home, ${elsewhere.id}`);
      }
    }
    if (building.open) {
      const missing = Object.entries(lines).filter(
        ([line, value]) => line.startsWith(`${id}.`) && value === null,
      );
      if (missing.length) say(`cannot be open: ${missing.length} of its lines are not written yet`);
    }
  }

  for (const id of slots.keys()) {
    if (!placed.has(id)) problems.push(`media ${id}: has no place in the city`);
  }

  for (const id of described) {
    if (!exhibitTexts[id]) problems.push(`exhibit ${id}: has no text`);
  }
  for (const id of Object.keys(exhibitTexts)) {
    if (!described.has(id)) {
      problems.push(`exhibit ${id}: has a text, but it does not exist or shows a limited project`);
    }
  }

  for (const id of needed) if (!(id in lines)) problems.push(`line ${id}: is missing`);
  for (const [id, line] of Object.entries(lines)) {
    if (!needed.has(id) && !allowed.has(id)) {
      problems.push(`line ${id}: belongs to nothing in the city`);
      continue;
    }
    if (line === null) {
      if (id.endsWith(".greeting")) problems.push(`line ${id}: is not written`);
      continue;
    }
    const longest = LINE_WORDS[id.split(".").at(-1) as LineKind];
    const words = line.split(/\s+/).length;
    if (words > longest) problems.push(`line ${id}: has ${words} words, ${longest} at most`);

    // A line in a room with a limited project may name a technology only when it is approved text.
    const about = (subjects.get(id) ?? []).map((one) => project.get(one)!);
    if (about.some(({ visibility }) => visibility === "limited")) {
      const approved = JSON.stringify(about);
      for (const term of terms) {
        if (mentions(line, term) && !mentions(approved, term)) {
          problems.push(`line ${id}: names ${term} beside a limited project`);
        }
      }
    }
  }

  return [...problems, ...findGroundProblems(city, districts, buildings)];

  function isLimited({ about }: Exhibit) {
    return about.some((id) => project.get(id)?.visibility === "limited");
  }

  function exhibitProblems(exhibit: Exhibit): string[] {
    const found: string[] = [];
    const lists: readonly string[] = RECORD_LISTS;
    for (const about of exhibit.about) {
      if (!project.has(about) && !lists.includes(about)) found.push(`"${about}" is not a record`);
    }
    for (const slot of exhibit.media ?? []) {
      const record = slots.get(slot);
      if (!record) found.push(`"${slot}" is not a prepared place for a picture`);
      else if (!exhibit.about.includes(record))
        found.push(`"${slot}" shows ${record}, not its own`);
    }
    if (!isLimited(exhibit)) return found;

    if (exhibit.about.some((id) => project.get(id)?.visibility !== "limited")) {
      found.push("mixes a limited project with something else");
    }
    if (TOO_MUCH.includes(exhibit.type)) {
      found.push(`a ${exhibit.type} would tell too much about a limited project`);
    } else if ("basis" in exhibit && exhibit.basis !== "concept") {
      found.push("a limited project is shown as a concept only");
    }
    if (exhibit.media) found.push("a limited project has no pictures");
    return found;
  }
}
