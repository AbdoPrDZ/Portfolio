import { vec } from "../../sim/space.ts";
import { roomId } from "../places.ts";
import type { Building, Exhibit, Room } from "../schema.ts";
import { bay } from "./bays.ts";
import { HALL, INNER, LOBBY, openingsOn, SLAB, type Core } from "./core.ts";
import { block, middle, wall } from "./shapes.ts";
import type { Bay, Door, Part, Rect, RoomPlan } from "./types.ts";

export const ROOM_DOOR = { width: 1.8, height: 2.5 };
const RAIL = 1.1;

type Range = { from: number; to: number };
export type FloorPlan = { parts: Part[]; rooms: RoomPlan[]; bays: Bay[]; doors: Door[] };

/** The open hall, seen from a floor above: what is left out of its floor. */
export const hallHole = (core: Core): Rect => {
  const centre = core.length / 2;
  return core.area(
    centre - HALL.halfWidth + 0.1,
    centre + HALL.halfWidth - 0.1,
    core.across - HALL.depth + 0.1,
    core.across,
  );
};

/** A floor above the ground: its rooms side by side along the lobby, each with a door and its exhibits. */
export function buildRooms(
  building: Building,
  core: Core,
  floor: { level: number; bottom: number; next: number; hall: boolean },
): FloorPlan {
  const { level, bottom, next, hall } = floor;
  const top = next - SLAB;
  const rooms = building.floors[level]!.rooms.filter(({ type }) => type !== "outdoor");
  const plan: FloorPlan = { parts: [], rooms: [], bays: [], doors: [] };
  const inner = { material: "inner", level } as const;
  const centre = core.length / 2;
  const edge = core.across - HALL.depth;

  /** A wall from the lobby to the front, solid or of glass. */
  const across = (s: number, from: number, to: number, material: Part["material"]) =>
    plan.parts.push(
      ...wall(
        {
          ...core.line("across", s, from, to),
          thick: material === "glass" ? 0.1 : INNER,
          bottom,
          top,
        },
        { material, level },
      ),
    );
  const rail = (area: Rect) =>
    plan.parts.push(
      block(area, bottom, bottom + RAIL, { material: "rail", level, stops: "none" }),
      block(area, bottom, top, { material: "rail", level, stops: "barrier", unseen: true }),
    );

  /** The wall between the lobby and a room, mostly of glass, with the door in its middle. */
  function lobbyWall({ from, to }: Range, room: Room): Door {
    const s = (from + to) / 2;
    const half = ROOM_DOOR.width / 2;
    const pane = { bottom: 0, top: ROOM_DOOR.height, pane: "glass" as const };
    plan.parts.push(
      ...wall(
        { ...core.line("along", LOBBY + INNER / 2, from, to), thick: INNER, bottom, top },
        inner,
        openingsOn(core, "along", [
          { from: s - half, to: s + half, bottom: 0, top: ROOM_DOOR.height },
          { from: from + 0.6, to: s - half - 0.3, ...pane },
          { from: s + half + 0.3, to: to - 0.6, ...pane },
        ]),
      ),
    );
    const { x, z } = core.point(s, LOBBY + INNER / 2);
    const door: Door = {
      id: `${level}.${room.id}`,
      kind: "room",
      level,
      at: vec(x, bottom, z),
      heading: core.heading.back,
      ...ROOM_DOOR,
    };
    plan.doors.push(door);
    return door;
  }

  function addRoom(room: Room, range: Range, end: number, door: Door | null) {
    const start = LOBBY + INNER;
    const area = core.area(range.from, range.to, door ? start : LOBBY, end);
    plan.rooms.push({
      id: roomId(building.id, level, room.id),
      level,
      type: room.type,
      name: room.name,
      area,
      door,
    });
    plan.bays.push(...bays(room, range, start, end, hall && !door));
  }

  function bays(room: Room, { from, to }: Range, start: number, end: number, open: boolean): Bay[] {
    const { exhibits } = room;
    const [width, length] = [to - from, end - start];
    const place = { level, room: room.id };
    const at = (s: number, t: number) => {
      const { x, z } = core.point(s, t);
      return vec(x, bottom, z);
    };
    // In a long room the last exhibit stands free, with a quiet corner behind it.
    const far = open ? edge - 0.4 : length > 19 ? start + 12 : end - 0.2;
    const against = {
      far: (exhibit: Exhibit, share: number, widest: number) =>
        bay(building, place, exhibit, at(from + width * share, far), core.heading.back, widest),
      left: (exhibit: Exhibit, t: number, widest: number) =>
        bay(building, place, exhibit, at(from + 0.2, t), core.heading.onward, widest),
      right: (exhibit: Exhibit, t: number, widest: number) =>
        bay(building, place, exhibit, at(to - 0.2, t), core.heading.backward, widest),
    };
    // The walls at the side: far enough from the door and from the corner of the last wall.
    const side = { t: (start + far - 1) / 2 + 0.3, widest: far - start - 3.4 };

    const [first, second, third, fourth, fifth] = exhibits;
    if (!first) return [];
    if (!second) return [against.far(first, 0.5, width - 2.6)];
    if (!third) {
      return width >= 14 && !open
        ? [against.far(first, 0.27, width / 2 - 1.4), against.far(second, 0.73, width / 2 - 1.4)]
        : [against.left(first, side.t, side.widest), against.right(second, side.t, side.widest)];
    }
    if (!fourth) {
      return [
        against.left(first, side.t, side.widest),
        against.far(second, 0.5, width - 8),
        against.right(third, side.t, side.widest),
      ];
    }
    const wide = fifth ? [0.2, 0.5, 0.8] : [0.28, 0.72];
    const middleOnes = exhibits.slice(1, -1);
    return [
      against.left(first, side.t, side.widest),
      ...middleOnes.map((exhibit, i) => against.far(exhibit, wide[i]!, width / wide.length - 0.8)),
      against.right(exhibits.at(-1)!, side.t, side.widest),
    ];
  }

  if (!hall) {
    rooms.forEach((room, i) => {
      const range = {
        from: (core.length * i) / rooms.length + (i ? INNER / 2 : 0),
        to: (core.length * (i + 1)) / rooms.length - (i < rooms.length - 1 ? INNER / 2 : 0),
      };
      if (i) across(range.from - INNER / 2, LOBBY, core.across, "inner");
      addRoom(room, range, core.across, lobbyWall(range, room));
    });
    return plan;
  }

  const left = { from: 0, to: centre - HALL.halfWidth - 0.1 };
  const right = { from: centre + HALL.halfWidth + 0.1, to: core.length };
  const [first, second, third] = rooms;
  if (!second) {
    addRoom(first!, { from: 0, to: core.length }, core.across, null);
    for (const s of [centre - HALL.halfWidth, centre + HALL.halfWidth]) {
      rail(core.area(s - 0.05, s + 0.05, edge, core.across));
    }
  } else {
    const last = third ?? second;
    addRoom(first!, left, core.across, lobbyWall(left, first!));
    for (const s of [centre - HALL.halfWidth, centre + HALL.halfWidth]) {
      across(s, LOBBY, edge, third ? "inner" : "glass");
      across(s, edge, core.across, "glass");
    }
    if (third) {
      const between = { from: left.to + 0.2, to: right.from - 0.2 };
      addRoom(second, between, edge, lobbyWall(between, second));
    }
    addRoom(last, right, core.across, lobbyWall(right, last));
  }
  rail(core.area(centre - HALL.halfWidth, centre + HALL.halfWidth, edge - 0.05, edge + 0.05));
  return plan;
}

export const roomMiddle = ({ area }: RoomPlan, height: number) => middle(area, height);
