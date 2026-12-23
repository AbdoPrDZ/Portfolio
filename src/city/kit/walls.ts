import { vec } from "../../sim/space.ts";
import type { Building } from "../schema.ts";
import type { Part, RoomPlan, Sign } from "./types.ts";

// The long walls between the rooms of a crafted building tell about its project, as in a good museum: one large
// panel on each side of a wall. What is written there comes from the record of the project; the kit only finds the place.

/** What the panels of a floor tell, in the order in which somebody walks through its rooms. */
export const WALL_PARTS = ["introduction", "pages", "today", "decisions"] as const;
export type WallPart = (typeof WALL_PARTS)[number];

const PANEL = { widest: 9.6, least: 5, height: 2.6, middle: 2.02 };
/** Left free at both ends of a wall, for plants and for the way to the door. */
const ENDS = 1.9;
const THICK = 0.05;

/** The one project that a floor is about, or nothing. */
export function projectOf(building: Building, level: number): string | null {
  const about = new Set(
    building.floors[level]!.rooms.flatMap(({ exhibits }) =>
      exhibits.flatMap((exhibit) => exhibit.about),
    ),
  );
  return about.size === 1 ? [...about][0]! : null;
}

export function projectWalls(
  building: Building,
  rooms: RoomPlan[],
  levels: number[],
): { parts: Part[]; signs: Sign[] } {
  const [parts, signs]: [Part[], Sign[]] = [[], []];
  if (building.finish !== "crafted") return { parts, signs };
  for (const level of building.floors.keys()) {
    const project = projectOf(building, level);
    if (!project || !level) continue;
    const bottom = levels[level]!;
    const here = rooms.filter((room) => room.level === level && room.type !== "outdoor");
    let count = 0;
    here.slice(1).forEach((next, i) => {
      const [a, b] = [here[i]!.area, next.area];
      // Two rooms side by side share a wall that runs along x or along z.
      const alongZ = a.x1 <= b.x0 || b.x1 <= a.x0;
      const [low, high] = alongZ
        ? [Math.max(a.z0, b.z0), Math.min(a.z1, b.z1)]
        : [Math.max(a.x0, b.x0), Math.min(a.x1, b.x1)];
      const width = Math.min(PANEL.widest, high - low - ENDS * 2);
      if (width < PANEL.least) return;
      const middle = (low + high) / 2;
      for (const [own, other] of [
        [a, b],
        [b, a],
      ] as const) {
        const part = WALL_PARTS[count++];
        if (!part) return;
        const isLower = alongZ ? own.x1 <= other.x0 : own.z1 <= other.z0;
        const edge = alongZ ? (isLower ? own.x1 : own.x0) : isLower ? own.z1 : own.z0;
        const into = isLower ? -1 : 1;
        /** A place on the wall: so far along it, so high, and so far into the room. */
        const on = (along: number, up: number, out: number) =>
          alongZ
            ? vec(edge + into * out, bottom + up, along)
            : vec(along, bottom + up, edge + into * out);
        const size = (long: number, high: number, deep: number) =>
          alongZ ? vec(deep, high, long) : vec(long, high, deep);
        const piece = { level, stops: "none" } as const;
        const top = PANEL.middle + PANEL.height / 2;
        parts.push(
          {
            ...piece,
            material: "trim",
            at: on(middle, PANEL.middle, THICK / 2),
            size: size(width + 0.08, PANEL.height + 0.08, THICK),
          },
          // A line of light along its upper edge.
          {
            ...piece,
            material: "lamp",
            at: on(middle, top + 0.09, 0.05),
            size: size(width + 0.08, 0.035, 0.06),
          },
        );
        signs.push({
          kind: "project",
          level,
          at: on(middle, PANEL.middle, THICK + 0.006),
          heading: alongZ ? (into * Math.PI) / 2 : into > 0 ? 0 : Math.PI,
          width,
          height: PANEL.height,
          lines: [project, part],
        });
      }
    });
  }
  return { parts, signs };
}
