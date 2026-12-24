// The things from which the inside of the car is built: cushions, tubes, rings and plates. All of them are calculated.
// A point knows what it is made of, and gets its light later.

import { partPlace, type CarPart } from "../../src/scene/car/parts.ts";
import type { Shape } from "./simplify.ts";
import { facing, turned, type Profile } from "./turned.ts";

export type V3 = [number, number, number];

export const empty = (): Shape => ({ places: [], lights: [], pictures: [], order: [] });
export const unit = (v: V3): V3 => {
  const long = Math.hypot(...v) || 1;
  return [v[0] / long, v[1] / long, v[2] / long];
};
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const plus = (a: V3, b: V3, much = 1): V3 => [
  a[0] + b[0] * much,
  a[1] + b[1] * much,
  a[2] + b[2] * much,
];
/** From 0 to 1, without a corner at both ends. */
export const soft = (from: number, to: number, x: number) => {
  const part = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return part * part * (3 - 2 * part);
};

/** All of them in one shape. */
export function together(shapes: Shape[]): Shape {
  const whole = empty();
  for (const { places, lights, pictures, order } of shapes) {
    const first = whole.places.length / 3;
    for (const v of places) whole.places.push(v);
    for (const v of lights) whole.lights.push(v);
    for (const v of pictures) whole.pictures.push(v);
    for (const i of order) whole.order.push(i + first);
  }
  return whole;
}

/** Without the points that no triangle uses. */
export function tidy({ places, lights, pictures, order }: Shape): Shape {
  const out = empty();
  const known = new Map<number, number>();
  for (const point of order) {
    let own = known.get(point);
    if (own === undefined) {
      own = known.size;
      known.set(point, own);
      out.places.push(...places.slice(point * 3, point * 3 + 3));
      out.lights.push(...lights.slice(point * 3, point * 3 + 3));
      out.pictures.push(...pictures.slice(point * 2, point * 2 + 2));
    }
    out.order.push(own);
  }
  return out;
}

/** The same thing on the other side of the car. */
export function mirrored(shape: Shape): Shape {
  const turn = (all: number[]) => all.map((v, i) => (i % 3 ? v : -v));
  const order = shape.order.map((_, i) => shape.order[i - (i % 3) + [0, 2, 1][i % 3]!]!);
  return { ...shape, places: turn(shape.places), lights: turn(shape.lights), order };
}
export const onBothSides = (shapes: Shape[]) => [...shapes, ...shapes.map(mirrored)];

/** Turned around the axes x, y and z, one after another, and then put to its place. */
export function moved(shape: Shape, at: V3, turn: V3 = [0, 0, 0]): Shape {
  const pairs = turn.map((angle) => [Math.sin(angle), Math.cos(angle)] as const);
  const turnedTo = (v: V3): V3 => {
    let [x, y, z] = v;
    const [[sx, cx], [sy, cy], [sz, cz]] = pairs as [
      readonly [number, number],
      readonly [number, number],
      readonly [number, number],
    ];
    [y, z] = [y * cx - z * sx, y * sx + z * cx];
    [x, z] = [x * cy + z * sy, z * cy - x * sy];
    [x, y] = [x * cz - y * sz, x * sz + y * cz];
    return [x, y, z];
  };
  const all = (from: number[], by: V3) => {
    const out: number[] = [];
    for (let i = 0; i < from.length; i += 3)
      out.push(...plus(turnedTo([from[i]!, from[i + 1]!, from[i + 2]!]), by));
    return out;
  };
  return { ...shape, places: all(shape.places, at), lights: all(shape.lights, [0, 0, 0]) };
}

/** A flat piece with four corners that looks to one side, in some smaller pieces, so the light can change along it. */
export function plate(
  shape: Shape,
  corners: [V3, V3, V3, V3],
  looks: V3,
  part: CarPart,
  across = 1,
) {
  const [a, b, c, d] = corners;
  const at = (from: V3, to: V3, share: number) =>
    from.map((v, i) => v + (to[i]! - v) * share) as V3;
  for (let i = 0; i < across; i++) {
    const first = shape.places.length / 3;
    const [from, to] = [i / across, (i + 1) / across];
    for (const one of [at(a, b, from), at(a, b, to), at(d, c, to), at(d, c, from)]) {
      shape.places.push(...one);
      shape.lights.push(...looks);
      shape.pictures.push(partPlace(part), 1);
    }
    shape.order.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
}

/** So many pieces make a round edge from one side of a box to its corner. Nobody sees it on a small one. */
const edgeOf = (round: number) => (round > 0.012 ? 2 : 1);
export type Side = "left" | "right" | "top" | "bottom" | "front" | "back";
const SIDES: [Side, axis: 0 | 1 | 2, sign: 1 | -1][] = [
  ["left", 0, 1],
  ["right", 0, -1],
  ["top", 1, 1],
  ["bottom", 1, -1],
  ["front", 2, 1],
  ["back", 2, -1],
];

/**
 * A box with round edges around 0: x to the left of the car, y up, z to its front. It has so many `parts` along each
 * axis. `bend` moves its points, so it becomes a cushion or a hood, and the light follows it. Sides that nobody sees can
 * be left out.
 */
export function block(
  size: V3,
  round: number,
  part: CarPart,
  {
    parts = [1, 1, 1],
    bend = (at) => at,
    without = [],
  }: { parts?: V3; bend?: (at: V3) => V3; without?: Side[] } = {},
): Shape {
  const shape = empty();
  const half = size.map((v) => v / 2) as V3;
  const r = Math.min(round, ...half);
  const pieces = edgeOf(r);
  const stations = half.map((h, axis) => {
    const inner = h - r;
    const edge = Array.from(
      { length: pieces },
      (_, i) => inner + r * Math.tan((Math.PI / 4) * (1 - i / pieces)),
    );
    const count = parts[axis]!;
    const between = Array.from({ length: count + 1 }, (_, i) => -inner + (2 * inner * i) / count);
    return [...edge.map((v) => -v), ...between, ...edge.reverse()];
  });
  /** The light on a bent surface: two short ways along it, and what stands upright on both. */
  const lightAt = (at: V3, looks: V3): V3 => {
    const one = unit(cross(looks, Math.abs(looks[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]));
    const two = cross(looks, one);
    const step = 1e-4;
    const way = (along: V3) => plus(bend(plus(at, along, step)), bend(plus(at, along, -step)), -1);
    return unit(cross(way(one), way(two)));
  };
  for (const [name, axis, sign] of SIDES) {
    if (without.includes(name)) continue;
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3] as [0 | 1 | 2, 0 | 1 | 2];
    const [us, vs] = [stations[u]!, stations[v]!];
    const first = shape.places.length / 3;
    for (const b of vs)
      for (const a of us) {
        const on: V3 = [0, 0, 0];
        [on[axis], on[u], on[v]] = [half[axis] * sign, a, b];
        const core = on.map((n, i) => Math.min(half[i]! - r, Math.max(r - half[i]!, n))) as V3;
        const looks = unit(plus(on, core, -1));
        const at = plus(core, looks, r);
        shape.places.push(...bend(at));
        shape.lights.push(...lightAt(at, looks));
        shape.pictures.push(partPlace(part), 1);
      }
    for (let j = 0; j + 1 < vs.length; j++)
      for (let i = 0; i + 1 < us.length; i++) {
        const a = first + j * us.length + i;
        const b = a + us.length;
        shape.order.push(a, a + 1, b, a + 1, b + 1, b);
      }
  }
  return facing(shape);
}

/**
 * A tube along some points. It is as wide as `[across, up]`, which can change on its way from 0 to 1: a belt is a flat
 * one. `isRing` joins its end with its beginning.
 */
export function tube(
  points: V3[],
  width: number | [number, number] | ((way: number) => [number, number]),
  part: CarPart,
  { sides = 6, up = [0, 1, 0] as V3, isRing = false } = {},
): Shape {
  const shape = empty();
  const count = points.length;
  const last = isRing ? count : count - 1;
  const at = (i: number) =>
    isRing ? points[(i + count) % count]! : points[Math.max(0, Math.min(count - 1, i))]!;
  for (let i = 0; i <= last; i++) {
    const own = at(i);
    const along = unit(plus(at(i + 1), at(i - 1), -1));
    const across = unit(cross(up, along));
    const high = cross(along, across);
    const [a, b] =
      typeof width === "function"
        ? width(i / last)
        : typeof width === "number"
          ? [width, width]
          : width;
    for (let k = 0; k <= sides; k++) {
      const angle = (k / sides) * Math.PI * 2;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      shape.places.push(...plus(plus(own, across, cos * a), high, sin * b));
      shape.lights.push(...unit(plus(plus([0, 0, 0], across, cos * b), high, sin * a)));
      shape.pictures.push(partPlace(part), 1);
    }
  }
  const row = sides + 1;
  for (let i = 0; i < last; i++)
    for (let k = 0; k < sides; k++) {
      const a = i * row + k;
      shape.order.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
  if (!isRing)
    for (const [end, way] of [
      [0, -1],
      [last, 1],
    ] as const) {
      const first = shape.places.length / 3;
      const looks = unit(plus(at(end + 1), at(end - 1), -1)).map((v) => v * way) as V3;
      for (let k = 0; k < sides; k++) {
        shape.places.push(...shape.places.slice((end * row + k) * 3, (end * row + k) * 3 + 3));
        shape.lights.push(...looks);
        shape.pictures.push(partPlace(part), 1);
      }
      for (let k = 2; k < sides; k++) shape.order.push(first, first + k - 1, first + k);
    }
  return facing(shape);
}

/** A ring around the z axis. */
export function ring(radius: number, thick: number, part: CarPart, parts = 24, sides = 6): Shape {
  const points = Array.from({ length: parts }, (_, i): V3 => {
    const angle = (i / parts) * Math.PI * 2;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius, 0];
  });
  return tube(points, thick, part, { sides, up: [0, 0, 1], isRing: true });
}

/** Something turned that looks to the back of the car, to the driver: knobs, buttons and what lies behind a ring. */
export const knob = (profile: Profile, part: CarPart, parts = 20): Shape =>
  moved(facing(turned(profile, parts, [partPlace(part), 1])), [0, 0, 0], [0, Math.PI / 2, 0]);
/** A flat round plate that looks to the back. */
export const disc = (radius: number, part: CarPart, parts = 20): Shape =>
  knob(
    [
      [0.0005, radius],
      [0.0005, 0],
    ],
    part,
    parts,
  );
