import { footprint } from "@/city/kit/bays";
import type { ExhibitPlace } from "@/sim/interaction/exhibits";
import type { Level } from "@/sim/levels/level";
import { vec } from "@/sim/space";
import type { Solid } from "@/sim/world";
import { examples } from "./examples";

const ROW = 11;
const COLUMN = 9.5;

/** A long hall with one row for each type of exhibit. */
export const places: ExhibitPlace[] = examples.flatMap((row, i) =>
  row.map(({ id, content }, k): ExhibitPlace => ({
    id,
    at: vec((k - 1) * COLUMN, 0, -i * ROW),
    heading: 0,
    ...footprint(content.type, 7),
    content,
  })),
);

const length = examples.length * ROW + 20;
const floor: Solid = {
  kind: "ground",
  at: vec(0, -0.5, 14 - length / 2),
  size: vec(40, 1, length),
};
const screens: Solid[] = examples.map((_, i) => ({
  kind: "wall",
  at: vec(0, 1.7, -i * ROW - 2.4),
  size: vec(30, 3.4, 0.2),
}));

export const hall: Level = {
  solids: [
    floor,
    ...screens,
    ...places.map(({ at, width, depth, height }): Solid => ({
      kind: "barrier",
      at: vec(at.x, height / 2, at.z),
      size: vec(width, height, depth),
    })),
  ],
  draw: [floor, ...screens],
  start: { at: vec(0, 0, 6.5), heading: Math.PI },
  exhibits: places,
};
