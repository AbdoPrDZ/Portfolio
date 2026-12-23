import type { Building } from "../schema.ts";
import { HALL, hasHall } from "./core.ts";
import { scatter } from "./flat.ts";
import { block, cutAll, rect, wide } from "./shapes.ts";
import type { Material, Part, Rect } from "./types.ts";

// The facade style `modules`: a building as a system of parts. Shelves of stone go around each floor, upright blades
// stand on them in an uneven rhythm, and large framed boxes are pushed through both of them. It is only put on, like
// every other style: nobody can get there, and no wall or window is another one because of it.

export const SHELF = { out: 1.15, over: 0.42 };
const BLADE = { thick: 0.055, from: 0.78, to: 1.08, step: 0.75 };
/** The frame of a box, and the stone trough at its open side, which is full of plants. */
const FRAME = { thick: 0.34, lining: 0.05 };
export const TROUGH = { high: 0.62, deep: 0.62 };

/** A side of a building: along it goes `u`, and away from it `out`. */
export type Side = "front" | "back" | "left" | "right";

/** A framed box: on which side, from where to where along it, over which floors, and how far it stands out. */
type Box = {
  side: Side;
  from: number;
  to: number;
  /** The first floor in it, and the first one over it. */
  floors: [number, number];
  out: number;
  /** It goes on around the corner, so far along the side to its right. */
  turns?: number;
};

const put = (area: Rect, bottom: number, top: number, material: Material) =>
  block(area, bottom, top, { material, level: "shell", stops: "none" });

/** From a place on a side to a rectangle on the plan. */
export function on({ size }: Building, side: Side) {
  const [halfX, halfZ] = [size.width / 2, size.depth / 2];
  return (from: number, to: number, near: number, far: number): Rect =>
    side === "front"
      ? rect(from, to, halfZ + near, halfZ + far)
      : side === "back"
        ? rect(from, to, -halfZ - near, -halfZ - far)
        : side === "right"
          ? rect(halfX + near, halfX + far, from, to)
          : rect(-halfX - near, -halfX - far, from, to);
}
const lengthOf = ({ size }: Building, side: Side) =>
  side === "front" || side === "back" ? size.width : size.depth;

/** The boxes for a building with this many floors. They keep free of the hall in the middle of its front. */
export function boxesOf(building: Building): Box[] {
  const { size, floors } = building;
  const [halfX, halfZ] = [size.width / 2, size.depth / 2];
  const top = floors.length;
  const clear = hasHall(building) ? HALL.halfWidth + 0.9 : 4.6;
  if (top < 5) {
    return [
      { side: "front", from: -halfX - 0.4, to: -clear, floors: [1, top], out: 2.2 },
      { side: "right", from: -halfZ + 2, to: halfZ - 6, floors: [1, 2], out: 1.9 },
      { side: "left", from: -halfZ + 5, to: halfZ - 4, floors: [1, 2], out: 1.9 },
    ];
  }
  return [
    // Low and around the corner on one side of the hall, high on the other one.
    { side: "front", from: clear, to: halfX, floors: [1, 3], out: 2.7, turns: 12.4 },
    { side: "front", from: -halfX - 0.4, to: -clear, floors: [top - 3, top - 1], out: 2.5 },
    { side: "right", from: -halfZ + 1.6, to: -1.6, floors: [top - 2, top], out: 2.1 },
    { side: "left", from: -5.6, to: 7.6, floors: [1, 2], out: 2.1 },
    { side: "left", from: -halfZ + 1, to: -4.4, floors: [top - 2, top], out: 2.4 },
    { side: "back", from: 1.4, to: halfX - 1.6, floors: [2, 4], out: 2.2 },
  ];
}

/** The part of each side that a box takes, over which floors. */
function taken(building: Building, side: Side) {
  const half = building.size.depth / 2;
  return boxesOf(building).flatMap((box) => [
    ...(box.side === side ? [{ from: box.from, to: box.to, floors: box.floors }] : []),
    ...(box.turns && side === "right"
      ? [{ from: half - box.turns, to: half, floors: box.floors }]
      : []),
  ]);
}

type Heights = (level: number) => number;
const limitsOf = ({ floors }: Box, heightOf: Heights) =>
  [heightOf(floors[0]) - 0.46, heightOf(floors[1]) + 0.12] as const;

/** Troughs of earth: along the open side of each box on each of its floors, and on the roof. */
export type Trough = { area: Rect; bottom: number; high: number };

export function troughsOf(building: Building, levels: number[], roof: number): Trough[] {
  const heightOf: Heights = (level) => levels[level] ?? roof;
  const { style, crown } = building.facade;
  const all: Trough[] = [];
  for (const box of style === "modules" ? boxesOf(building) : []) {
    const { side, from, to, out, floors, turns } = box;
    const half = building.size.depth / 2;
    const [near, far] = [out - TROUGH.deep - 0.04, out - 0.04];
    const inside = turns ? to + out - 0.02 : to - FRAME.thick;
    for (let level = floors[0]; level < floors[1]; level++) {
      const isFirst = level === floors[0];
      const bottom = isFirst ? limitsOf(box, heightOf)[0] + FRAME.thick : heightOf(level) - 0.04;
      const { high } = TROUGH;
      all.push({ area: on(building, side)(from + FRAME.thick, inside, near, far), bottom, high });
      if (!turns) continue;
      const area = on(building, "right")(half - turns + FRAME.thick, half + near - 0.02, near, far);
      all.push({ area, bottom, high });
    }
  }
  if (crown === "terrace") {
    const [halfX, halfZ] = [building.size.width / 2, building.size.depth / 2];
    for (const side of [-1, 1]) {
      const edge = side * (halfX - 0.5);
      all.push(
        { area: rect(side * 7, edge, halfZ - 1.5, halfZ - 0.45), bottom: roof, high: 0.95 },
        { area: rect(edge, side * (halfX - 1.5), -2.6, halfZ - 1.6), bottom: roof, high: 0.95 },
      );
    }
  }
  return all;
}

function boxParts(building: Building, box: Box, heightOf: Heights): Part[] {
  const { side, from, to, out, floors, turns } = box;
  const half = building.size.depth / 2;
  const [low, high] = limitsOf(box, heightOf);
  const { thick, lining } = FRAME;
  const place = on(building, side);
  const other = on(building, "right");
  // A box around the corner: its front is longer, and it has a second leg.
  const end = turns ? to + out : to;
  const legs: Rect[] = [
    place(from, end, 0, out),
    ...(turns ? [other(half - turns, half, 0, out)] : []),
  ];
  const parts: Part[] = legs.flatMap((area) => [
    put(area, low, low + thick, "facade"),
    put(area, high - thick, high, "facade"),
    // Seen from below: the bottom of the box, and the ceiling in it.
    put(shrink(area, 0.16), low - 0.03, low, "soffit"),
    put(shrink(area, 0.02), high - thick - lining, high - thick, "soffit"),
  ]);
  const cheek = (area: Rect, inner: Rect) => [
    put(area, low + thick, high - thick, "facade"),
    put(inner, low + thick, high - thick - lining, "soffit"),
  ];
  parts.push(
    ...cheek(place(from, from + thick, 0, out), place(from + thick, from + thick + lining, 0, out)),
  );
  if (turns) {
    const start = half - turns;
    parts.push(
      ...cheek(
        other(start, start + thick, 0, out),
        other(start + thick, start + thick + lining, 0, out),
      ),
      // One slim post carries the corner.
      put(place(end - 0.42, end - 0.24, out - 0.42, out - 0.24), low + thick, high - thick, "trim"),
    );
  } else {
    parts.push(
      ...cheek(place(to - thick, to, 0, out), place(to - thick - lining, to - thick, 0, out)),
    );
  }
  // Its floors, with a line of lamps over each of them.
  const inside = turns ? end - 0.02 : to - thick;
  for (let level = floors[0]; level < floors[1]; level++) {
    if (level > floors[0]) {
      const foot = heightOf(level) - 0.32;
      for (const area of legs) parts.push(put(shrink(area, 0.03), foot, foot + 0.28, "facade"));
    }
    const ceiling = level + 1 === floors[1] ? high - thick - lining : heightOf(level + 1) - 0.32;
    parts.push(
      put(
        place(from + 0.9, (turns ? to : inside) - 0.6, 0.62, 0.7),
        ceiling - 0.03,
        ceiling,
        "lamp",
      ),
    );
  }
  return parts;
}
const shrink = ({ x0, x1, z0, z1 }: Rect, by: number) => rect(x0 + by, x1 - by, z0 + by, z1 - by);

/** What is left of a stretch when others are taken out of it. */
function without(from: number, to: number, holes: { from: number; to: number }[]) {
  return cutAll(
    rect(from, to, 0, 1),
    holes.map((hole) => rect(hole.from, hole.to, -1, 2)),
  )
    .filter((piece) => wide(piece) > 0.05)
    .map(({ x0, x1 }) => ({ from: x0, to: x1 }));
}

/** The shelves around each floor, and the blades between them. */
function shelves(building: Building, levels: number[], roof: number): Part[] {
  const hall = hasHall(building);
  const heights = [...levels, roof];
  const parts: Part[] = [];
  for (const side of ["front", "back", "left", "right"] as const) {
    const place = on(building, side);
    const half = lengthOf(building, side) / 2;
    const isLong = side === "front" || side === "back";
    // The shelves of the front and the back go around the corners.
    const reach = isLong ? half + SHELF.out : half;
    const boxes = taken(building, side);
    const open =
      hall && side === "front" ? [{ from: -HALL.halfWidth - 0.5, to: HALL.halfWidth + 0.5 }] : [];
    heights.slice(1).forEach((height, i) => {
      const level = i + 1;
      // A shelf that would lie in a box, or right at its edge, is left out.
      const holes = [
        ...open,
        ...boxes
          .filter(({ floors }) => level >= floors[0] && level <= floors[1])
          .map(({ from, to }) => ({
            from: from <= -half ? -reach : from,
            to: to >= half ? reach : to,
          })),
      ];
      for (const { from, to } of without(-reach, reach, holes)) {
        const edge = 0.16;
        parts.push(
          put(place(from, to, 0.08, SHELF.out - edge), height - 0.28, height - 0.06, "facade"),
          put(
            place(from, to, SHELF.out - edge, SHELF.out),
            height - SHELF.over + 0.02,
            height + 0.06,
            "facade",
          ),
          put(place(from, to, 0.08, SHELF.out - edge), height - 0.32, height - 0.28, "soffit"),
        );
      }
      if (level === levels.length) return;
      const next = heights[level + 1]!;
      const closed = [
        ...open,
        ...boxes.filter(({ floors }) => level >= floors[0] && level < floors[1]),
      ];
      const random = scatter(level * 17 + { front: 1, back: 2, left: 3, right: 5 }[side]);
      for (const { from, to } of without(-half, half, closed)) {
        const count = Math.floor((to - from) / BLADE.step);
        const step = (to - from) / Math.max(count, 1);
        let last = 0;
        for (let k = 0; k <= count; k++) {
          // Never two gaps of more than three steps, and always a blade at the ends.
          const isEnd = k === 0 || k === count;
          last += 1;
          if (!isEnd && last < 4 && random() < (side === "right" ? 0.42 : 0.6)) continue;
          last = 0;
          const at = Math.min(to - 0.1, Math.max(from + 0.1, from + k * step));
          parts.push(
            put(
              place(at - BLADE.thick / 2, at + BLADE.thick / 2, BLADE.from, BLADE.to),
              height + 0.02,
              next - SHELF.over + 0.04,
              "trim",
            ),
          );
        }
      }
    });
  }
  return parts;
}

/** Two tall blades of stone and a beam: the frame of the hall, which is the face of the building. */
function gate(building: Building, roof: number): Part[] {
  if (!hasHall(building)) return [];
  const place = on(building, "front");
  const [a, b, out, low, high] = [
    HALL.halfWidth + 0.02,
    HALL.halfWidth + 0.52,
    1.7,
    5.4,
    roof + 1.7,
  ];
  return [
    put(place(-b, -a, 0.08, out), low, high, "facade"),
    put(place(a, b, 0.08, out), low, high, "facade"),
    put(place(-a, a, 0.4, out), high - 0.5, high, "facade"),
    put(place(-a, a, 0.42, out - 0.02), high - 0.54, high - 0.5, "soffit"),
    // The cool line: once around the inner edge of the frame.
    put(place(-a, -a + 0.035, out - 0.22, out - 0.17), low, high - 0.54, "signal"),
    put(place(a - 0.035, a, out - 0.22, out - 0.17), low, high - 0.54, "signal"),
  ];
}

export const modules = (building: Building, levels: number[], roof: number): Part[] => {
  const heightOf = (level: number) => levels[level] ?? roof;
  return [
    ...shelves(building, levels, roof),
    ...boxesOf(building).flatMap((box) => boxParts(building, box, heightOf)),
    ...gate(building, roof),
    ...troughsOf(building, levels, roof).map(({ area, bottom, high }) =>
      put(area, bottom, bottom + high, "trim"),
    ),
  ];
};

/** The garden on the roof: a house of glass, a roof of blades over the terrace, and the tower of the stairs. */
export function terrace({ size, core }: Building, roof: number): Part[] {
  const [halfX, halfZ] = [size.width / 2, size.depth / 2];
  const flip = core === "back-right" || core === "right" ? -1 : 1;
  const area = (x0: number, x1: number, z0: number, z1: number) =>
    rect(x0 * flip, x1 * flip, z0, z1);
  const back = -halfZ;
  const parts: Part[] = [
    // The tower of the stairs and elevators stands over everything, with one line of light.
    put(area(-halfX + 0.1, -halfX + 8.4, back + 0.1, back + 4.1), roof, roof + 6.4, "core"),
    put(area(-halfX, -halfX + 8.5, back, back + 4.2), roof + 6.4, roof + 6.62, "trim"),
    put(
      area(-halfX + 7.5, -halfX + 7.56, back + 4.1, back + 4.16),
      roof + 0.6,
      roof + 6.2,
      "signal",
    ),
  ];
  // The house: a floor of glass with a wide flat roof.
  const house = { x0: -halfX + 9.6, x1: halfX - 3.4, z0: back + 1.6, z1: back + 9.2 };
  const high = roof + 3.5;
  parts.push(
    put(area(house.x0, house.x1, house.z0, house.z1), roof, roof + 0.22, "stone"),
    put(
      area(house.x0 - 1.1, house.x1 + 1.5, house.z0 - 0.6, house.z1 + 1.7),
      high,
      high + 0.3,
      "facade",
    ),
    put(
      area(house.x0 - 1, house.x1 + 1.4, house.z0 - 0.5, house.z1 + 1.6),
      high - 0.05,
      high,
      "soffit",
    ),
  );
  const pane = (x0: number, x1: number, z0: number, z1: number) =>
    parts.push(put(area(x0, x1, z0, z1), roof + 0.22, high - 0.05, "glass"));
  const steps = Math.round((house.x1 - house.x0) / 2.6);
  for (let i = 0; i < steps; i++) {
    const long = (house.x1 - house.x0) / steps;
    const [x0, x1] = [house.x0 + i * long, house.x0 + (i + 1) * long];
    pane(x0 + 0.05, x1 - 0.05, house.z1 - 0.06, house.z1);
    parts.push(
      put(area(x1 - 0.05, x1 + 0.05, house.z1 - 0.14, house.z1 + 0.04), roof, high - 0.05, "trim"),
    );
  }
  for (const x of [house.x0, house.x1 - 0.06]) pane(x, x + 0.06, house.z0 + 0.1, house.z1 - 0.1);
  parts.push(put(area(house.x0, house.x1, house.z0, house.z0 + 0.2), roof, high, "stone"));
  // A roof of thin blades over the front of the terrace, on the side of the house.
  const shade = { x0: 7.2, x1: halfX - 0.5, z0: house.z1 + 2.4, z1: halfZ + 0.9 };
  const top = roof + 3.35;
  for (const x of [shade.x0, shade.x1 - 0.14]) {
    parts.push(put(area(x, x + 0.14, shade.z0, shade.z1), top, top + 0.28, "trim"));
    for (const z of [shade.z0 + 0.2, halfZ - 0.9])
      parts.push(put(area(x, x + 0.14, z, z + 0.14), roof, top, "trim"));
  }
  const blades = Math.floor((shade.z1 - shade.z0) / 0.42);
  for (let i = 0; i <= blades; i++) {
    const z = shade.z0 + ((shade.z1 - shade.z0 - 0.06) * i) / blades;
    parts.push(
      put(area(shade.x0 - 0.5, shade.x1 + 0.5, z, z + 0.06), top + 0.28, top + 0.46, "trim"),
    );
  }
  return parts;
}
