import { place, vec, type Vec3 } from "../../sim/space.ts";
import type { Solid } from "../../sim/world.ts";
import { OBJECT_SIZES } from "./free.ts";
import type { Bay, Layout } from "./types.ts";

export type Ground = { at: Vec3; heading: number };

/** Low enough to step over, and high enough for a sensor. */
export const KERB = { high: 0.32, thick: 0.25 };
/** Where the visitor uses an exhibit that lies in the open: before the middle of its near side. */
export const CONSOLE = { width: 1.7, height: 1.05, depth: 0.55, gap: 0.55 };
/** The board beside it, from the middle of the near side. */
export const TOTEM_AT = { x: -2.6, z: 0.95 };
/** What stands at such an exhibit for ever, around its middle and on its floor: a kerb and the console. */
export function openParts({ width, depth }: Pick<Bay, "width" | "depth">) {
  const { high, thick } = KERB;
  const [x, z] = [width / 2 + thick / 2, depth / 2 + thick / 2];
  return [
    { at: vec(0, 0, -z), size: vec(width + thick * 2, high, thick) },
    { at: vec(0, 0, z), size: vec(width + thick * 2, high, thick) },
    { at: vec(-x, 0, 0), size: vec(thick, high, depth) },
    { at: vec(x, 0, 0), size: vec(thick, high, depth) },
    {
      at: vec(0, 0, depth / 2 + thick + CONSOLE.gap),
      size: vec(CONSOLE.width, CONSOLE.height, CONSOLE.depth),
    },
    { at: vec(TOTEM_AT.x, 0, depth / 2 + TOTEM_AT.z), size: vec(1.7, 2.8, 0.1) },
  ];
}

/** What people bump into at a building that nobody can enter: one block, and what stands before its walls. */
export function outsideSolids({ building, parts, roof }: Layout, ground: Ground): Solid[] {
  const { width, depth } = building.size;
  const isBefore = ({ at }: { at: Vec3 }) =>
    Math.abs(at.x) > width / 2 || Math.abs(at.z) > depth / 2;
  const block = { stops: "wall" as const, at: vec(0, roof / 2, 0), size: vec(width, roof, depth) };
  const before = parts.filter((part) => part.level === "shell" && isBefore(part));
  return [block, ...before].flatMap((part) =>
    part.stops === "none"
      ? []
      : [
          {
            kind: part.stops,
            at: place(part.at, ground.at, ground.heading),
            size: part.size,
            heading: ground.heading,
          },
        ],
  );
}

/** Everything that people bump into, in the city. It comes from the same list that is drawn. */
export function solidsOf(layout: Layout, ground: Ground): Solid[] {
  const world = (at: Vec3) => place(at, ground.at, ground.heading);
  return [
    ...layout.parts.flatMap(({ stops, at, size, heading = 0, slope }) =>
      stops === "none"
        ? []
        : [
            {
              kind: stops,
              at: world(at),
              size,
              heading: heading + ground.heading,
              ...(slope !== undefined && { slope }),
            },
          ],
    ),
    ...layout.bays.flatMap((bay) => {
      const { at, heading, width, depth, height } = bay;
      const solid = (local: Vec3, size: Vec3): Solid => ({
        kind: "barrier",
        at: world(place(vec(local.x, local.y + size.y / 2, local.z), at, heading)),
        size,
        heading: heading + ground.heading,
      });
      if (!bay.open) return solid(vec(), vec(width, height, depth));
      return openParts(bay).map(({ at: local, size }) => solid(local, size));
    }),
    ...layout.furniture.flatMap(({ role, at, heading }) => {
      const { width, depth, height, flat } = OBJECT_SIZES[role];
      if (flat) return [];
      return [
        {
          kind: "barrier" as const,
          at: world(vec(at.x, at.y + height / 2, at.z)),
          size: vec(width, height, depth),
          heading: heading + ground.heading,
        },
      ];
    }),
  ];
}
