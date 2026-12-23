import type { PlacedBuilding } from "./levels/level.ts";
import { inside, type Vec3 } from "./space.ts";

/** The building and the floor that somebody is in, or null in the street. */
export type Where = { building: PlacedBuilding; level: number } | null;

export function whereIs(buildings: PlacedBuilding[], at: Vec3): Where {
  for (const building of buildings) {
    const { layout, ground } = building;
    const { width, depth } = layout.building.size;
    const { x, y, z } = inside(at, ground.at, ground.heading);
    if (Math.abs(x) > width / 2 || Math.abs(z) > depth / 2 || y > layout.roof - 0.5) continue;
    // Half-way up the stairs is still the floor below.
    const level = layout.levels.findLastIndex((height) => y > height - 0.3);
    return { building, level: Math.max(0, level) };
  }
  return null;
}
