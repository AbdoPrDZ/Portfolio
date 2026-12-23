import { clamp, type Vec3 } from "../space.ts";

// A closed way through the air: a soft line through some points, on which every metre is as long as the others.

/** Points for each piece between two given ones. */
const PIECES = 24;
/** Radians for each metre per second squared to the side. A drone leans into its bends. */
const LEANS = 0.075;

export type AirPose = { at: Vec3; heading: number; pitch: number; roll: number };
export type Way = ReturnType<typeof createWay>;

export function createWay(points: Vec3[]) {
  const count = points.length;
  const [line, far]: [Vec3[], number[]] = [[], [0]];
  const soft = (a: number, b: number, c: number, d: number, t: number) =>
    0.5 *
    (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  for (let i = 0; i < count; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map((by) => points[(i + by + count) % count]!) as [
      Vec3,
      Vec3,
      Vec3,
      Vec3,
    ];
    for (let k = 0; k < PIECES; k++) {
      const t = k / PIECES;
      line.push({
        x: soft(a.x, b.x, c.x, d.x, t),
        y: soft(a.y, b.y, c.y, d.y, t),
        z: soft(a.z, b.z, c.z, d.z, t),
      });
    }
  }
  line.push(line[0]!);
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    far.push(far[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
  }
  const length = far.at(-1)!;

  function at(metres: number): Vec3 {
    const by = ((metres % length) + length) % length;
    let [low, high] = [0, far.length - 1];
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (far[middle]! <= by) low = middle;
      else high = middle;
    }
    const part = (by - far[low]!) / (far[high]! - far[low]! || 1);
    const [a, b] = [line[low]!, line[high]!];
    return {
      x: a.x + (b.x - a.x) * part,
      y: a.y + (b.y - a.y) * part,
      z: a.z + (b.z - a.z) * part,
    };
  }

  return {
    length,
    at,
    /** How something stands there that flies along it with this speed. */
    pose(metres: number, speed: number): AirPose {
      const [a, b, c] = [at(metres - 2.5), at(metres), at(metres + 2.5)];
      const [one, two] = [Math.atan2(b.x - a.x, b.z - a.z), Math.atan2(c.x - b.x, c.z - b.z)];
      let turn = two - one;
      if (turn > Math.PI) turn -= Math.PI * 2;
      if (turn < -Math.PI) turn += Math.PI * 2;
      const side = (speed * speed * turn) / 2.5;
      return {
        at: b,
        heading: Math.atan2(c.x - a.x, c.z - a.z),
        pitch: -clamp(speed * 0.013, 0, 0.2),
        // In a bend to the left its left side goes down.
        roll: clamp(side * LEANS, -0.5, 0.5),
      };
    },
  };
}
