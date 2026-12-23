import { place, vec, type Vec3 } from "../../sim/space.ts";
import type { Building } from "../schema.ts";
import { HALL, hasHall } from "./core.ts";
import { scatter } from "./flat.ts";
import type { StreetObject, StreetRole } from "./land.ts";
import { troughsOf } from "./modules.ts";
import { deep, rect, wide } from "./shapes.ts";
import type { Rect } from "./types.ts";

// What grows at a crafted building: grasses and low bushes in beds along its walls, in the troughs of its boxes and
// on its roof. Seen from the building itself: x to the right on arrival, z toward the street.

/** The paved ground around a building is so wide. */
const APRON = 1.5;

/** The beds along its walls. They are the same to the left and to the right. */
export function bedsOf({ finish, size, floors }: Building): Rect[] {
  if (!finish) return [];
  const [halfX, halfZ] = [size.width / 2, size.depth / 2];
  const free = hasHall({ size } as Building) ? HALL.halfWidth + 0.9 : 6;
  const isOutside = floors.some(({ rooms }) => rooms.some(({ type }) => type === "outdoor"));
  return [-1, 1].flatMap((side) => [
    rect(side * free, side * (halfX - 0.2), halfZ + 0.3, halfZ + APRON - 0.12),
    ...(isOutside
      ? []
      : [rect(side * (halfX + 0.3), side * (halfX + APRON - 0.12), -halfZ + 1, halfZ - 1)]),
  ]);
}

/** Fills a strip: mostly grass, and a bush after some of them. */
export function strip(
  area: Rect,
  { step, size, bushes }: { step: number; size: number; bushes: number },
  random: () => number,
): { role: "bush" | "grass"; x: number; z: number; size: number }[] {
  const isLong = wide(area) > deep(area);
  const [from, to] = isLong ? [area.x0, area.x1] : [area.z0, area.z1];
  const middle = isLong ? (area.z0 + area.z1) / 2 : (area.x0 + area.x1) / 2;
  const room = Math.max(0, (isLong ? deep(area) : wide(area)) / 2 - 0.3);
  const count = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: count }, (_, i) => {
    const along = from + ((i + 0.5 + (random() - 0.5) * 0.5) * (to - from)) / count;
    const across = middle + (random() - 0.5) * 2 * room;
    const isBush = random() < bushes;
    return {
      role: isBush ? "bush" : "grass",
      x: isLong ? along : across,
      z: isLong ? across : along,
      size: isBush ? size * 0.62 : size * (0.8 + random() * 0.45),
    };
  });
}

/** Everything that grows there, in the city. Its height is over the ground on which the building stands. */
export function gardenOf(
  building: Building,
  heights: { levels: number[]; roof: number },
  ground: { at: Vec3; heading: number },
): StreetObject[] {
  if (!building.finish) return [];
  const random = scatter(building.id.charCodeAt(0) * 31 + building.id.charCodeAt(1));
  const all: StreetObject[] = [];
  const put = (role: StreetRole, x: number, y: number, z: number, size: number, kind = 0) => {
    const at = place(vec(x, 0, z), vec(ground.at.x, 0, ground.at.z), ground.heading);
    all.push({ role, at: vec(at.x, y, at.z), heading: random() * Math.PI * 2, size, kind });
  };
  const plant = (area: Rect, y: number, step: number, size: number, bushes: number) => {
    for (const one of strip(area, { step, size, bushes }, random))
      put(one.role, one.x, y, one.z, one.size);
  };

  for (const bed of bedsOf(building)) plant(bed, 0, 0.72, 1, 0.24);
  const { levels, roof } = heights;
  for (const { area, bottom, high } of troughsOf(building, levels, roof))
    plant(area, bottom + high - 0.06, 0.8, bottom === roof ? 1 : 0.85, 0.2);
  if (building.facade.crown === "terrace") {
    const [halfX, halfZ] = [building.size.width / 2, building.size.depth / 2];
    // Small trees on the terrace.
    for (const [x, z] of [
      [-halfX + 2.6, 4.4],
      [-halfX + 5.4, 9.8],
      [halfX - 1.2, 6],
    ] as const)
      put("tree", x, roof + 0.3, Math.min(z, halfZ - 3), 0.5, 1);
  }
  return all;
}
