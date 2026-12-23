// Round things that are turned like on a lathe: tyres, barrels and discs around the x axis.

import type { Shape } from "./simplify.ts";

/** A line from the side: how far along the axis, and how far from it. */
export type Profile = [x: number, r: number][];

/** Two pieces of the line that meet more sharply than this keep their edge: about 45 degrees. */
const SHARP = 0.7;

/**
 * Turns a line around the x axis. Walking along the line, the outside is on the left when x points to the right and r
 * up. From one angle to another it is only a part of the round, as the lining of a wheel arch.
 */
export function turned(
  profile: Profile,
  parts: number,
  picture: [number, number],
  [from, to]: [number, number] = [0, Math.PI * 2],
): Shape {
  const shape: Shape = { places: [], lights: [], pictures: [], order: [] };
  const pieces = profile.slice(1).map(([x, r], i): [number, number] => {
    const [dx, dr] = [x - profile[i]![0], r - profile[i]![1]];
    const long = Math.hypot(dx, dr) || 1;
    return [-dr / long, dx / long];
  });
  const soft = (a: [number, number], b?: [number, number]): [number, number] => {
    if (!b || a[0] * b[0] + a[1] * b[1] < SHARP) return a;
    const long = Math.hypot(a[0] + b[0], a[1] + b[1]);
    return [(a[0] + b[0]) / long, (a[1] + b[1]) / long];
  };
  for (const [i, piece] of pieces.entries()) {
    const first = shape.places.length / 3;
    const ends = [
      { at: profile[i]!, light: soft(piece, pieces[i - 1]) },
      { at: profile[i + 1]!, light: soft(piece, pieces[i + 1]) },
    ];
    for (let k = 0; k <= parts; k++) {
      const angle = from + ((to - from) * k) / parts;
      const [up, along] = [Math.cos(angle), Math.sin(angle)];
      for (const { at, light } of ends) {
        shape.places.push(at[0], at[1] * up, at[1] * along);
        shape.lights.push(light[0], light[1] * up, light[1] * along);
        shape.pictures.push(...picture);
      }
    }
    for (let k = 0; k < parts; k++) {
      const a = first + k * 2;
      // Where the line touches the axis, one of the two triangles would have no size.
      if (ends[0]!.at[1] > 1e-6) shape.order.push(a, a + 1, a + 2);
      if (ends[1]!.at[1] > 1e-6) shape.order.push(a + 1, a + 3, a + 2);
    }
  }
  return facing(shape);
}

/** Every triangle looks to the side to which its points are lit. */
export function facing(shape: Shape): Shape {
  const { places, lights, order } = shape;
  const at = (all: number[], i: number) => all.slice(i * 3, i * 3 + 3) as [number, number, number];
  for (let i = 0; i < order.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at(places, order[i + k]!)) as [
      [number, number, number],
      [number, number, number],
      [number, number, number],
    ];
    const [u, v] = [b.map((n, k) => n - a[k]!), c.map((n, k) => n - a[k]!)] as [number[], number[]];
    const normal = [
      u[1]! * v[2]! - u[2]! * v[1]!,
      u[2]! * v[0]! - u[0]! * v[2]!,
      u[0]! * v[1]! - u[1]! * v[0]!,
    ];
    const light = [0, 1, 2].map((k) =>
      [0, 1, 2].reduce((sum, corner) => sum + at(lights, order[i + corner]!)[k]!, 0),
    );
    if (normal.reduce((sum, n, k) => sum + n * light[k]!, 0) < 0)
      [order[i + 1], order[i + 2]] = [order[i + 2]!, order[i + 1]!];
  }
  return shape;
}
