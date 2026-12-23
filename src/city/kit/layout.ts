import { add, direction, inside, planHeading, toWorld, vec, type Vec3 } from "../../sim/space.ts";
import { city } from "../data/city.ts";
import { districtOf } from "../places.ts";
import { buildingBox, corners, heights, outdoorBoxes, sideDoor } from "../plan.ts";
import type { Building } from "../schema.ts";
import { coreOf, hasHall, INNER, LOBBY, SLAB, STAIRS, STRIP } from "./core.ts";
import { openBay } from "./bays.ts";
import { fittingsOf } from "./fittings.ts";
import { freeSpots, obstacles, touch } from "./free.ts";
import { buildReception } from "./reception.ts";
import { buildRooms, hallHole } from "./rooms.ts";
import { block, cutAll, middle, rect } from "./shapes.ts";
import { buildShell } from "./shell.ts";
import { buildCore, ELEVATOR_DOOR, shaftHoles, stairHole } from "./stairs.ts";
import { heightAt } from "./terrain.ts";
import type { Climb, Layout, Part, Placed, Rect, RoomPlan, Sign } from "./types.ts";
import { projectWalls } from "./walls.ts";

/** Half the ground that a robot needs to stand somewhere. */
const ROOM = 0.6;

/** Where the zero point of a building is in the city, and in which direction its entrance looks. */
export function groundOf(building: Building) {
  const box = buildingBox(building, districtOf(building));
  return { at: toWorld(box.centre, heightAt(box.centre)), heading: planHeading(box.front) };
}

/** The places in the open that belong to a building, in the space of that building. */
function outdoorRooms(building: Building): RoomPlan[] {
  const ground = groundOf(building);
  return outdoorBoxes(building, districtOf(building)).map(({ room, box }) => {
    const points = corners(box).map((point) => inside(toWorld(point), ground.at, ground.heading));
    const [xs, zs] = [points.map(({ x }) => x), points.map(({ z }) => z)];
    return {
      id: `${building.id}.0.${room.id}`,
      level: 0,
      type: room.type,
      name: room.name,
      area: rect(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)),
      door: null,
    };
  });
}

const layouts = new Map<string, Layout>();
/** The layout of a building. It is made once: everything that shows or uses the building asks here. */
export function layoutOf(building: Building): Layout {
  const known = layouts.get(building.id);
  if (known) return known;
  const made = makeLayout(building);
  layouts.set(building.id, made);
  return made;
}

/** Turns the data of a building into walls, floors, stairs, rooms, doors and places for exhibits. */
export function makeLayout(building: Building): Layout {
  const { levels, roof } = heights(building, city);
  const core = coreOf(building);
  const hall = hasHall(building);
  const top = levels.length - 1;
  const parts: Part[] = [];
  const climbs: Climb[] = [];

  const reception = buildReception(building, core);
  const upper = levels
    .slice(1)
    .map((bottom, i) =>
      buildRooms(building, core, { level: i + 1, bottom, next: levels[i + 2] ?? roof, hall }),
    );
  const outdoors = outdoorRooms(building);
  const rooms = [reception.room, ...outdoors, ...upper.flatMap((floor) => floor.rooms)];
  parts.push(...reception.parts, ...upper.flatMap((floor) => floor.parts));

  levels.forEach((bottom, level) => {
    const made = buildCore(core, {
      level,
      bottom,
      next: levels[level + 1] ?? roof,
      last: level === top,
      elevators: building.elevators,
    });
    parts.push(...made.parts);
    if (made.climb) climbs.push(made.climb);
  });

  // Floors and ceilings, with holes for the stairs, the elevators and the hall.
  const whole = core.area(0, core.length, 0, core.across);
  const shafts = shaftHoles(core, building.elevators);
  const holes = (level: number): Rect[] => [
    ...shafts,
    ...(level > 0 ? [stairHole(core)] : []),
    ...(level > 0 && hall ? [hallHole(core)] : []),
  ];
  levels.forEach((bottom, level) => {
    // Two centimetres above the street, so the two surfaces are never at the same height.
    const surface = level === 0 ? 0.02 : bottom;
    for (const area of cutAll(whole, holes(level))) {
      parts.push(
        block(area, bottom - SLAB, surface, { material: "floor", level, stops: "ground" }),
      );
    }
    const above = levels[level + 1];
    const open = above === undefined ? (hall ? [hallHole(core)] : []) : holes(level + 1);
    for (const area of cutAll(whole, open)) {
      const height = (above ?? roof) - SLAB;
      parts.push(block(area, height - 0.05, height, { material: "ceiling", level, stops: "none" }));
    }
  });
  const skylight = hall ? [hallHole(core)] : [];
  for (const area of cutAll(whole, skylight)) {
    parts.push(
      block(area, roof - SLAB, roof, { material: "roof", level: "shell", stops: "ground" }),
    );
  }
  for (const area of skylight) {
    parts.push(
      block(area, roof - 0.15, roof - 0.05, { material: "glass", level: "shell", stops: "ground" }),
    );
  }
  // The bottom of the shafts.
  for (const area of shafts) {
    parts.push(block(area, -1, -0.8, { material: "core", level: 0, stops: "ground" }));
  }

  const track = outdoors[0];
  const beside = track && sideDoor(building.size, track.area);
  const shell = buildShell(
    building,
    levels,
    roof,
    upper.flatMap((floor) => floor.rooms).filter(({ type }) => type === "view"),
    beside ?? null,
  );
  parts.push(...shell.parts);
  const elevators = shafts.map((area, index) => ({
    index,
    at: middle(area, 0),
    heading: core.heading.away,
    width: area.x1 - area.x0,
    depth: area.z1 - area.z0,
  }));
  const doors = [
    ...shell.doors,
    ...upper.flatMap((floor) => floor.doors),
    ...levels.flatMap((bottom, level) =>
      shafts.map((_, index) => {
        const { x, z } = core.point(core.elevatorMiddle(index), STRIP - INNER / 2);
        return {
          id: `${level}.elevator-${index}`,
          kind: "elevator" as const,
          level,
          at: vec(x, bottom, z),
          heading: core.heading.away,
          ...ELEVATOR_DOOR,
        };
      }),
    ),
  ];
  const hole = hall ? hallHole(core) : null;
  parts.push(...fittingsOf({ building, core, levels, roof, rooms, doors, parts, hole }));
  const bays = [...reception.bays, ...upper.flatMap((floor) => floor.bays)];
  if (track && beside) {
    // Beside the door and out of the way: there the robot stands while the visitor is outside.
    const taken = obstacles({ levels, parts, bays, furniture: [] }, 0);
    const spots = [1.3, 1.9, 2.5].flatMap((deep) =>
      [2.3, -2.3, 2.9, -2.9, 3.6, -3.6].map((side) =>
        vec(beside.side * (building.size.width / 2 - deep), 0, beside.z + side),
      ),
    );
    const at = spots.find(({ x, z }) => {
      const body = rect(x - ROOM, x + ROOM, z - ROOM, z + ROOM);
      return !taken.some((other) => touch(body, other));
    });
    if (!at) throw new Error(`${building.id} has no place for its robot beside the side door`);
    const guide = { at, heading: beside.side * (Math.PI / 2) };
    const [{ exhibits }] = building.floors[0]!.rooms.filter(({ type }) => type === "outdoor") as [
      Building["floors"][number]["rooms"][number],
    ];
    bays.push(openBay(building, track, exhibits[0]!, guide));
  }

  // Everything that a person walks to.
  const lobby = (s: number, t: number, y: number) => {
    const { x, z } = core.point(s, t);
    return vec(x, y, z);
  };
  const places: Layout["places"] = [];
  const name = (id: string, level: number, at: Vec3) => places.push({ id, level, at });
  levels.forEach((bottom, level) => {
    name("stairs", level, lobby((STAIRS.landing + STAIRS.end) / 2, STAIRS.depth / 2, bottom));
    name("lobby", level, lobby((STAIRS.landing + STAIRS.end) / 2, LOBBY - 1.4, bottom));
  });
  for (const door of doors) {
    const ahead = direction(door.heading);
    const [near, far] = [add(door.at, ahead, 1), add(door.at, ahead, -1)];
    if (door.kind === "elevator") {
      name(door.id, door.level, add(door.at, ahead, 1.1));
      continue;
    }
    name(`${door.id}.out`, door.level, near);
    name(`${door.id}.in`, door.level, far);
  }
  for (const { id, level, stand, guide } of bays) {
    name(`${id}.stand`, level, stand.at);
    name(`${id}.guide`, level, guide.at);
  }
  for (const plan of rooms) {
    if (plan.type === "view") {
      // A little away from the middle, towards the open side.
      name(`${plan.id}.stand`, plan.level, middle(plan.area, levels[plan.level]));
    }
  }
  name("desk", 0, reception.desk.at);
  name("greeting", 0, reception.greeting.at);
  name("street", 0, vec(0, 0, building.size.depth / 2 + 3.4));

  const signs: Sign[] = [shell.sign];
  const face = { heading: core.heading.away };
  levels.forEach((bottom, level) => {
    const at = { ...lobby(3.6, STRIP + 0.02, bottom + 1.9), ...{} };
    const title = building.floors[level]!.title;
    signs.push(
      level === 0
        ? {
            kind: "directory",
            level,
            at,
            ...face,
            width: 4.4,
            height: 0.75 + levels.length * 0.36,
            lines: building.floors.map((floor, i) => `${i}  ${floor.title}`).reverse(),
          }
        : {
            kind: "floor",
            level,
            at,
            ...face,
            width: 4.4,
            height: 1.3,
            lines: [String(level), title],
          },
    );
  });
  for (const plan of rooms) {
    if (!plan.door) continue;
    const { at, heading, height } = plan.door;
    const front = add(at, direction(heading), INNER / 2 + 0.02);
    signs.push({
      kind: "room",
      level: plan.level,
      at: vec(front.x, at.y + height + 0.5, front.z),
      heading,
      width: 3.6,
      height: 0.6,
      lines: [plan.name],
    });
  }

  const walls = projectWalls(building, rooms, levels);
  parts.push(...walls.parts);
  signs.push(...walls.signs);

  const layout: Layout = {
    building,
    levels,
    roof,
    parts,
    rooms,
    bays,
    doors,
    climbs,
    shafts: elevators,
    furniture: [],
    signs,
    desk: reception.desk,
    greeting: reception.greeting,
    places,
  };

  // Furniture comes last and only where nothing else is: a missing plant is better than a blocked way.
  const wanted: Placed[] = [...reception.seats];
  const put = (role: Placed["role"], level: number, s: number, t: number, heading: number) =>
    wanted.push({ role, level, at: lobby(s, t, levels[level]!), heading });
  const end = core.elevatorsEnd;
  levels.forEach((_, level) => {
    const free = core.length - end;
    if (free > 3) {
      const s = (end + core.length) / 2;
      put("rug", level, s, 1.9, core.heading.away);
      put("couch", level, s, 0.9, core.heading.away);
      put("table", level, s, 2.6, core.heading.away);
      put("plant", level, core.length - 0.7, 0.7, core.heading.away);
      put("plant", level, end + 0.7, 0.7, core.heading.away);
      if (free > 7) put("armchair", level, s + 2.9, 1.7, core.heading.backward);
      if (free > 7) put("armchair", level, s - 2.9, 1.7, core.heading.onward);
    }
  });
  // Between two rooms beside the hall there is a place to sit and to look down.
  upper.forEach((floor, i) => {
    if (!hall || floor.rooms.length !== 2) return;
    put("rug", i + 1, core.length / 2, 14, core.heading.away);
    put("couch", i + 1, core.length / 2, 12.8, core.heading.away);
    put("table", i + 1, core.length / 2, 14.6, core.heading.away);
    for (const s of [-4.6, 4.6]) put("plant", i + 1, core.length / 2 + s, 18.4, 0);
  });
  for (const plan of upper.flatMap((floor) => floor.rooms)) {
    const { x0, x1, z0, z1 } = plan.area;
    const y = levels[plan.level]!;
    for (const [x, z] of [
      [x0 + 0.8, z0 + 0.8],
      [x1 - 0.8, z0 + 0.8],
      [x0 + 0.8, z1 - 0.8],
      [x1 - 0.8, z1 - 0.8],
    ] as const) {
      wanted.push({ role: "plant", level: plan.level, at: vec(x, y, z), heading: 0 });
    }
    const centre = middle(plan.area, y);
    if (plan.type === "view") {
      wanted.push({
        role: "bench",
        level: plan.level,
        at: vec(centre.x, y, centre.z + 3),
        heading: 0,
      });
      wanted.push({
        role: "bench",
        level: plan.level,
        at: vec(centre.x, y, centre.z - 3),
        heading: 0,
      });
    }
    // Seats by the windows, in the quiet corner behind a free-standing exhibit.
    if (hall && plan.type === "exhibition") {
      for (const x of plan.door ? [centre.x] : [x0 + 5, x1 - 5]) {
        const seat = vec(x, y, z1 - 3.4);
        wanted.push({ role: "rug", level: plan.level, at: seat, heading: 0 });
        wanted.push({ role: "couch", level: plan.level, at: vec(x, y, z1 - 4.6), heading: 0 });
        wanted.push({ role: "table", level: plan.level, at: vec(x, y, z1 - 2.9), heading: 0 });
      }
    }
  }
  layout.furniture = freeSpots(layout, wanted);
  return layout;
}

/** The limits of the lobby on a floor, for the camera and for the map. */
export const lobbyArea = (building: Building) => {
  const core = coreOf(building);
  return core.area(0, core.length, STRIP, LOBBY);
};
