import type { Point } from "../plan.ts";
import type { Rect } from "./types.ts";

// Pieces of flat ground. Every one is a list of corners without a hollow, so it can be drawn as a fan.

/** Turns "metres to the right, metres ahead" of somebody who looks along `front` into a place in the city. */
export type Frame = (across: number, along: number) => Point;
export const frame =
  ([ox, oy]: Point, [fx, fy]: Point): Frame =>
  (across, along) => [ox + fy * across + fx * along, oy - fx * across + fy * along];

/** A rectangle: `x` of the area is to the right, and `z` is ahead. */
export const flatRect = (at: Frame, { x0, x1, z0, z1 }: Rect): Point[] => [
  at(x0, z0),
  at(x1, z0),
  at(x1, z1),
  at(x0, z1),
];

/** Degrees that a straight side of a round piece may cover. */
const FINE = (4 * Math.PI) / 180;

/** A part of a ring between two angles. Each angle may depend on the distance from the middle. */
export function arc(
  r0: number,
  r1: number,
  from: (r: number) => number,
  to: (r: number) => number,
): Point[][] {
  const count = Math.max(1, Math.ceil((to(r1) - from(r1)) / FINE));
  const at = (r: number, i: number): Point => {
    const angle = from(r) + ((to(r) - from(r)) * i) / count;
    return [Math.cos(angle) * r, Math.sin(angle) * r];
  };
  return Array.from({ length: count }, (_, i) => [
    at(r0, i),
    at(r1, i),
    at(r1, i + 1),
    at(r0, i + 1),
  ]);
}

/**
 * A straight way through a ring, from `c0` to `c1` metres to the right of its middle line. `end` replaces the
 * round outer edge with a straight one, where a street begins.
 */
export function lane(
  at: Frame,
  r0: number,
  r1: number,
  c0: number,
  c1: number,
  end?: number,
): Point[][] {
  const count = Math.max(1, Math.ceil((c1 - c0) / 2));
  const c = (i: number) => c0 + ((c1 - c0) * i) / count;
  const on = (r: number, x: number) => Math.sqrt(r * r - x * x);
  return Array.from({ length: count }, (_, i) => [
    at(c(i), on(r0, c(i))),
    at(c(i + 1), on(r0, c(i + 1))),
    at(c(i + 1), end ?? on(r1, c(i + 1))),
    at(c(i), end ?? on(r1, c(i))),
  ]);
}

/** Numbers that look random and are the same every time, so nobody finds a tree in another place tomorrow. */
export function scatter(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}
