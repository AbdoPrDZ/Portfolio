import { direction, add, vec } from "../../sim/space.ts";
import { roomId } from "../places.ts";
import type { Building } from "../schema.ts";
import { bay } from "./bays.ts";
import { HALL, hasHall, OUTER, STRIP, type Core } from "./core.ts";
import { block, rect } from "./shapes.ts";
import type { Bay, Part, Placed, RoomPlan, Spot } from "./types.ts";

export type ReceptionPlan = {
  parts: Part[];
  room: RoomPlan;
  bays: Bay[];
  desk: Spot;
  greeting: Spot;
  seats: Placed[];
};

/** The ground floor is one open space: the desk, the centrepiece, seats, and the way to the lobby. */
export function buildReception(building: Building, core: Core): ReceptionPlan {
  const room = building.floors[0]!.rooms.find(({ type }) => type === "reception")!;
  const { width, depth } = building.size;
  const [halfX, halfZ] = [width / 2 - OUTER, depth / 2 - OUTER];
  const place = { level: 0, room: room.id };
  /** The side on which the desk stands: away from the stairs. */
  const side = core.mirrored ? -1 : 1;
  const toSide = (side * Math.PI) / 2;
  const [first, second] = room.exhibits;

  let bays: Bay[];
  let desk: Spot;
  let seat: Spot;
  if (hasHall(building)) {
    const back = vec(0, 0, halfZ - HALL.depth - 1.2);
    bays = [bay(building, place, first!, back, 0, 7)];
    desk = { at: vec(side * 10, 0, 7), heading: -toSide };
    seat = { at: vec(-side * 11.6, 0, 1), heading: toSide };
  } else if (core.side) {
    // The strip is at one side, so the centrepiece waits straight ahead.
    const free = [-side * (halfX - STRIP - 3), side * halfX];
    const middle = (free[0]! + free[1]!) / 2;
    bays = [bay(building, place, first!, vec(middle, 0, -halfZ + 0.4), 0, 7)];
    desk = { at: vec(side * (halfX - 2.6), 0, 1.6), heading: -toSide };
    seat = { at: vec(side * (halfX - 1), 0, halfZ - 2.6), heading: -toSide };
  } else {
    const widest = first && "large" in first && first.large ? 7.6 : 6;
    bays = [bay(building, place, first!, vec(-side * (halfX - 0.4), 0, 0.4), toSide, widest)];
    desk = { at: vec(side * (halfX - 2.6), 0, second ? 5.4 : 3), heading: -toSide };
    seat = { at: vec(-side * (halfX - 1), 0, halfZ - 2), heading: toSide };
  }
  if (second) {
    bays.push(bay(building, place, second, vec(side * (halfX - 0.4), 0, 0.2), -toSide, 6));
  }

  // A desk with a higher front, turned to the visitors.
  const box = (
    from: number,
    to: number,
    bottom: number,
    top: number,
    material: Part["material"],
    half: number,
  ) => {
    const [a, b] = [
      add(desk.at, direction(desk.heading), from),
      add(desk.at, direction(desk.heading), to),
    ];
    const across = Math.abs(Math.sin(desk.heading)) > 0.5;
    const area = across
      ? rect(a.x, b.x, a.z - half, a.z + half)
      : rect(a.x - half, a.x + half, a.z, b.z);
    return block(area, bottom, top, { material, level: 0, stops: "barrier" });
  };
  const parts = building.finish
    ? [
        // A block of stone that floats on a line of light, with a top of wood and a lower place to work.
        box(0.02, 0.4, 0.09, 1.08, "facade", 1.85),
        box(0.1, 0.34, 0, 0.09, "lamp", 1.7),
        box(-0.02, 0.46, 1.08, 1.14, "wood", 1.9),
        box(-0.58, 0.02, 0.7, 0.76, "wood", 1.8),
        box(-0.5, 0.02, 0, 0.7, "trim", 1.74),
      ]
    : [
        box(0.1, 0.35, 0, 1.12, "wood", 1.7),
        box(0.02, 0.45, 1.12, 1.18, "trim", 1.75),
        box(-0.55, 0.1, 0.7, 0.76, "trim", 1.6),
        box(-0.5, 0.1, 0, 0.7, "core", 1.6),
      ];

  const ahead = direction(desk.heading);
  const seats: Placed[] = [
    { role: "couch", level: 0, ...seat },
    {
      role: "table",
      level: 0,
      at: add(seat.at, direction(seat.heading), 1.7),
      heading: seat.heading,
    },
  ];
  return {
    parts,
    room: {
      id: roomId(building.id, 0, room.id),
      level: 0,
      type: "reception",
      name: room.name,
      area: core.area(0, core.length, STRIP, core.across),
      door: null,
    },
    bays,
    // Behind the desk there is no way out, so the robot waits in front of it.
    desk: { at: add(desk.at, ahead, 1.5), heading: desk.heading },
    greeting: { at: vec(side * 1.6, 0, halfZ - 3.4), heading: 0 },
    seats,
  };
}
