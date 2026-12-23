import type { Vec3 } from "../../sim/space.ts";
import { grow, rect } from "./shapes.ts";
import type { Bay, Layout, ObjectRole, Part, Placed, Rect } from "./types.ts";

/** The ground that each object takes, in metres, and its height. The model of a skin has to fit in it. */
export const OBJECT_SIZES: Record<
  ObjectRole,
  { width: number; depth: number; height: number; flat?: true }
> = {
  couch: { width: 2.7, depth: 1.3, height: 1.3 },
  armchair: { width: 1.1, depth: 1.3, height: 1.3 },
  table: { width: 1.7, depth: 0.9, height: 0.52 },
  plant: { width: 1, depth: 1, height: 2.4 },
  rug: { width: 4.6, depth: 3.1, height: 0.06, flat: true },
  bench: { width: 2.6, depth: 0.9, height: 1.25 },
};

/** The rectangle under something that is turned by a quarter, a half, or not at all. */
export function under(at: Vec3, heading: number, width: number, depth: number): Rect {
  const turned = Math.abs(Math.sin(heading)) > 0.5;
  const [x, z] = turned ? [depth / 2, width / 2] : [width / 2, depth / 2];
  return rect(at.x - x, at.x + x, at.z - z, at.z + z);
}
export const objectArea = ({ role, at, heading }: Placed) =>
  under(at, heading, OBJECT_SIZES[role].width, OBJECT_SIZES[role].depth);
export const bayArea = ({ at, heading, width, depth }: Bay) => under(at, heading, width, depth);

/** A flight is a leaning plank: from above it is as long as its shadow. */
export const partArea = ({ at, size, heading = 0, slope = 0 }: Part) =>
  under(at, heading, size.x, size.z * Math.cos(slope));

/** Everything on a floor that stands in the way of a person, seen from above. */
export function obstacles(
  layout: Pick<Layout, "levels" | "parts" | "bays" | "furniture">,
  level: number,
): Rect[] {
  const height = layout.levels[level]!;
  const inTheWay = ({ stops, at, size, slope }: Part) =>
    stops !== "none" &&
    (slope !== undefined
      ? Math.abs(at.y - height) < 4.4 && at.y > height
      : at.y + size.y / 2 > height + 0.4 && at.y - size.y / 2 < height + 1.7);
  return [
    ...layout.parts.filter(inTheWay).map(partArea),
    ...layout.bays.filter((bay) => bay.level === level && !bay.open).map(bayArea),
    ...layout.furniture
      .filter(({ role, ...placed }) => placed.level === level && !OBJECT_SIZES[role].flat)
      .map(objectArea),
  ];
}

export const touch = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;

/** The objects that have room, after every place where people walk or stand is kept free. */
export function freeSpots(layout: Layout, wanted: Placed[]): Placed[] {
  const taken = layout.levels.map((_, level) => obstacles(layout, level));
  const kept = layout.levels.map((_, level) => [
    ...layout.places
      .filter((place) => place.level === level)
      .map(({ at }) => under(at, 0, 1.6, 1.6)),
    ...layout.doors
      .filter((door) => door.level === level)
      .map(({ at, heading, width }) => under(at, heading, width + 0.4, 4)),
    // The view from the visitor to the exhibit.
    ...layout.bays
      .filter((bay) => bay.level === level)
      .map((bay) => {
        const [a, b] = [bayArea(bay), under(bay.stand.at, 0, 1, 1)];
        return rect(
          Math.min(a.x0, b.x0),
          Math.max(a.x1, b.x1),
          Math.min(a.z0, b.z0),
          Math.max(a.z1, b.z1),
        );
      }),
  ]);
  const placed: Placed[] = [];
  for (const object of wanted) {
    const area = objectArea(object);
    if (OBJECT_SIZES[object.role].flat) {
      const solid = grow(area, -0.05);
      if (!taken[object.level]!.some((other) => touch(solid, other))) placed.push(object);
      continue;
    }
    const near = [...taken[object.level]!, ...kept[object.level]!];
    if (near.some((other) => touch(area, other))) continue;
    taken[object.level]!.push(area);
    placed.push(object);
  }
  // Rugs are asked for before the seats that stand on them, so they are never in the way of anything.
  return placed;
}
