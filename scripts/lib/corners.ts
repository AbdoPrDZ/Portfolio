// Looks at a model from many sides. So it knows what nobody ever sees, and how much light of the sky gets into each
// corner: under a car, behind a grille, in a gap it is dark.

import type { Shape } from "./simplify.ts";

type V3 = [number, number, number];
/** Points of the picture from each side, to a side, and how far a point may lie behind the first thing, in metres. */
const SIZE = 640;
const NEAR = 0.012;
/** So many triangles deep the hidden side of what is seen stays. */
const RINGS = 4;
/** So much light comes from the street to what looks down. */
const GROUND = 0.35;

/** Directions that are spread evenly over a ball, or over its upper half. */
function sides(count: number, isBall: boolean): V3[] {
  return Array.from({ length: count }, (_, i): V3 => {
    const y = isBall ? 1 - ((i + 0.5) / count) * 2 : 1 - (i + 0.5) / count;
    const [r, angle] = [Math.sqrt(1 - y * y), i * Math.PI * (3 - Math.sqrt(5))];
    return [Math.cos(angle) * r, y, Math.sin(angle) * r];
  });
}

type Look = {
  /** Where a point is in the picture, and how near it is. */
  at(x: number, y: number, z: number): V3;
  /** Whether nothing stands before a point that is there. */
  isFree(place: V3, slack: number): boolean;
  /** So many metres one point of the picture is wide. */
  wide: number;
};

/** The picture of some things from one side: how near the nearest one is at each point. */
function lookFrom(d: V3, things: Shape[], size: number): Look {
  const [ax, ay, az] = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u: V3 = [ay * d[2] - az * d[1], az * d[0] - ax * d[2], ax * d[1] - ay * d[0]];
  const long = Math.hypot(...u);
  for (let k = 0; k < 3; k++) u[k]! /= long;
  const v: V3 = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  const flat = things.map(({ places, order }) => {
    const at = new Float64Array(places.length);
    for (let i = 0; i < places.length; i += 3) {
      const [x, y, z] = [places[i]!, places[i + 1]!, places[i + 2]!];
      at[i] = x * u[0] + y * u[1] + z * u[2];
      at[i + 1] = x * v[0] + y * v[1] + z * v[2];
      at[i + 2] = x * d[0] + y * d[1] + z * d[2];
      x0 = Math.min(x0, at[i]!);
      x1 = Math.max(x1, at[i]!);
      y0 = Math.min(y0, at[i + 1]!);
      y1 = Math.max(y1, at[i + 1]!);
    }
    return { at, order };
  });
  const scale = (size - 5) / Math.max(x1 - x0, y1 - y0);
  const depth = new Float32Array(size * size).fill(-Infinity);
  for (const { at, order } of flat) {
    for (let t = 0; t < order.length; t += 3) {
      // Written out, because this runs a hundred million times.
      const a = order[t]! * 3;
      const b = order[t + 1]! * 3;
      const c = order[t + 2]! * 3;
      const px = (at[a]! - x0) * scale + 2;
      const qx = (at[b]! - x0) * scale + 2;
      const rx = (at[c]! - x0) * scale + 2;
      const left = Math.ceil(Math.min(px, qx, rx));
      const right = Math.floor(Math.max(px, qx, rx));
      if (left > right) continue;
      const py = (at[a + 1]! - y0) * scale + 2;
      const qy = (at[b + 1]! - y0) * scale + 2;
      const ry = (at[c + 1]! - y0) * scale + 2;
      const low = Math.ceil(Math.min(py, qy, ry));
      const high = Math.floor(Math.max(py, qy, ry));
      if (low > high) continue;
      const area = (qx - px) * (ry - py) - (rx - px) * (qy - py);
      if (Math.abs(area) < 1e-9) continue;
      for (let y = low; y <= high; y++) {
        for (let x = left; x <= right; x++) {
          const wb = ((x - px) * (ry - py) - (rx - px) * (y - py)) / area;
          const wc = ((qx - px) * (y - py) - (x - px) * (qy - py)) / area;
          if (wb < 0 || wc < 0 || wb + wc > 1) continue;
          const near = at[a + 2]! * (1 - wb - wc) + at[b + 2]! * wb + at[c + 2]! * wc;
          const i = y * size + x;
          if (near > depth[i]!) depth[i] = near;
        }
      }
    }
  }
  return {
    wide: 1 / scale,
    at: (x, y, z) => [
      (x * u[0] + y * u[1] + z * u[2] - x0) * scale + 2,
      (x * v[0] + y * v[1] + z * v[2] - y0) * scale + 2,
      x * d[0] + y * d[1] + z * d[2],
    ],
    isFree: ([x, y, near], slack) => near + slack >= depth[Math.round(y) * size + Math.round(x)]!,
  };
}

/**
 * The same shape without the triangles that nobody can see, from any side or from a little below. Some parts of a free
 * model are inside out, which only shows in a game: each part is turned to the side from which it is seen. `keeps` says
 * by its picture what stays in any case.
 */
export function outside(shape: Shape, keeps: (picture: number) => boolean = () => false): Shape {
  const { places, order } = shape;
  const count = order.length / 3;
  const lights = [...shape.lights];
  const names = new Map<string, number>();
  const spots = Array.from({ length: places.length / 3 }, (_, i) => {
    const key = [0, 1, 2].map((k) => Math.round(places[i * 3 + k]! * 1e5)).join(" ");
    if (!names.has(key)) names.set(key, names.size);
    return names.get(key)!;
  });

  // The middle of each triangle, and where it looks.
  const [middle, faces] = [places, lights].map((all) => {
    const out = new Float64Array(count * 3);
    for (let i = 0; i < count * 9; i++)
      out[Math.floor(i / 9) * 3 + (i % 3)]! += all[order[Math.floor(i / 3)]! * 3 + (i % 3)]! / 3;
    return out;
  }) as [Float64Array, Float64Array];
  const [front, back] = [new Uint8Array(count), new Uint8Array(count)];
  for (const d of sides(40, true)) {
    if (d[1] < -0.45) continue;
    const look = lookFrom(d, [shape], 1000);
    for (let t = 0; t < count; t++) {
      const i = t * 3;
      const faced = faces[i]! * d[0] + faces[i + 1]! * d[1] + faces[i + 2]! * d[2];
      if (Math.abs(faced) < 0.05) continue;
      if (look.isFree(look.at(middle[i]!, middle[i + 1]!, middle[i + 2]!), look.wide * 2.5))
        (faced > 0 ? front : back)[t]!++;
    }
  }

  // What hangs together looks to the same side: its triangles vote.
  const first = Int32Array.from({ length: names.size }, (_, i) => i);
  const rootOf = (spot: number) => {
    while (first[spot] !== spot) spot = first[spot] = first[first[spot]!]!;
    return spot;
  };
  for (let t = 0; t < count; t++) {
    const root = rootOf(spots[order[t * 3]!]!);
    first[rootOf(spots[order[t * 3 + 1]!]!)] = root;
    first[rootOf(spots[order[t * 3 + 2]!]!)] = root;
  }
  const votes = new Int32Array(names.size);
  const roots = Int32Array.from({ length: count }, (_, t) => rootOf(spots[order[t * 3]!]!));
  for (let t = 0; t < count; t++) votes[roots[t]!]! += front[t]! - back[t]!;
  const turned = [...order];
  const isTurned = new Uint8Array(places.length / 3);
  for (let t = 0; t < count; t++) {
    if (votes[roots[t]!]! >= 0) continue;
    for (let k = 0; k < 3; k++) isTurned[order[t * 3 + k]!] = 1;
    [turned[t * 3 + 1], turned[t * 3 + 2]] = [turned[t * 3 + 2]!, turned[t * 3 + 1]!];
  }
  isTurned.forEach((yes, i) => {
    if (yes) for (let k = 0; k < 3; k++) lights[i * 3 + k]! *= -1;
  });

  // The edge of what is left lies a little deeper than anybody can look: it is ragged.
  const seen = Uint8Array.from({ length: count }, (_, t) =>
    keeps(shape.pictures[order[t * 3]! * 2]!) || (votes[roots[t]!]! >= 0 ? front : back)[t]! > 0
      ? 1
      : 0,
  );
  for (let ring = 0; ring < RINGS; ring++) {
    const near = new Uint8Array(names.size);
    order.forEach((point, i) => {
      if (seen[Math.floor(i / 3)]) near[spots[point]!] = 1;
    });
    order.forEach((point, i) => {
      if (near[spots[point]!]) seen[Math.floor(i / 3)] = 1;
    });
  }
  return { ...shape, lights, order: turned.filter((_, i) => seen[Math.floor(i / 3)]) };
}

/**
 * For each point of `shape` a number from 0 to 1. `others` stand in the light too. What rolls gets its light from all
 * sides, one after another.
 */
export function lightIn(shape: Shape, others: Shape[] = [], rolls = false): number[] {
  const { places, lights } = shape;
  const count = places.length / 3;
  const [seen, all] = [new Float64Array(count), new Float64Array(count)];
  for (const d of sides(96, rolls)) {
    const look = lookFrom(d, [shape, ...others], SIZE);
    for (let i = 0; i < count * 3; i += 3) {
      const weight = lights[i]! * d[0] + lights[i + 1]! * d[1] + lights[i + 2]! * d[2];
      if (weight <= 0) continue;
      all[i / 3]! += weight;
      const [x, y, z] = [0, 1, 2].map((k) => places[i + k]! + lights[i + k]! * NEAR) as V3;
      if (look.isFree(look.at(x, y, z), NEAR + look.wide * 1.5)) seen[i / 3]! += weight;
    }
  }
  // What looks down never sees the sky: there only the street gives some light.
  return Array.from(seen, (sum, i) => {
    const part = all[i]! > 0 ? sum / all[i]! : 0;
    const down = Math.min(1, Math.max(0, -lights[i * 3 + 1]!));
    return rolls ? part : part * (1 - down * (1 - GROUND));
  });
}
