import { ramp, type Solid } from "../world.ts";
import type { Vec3 } from "../space.ts";
import type { Level } from "./level.ts";

const box = (kind: Solid["kind"], at: Vec3, size: Vec3, heading = 0): Solid => ({
  kind,
  at,
  size,
  heading,
});
const wall = (x: number, z: number, width: number, depth: number, height = 3, bottom = 0) =>
  box("wall", { x, y: bottom + height / 2, z }, { x: width, y: height, z: depth });

/** The size of the walled ground. */
export const GROUND = 44;
/** The slopes in degrees, from left to right. The last one is too steep to walk up. */
export const SLOPES = [15, 30, 45, 60];
export const PLACES = {
  /** In front of each ramp, looking up along it. */
  ramps: SLOPES.map((_, i) => ({ x: -15 + i * 5, y: 0, z: 4 })),
  stairs: { x: 8, y: 0, z: 4 },
  upstairs: { x: 8, y: 3, z: 14.5 },
  /** In front of the small house, whose door is 0.9 m wide. */
  door: { x: -12, y: 0, z: -4 },
  house: { x: -12, y: 0, z: -10 },
  /** Under a ceiling at 2.1 m. */
  low: { x: 4, y: 0, z: -11 },
  /** In front of steps of 0.15, 0.3 and 0.6 m. The last one needs a jump. */
  steps: [0.15, 0.3, 0.6].map((height, i) => ({ x: 12 + i * 3, y: height, z: -9 })),
};

const LENGTH = 7;
const slopes = SLOPES.map((angle, i) => {
  const { x } = PLACES.ramps[i]!;
  const rise = Math.min(3, Math.tan((angle * Math.PI) / 180) * LENGTH);
  const run = rise / Math.tan((angle * Math.PI) / 180);
  return [
    ramp({ x, y: 0, z: 6 }, { x, y: rise, z: 6 + run }, 3),
    box("ground", { x, y: rise / 2, z: 6 + run + 1.5 }, { x: 3, y: rise, z: 3 }),
  ];
}).flat();

const stairs = [
  { ...ramp({ x: 8, y: 0, z: 6 }, { x: 8, y: 3, z: 11.4 }, 2.4), unseen: true },
  box("ground", { x: 8, y: 1.5, z: 14.4 }, { x: 6, y: 3, z: 6 }),
];

const treads = Array.from({ length: 18 }, (_, i) =>
  box(
    "stairs",
    { x: 8, y: (i * 3) / 36 + 1 / 24, z: 6.15 + i * 0.3 },
    { x: 2.4, y: (i * 3) / 18 + 1 / 12, z: 0.3 },
  ),
);

const house = [
  wall(-12, -14, 8, 0.3),
  wall(-16, -10, 0.3, 8),
  wall(-8, -10, 0.3, 8),
  wall(-14.225, -6, 3.55, 0.3),
  wall(-9.775, -6, 3.55, 0.3),
  wall(-12, -6, 0.9, 0.3, 0.8, 2.2),
  box("wall", { x: -12, y: 3.1, z: -10 }, { x: 8.3, y: 0.2, z: 8.3 }),
];

const low = [
  box("wall", { x: 4, y: 2.25, z: -11 }, { x: 6, y: 0.3, z: 6 }),
  wall(1.15, -11, 0.3, 6, 2.1),
  wall(6.85, -11, 0.3, 6, 2.1),
];

const steps = PLACES.steps.map(({ x, y }) =>
  box("ground", { x, y: y / 2, z: -10 }, { x: 2.4, y, z: 4 }),
);

const solids: Solid[] = [
  box("ground", { x: 0, y: -0.5, z: 0 }, { x: GROUND, y: 1, z: GROUND }),
  // Higher than a long jump from the highest thing on it.
  wall(0, -GROUND / 2, GROUND, 0.5, 8),
  wall(0, GROUND / 2, GROUND, 0.5, 8),
  wall(-GROUND / 2, 0, 0.5, GROUND, 8),
  wall(GROUND / 2, 0, 0.5, GROUND, 8),
  ...slopes,
  ...stairs,
  ...house,
  ...low,
  ...steps,
];

/** A place to try out movement: ramps, stairs, narrow doors and low ceilings. */
export const playground: Level = {
  solids,
  draw: [...solids.filter(({ unseen }) => !unseen), ...treads],
  start: { at: { x: 3.2, y: 0, z: -2 }, heading: 0 },
};
