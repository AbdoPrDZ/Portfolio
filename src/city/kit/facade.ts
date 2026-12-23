import type { Building } from "../schema.ts";
import { HALL, hasHall } from "./core.ts";
import { modules, terrace } from "./modules.ts";
import { block, rect } from "./shapes.ts";
import type { Material, Part, Rect } from "./types.ts";

// What makes buildings different from outside. It is only put on: walls, windows, paths and collisions stay the
// same whatever a building has here.

/** The wall over a window is this high above its floor. */
const LINTEL = 3.45;
const PARAPET = 0.9;

/** Something on the outside or on the roof. Nobody can get there. */
const put = (area: Rect, bottom: number, top: number, material: Material) =>
  block(area, bottom, top, { material, level: "shell", stops: "none" });

/** Blades that stand out of the wall between the windows, from the first floor to the roof. */
function fins({ size }: Building, from: number, to: number, between: number[][], hall: boolean) {
  const [halfX, halfZ] = [size.width / 2, size.depth / 2];
  const [front, side] = between as [number[], number[]];
  const [thick, out] = [0.09, 0.42];
  return [
    ...front.flatMap((x) => [
      ...(hall && Math.abs(x) < HALL.halfWidth + 0.3
        ? []
        : [put(rect(x - thick, x + thick, halfZ, halfZ + out), from, to, "trim")]),
      put(rect(x - thick, x + thick, -halfZ - out, -halfZ), from, to, "trim"),
    ]),
    ...side.flatMap((z) =>
      [-1, 1].map((way) =>
        put(rect(way * halfX, way * (halfX + out), z - thick, z + thick), from, to, "trim"),
      ),
    ),
  ];
}

/** A roof over each row of windows that keeps the sun out. */
function shades({ size }: Building, floors: number[], hall: boolean) {
  const [halfX, halfZ] = [size.width / 2, size.depth / 2];
  const out = 0.7;
  return floors.flatMap((floor) => {
    const [low, high] = [floor + LINTEL, floor + LINTEL + 0.09];
    const front = hall
      ? [rect(-halfX - out, -HALL.halfWidth, halfZ, halfZ + out)].concat(
          rect(HALL.halfWidth, halfX + out, halfZ, halfZ + out),
        )
      : [rect(-halfX - out, halfX + out, halfZ, halfZ + out)];
    return [
      ...front,
      rect(-halfX - out, halfX + out, -halfZ - out, -halfZ),
      rect(-halfX - out, -halfX, -halfZ, halfZ),
      rect(halfX, halfX + out, -halfZ, halfZ),
    ].map((area) => put(area, low, high, "metal"));
  });
}

/** What a tower wears on its roof, so it is known from far away. The elevator never goes there. */
function crown(building: Building, roof: number): Part[] {
  const { size, facade } = building;
  if (facade.crown === "terrace") return terrace(building, roof);
  const [halfX, halfZ] = [size.width / 2, size.depth / 2];
  if (facade.crown === "ring") {
    const [x, z, low, high] = [halfX - 1.2, halfZ - 1.2, roof + 2.5, roof + 3.1];
    const posts = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((k) => [i * x, k * z] as const));
    return [
      ...posts
        .filter(([px, pz]) => px || pz)
        .map(([px, pz]) => put(rect(px - 0.1, px + 0.1, pz - 0.1, pz + 0.1), roof, low, "trim")),
      put(rect(-x - 0.3, x + 0.3, z - 0.3, z + 0.3), low, high, "accent"),
      put(rect(-x - 0.3, x + 0.3, -z - 0.3, -z + 0.3), low, high, "accent"),
      put(rect(-x - 0.3, -x + 0.3, -z + 0.3, z - 0.3), low, high, "accent"),
      put(rect(x - 0.3, x + 0.3, -z + 0.3, z - 0.3), low, high, "accent"),
    ];
  }
  if (facade.crown === "blades") {
    return [-1, 1].flatMap((way) => {
      const area = rect(way * (halfX - 2.2), way * (halfX - 1.8), -halfZ + 1.5, halfZ - 1.5);
      return [put(area, roof, roof + 5, "trim"), put(area, roof + 5, roof + 5.5, "accent")];
    });
  }
  if (facade.crown === "steps") {
    // Only over the back half: in front of it a large building has a roof of glass.
    const step = (inset: number, bottom: number, high: number) => {
      const area = rect(-halfX + inset, halfX - inset, -halfZ + inset * 0.6, -0.6);
      const edge = rect(area.x0 - 0.1, area.x1 + 0.1, area.z0 - 0.1, area.z1 + 0.1);
      return [
        put(area, bottom, bottom + high, "facade"),
        put(edge, bottom + high, bottom + high + 0.3, "accent"),
      ];
    };
    return [...step(3, roof, 2.6), ...step(6.5, roof + 2.9, 2)];
  }
  // Machines, as on every roof.
  return [
    put(rect(-halfX + 2, -halfX + 4.6, -halfZ + 2, -halfZ + 4), roof, roof + 1.5, "metal"),
    put(rect(-halfX + 5.2, -halfX + 6.8, -halfZ + 2, -halfZ + 3.6), roof, roof + 1.1, "metal"),
  ];
}

export function facadeOf(
  building: Building,
  levels: number[],
  roof: number,
  /** Where the walls between the windows are: along the front, and along the sides. */
  between: [front: number[], side: number[]],
): Part[] {
  const { style } = building.facade;
  const hall = hasHall(building);
  const upper = levels.slice(1);
  const onWalls =
    style === "fins"
      ? fins(building, upper[0]! - 0.4, roof + PARAPET + 0.25, between, hall)
      : style === "shades"
        ? shades(building, upper, hall)
        : style === "modules"
          ? modules(building, levels, roof)
          : [];
  return [...onWalls, ...crown(building, roof)];
}
