import type { Point } from "../city/plan.ts";

// One set of conventions for everything in 3D: metres, x to the east, y up, z to the south.
// A heading is an angle around y: 0 looks along +z, and a quarter turn looks along +x. A model that faces
// +z looks in its heading when it is turned by that angle.

export type Vec3 = { x: number; y: number; z: number };

export const vec = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z });
export const add = (a: Vec3, b: Vec3, times = 1): Vec3 => ({
  x: a.x + b.x * times,
  y: a.y + b.y * times,
  z: a.z + b.z * times,
});
export const mix = (from: number, to: number, at: number) => from + (to - from) * at;
export const mixVec = (from: Vec3, to: Vec3, at: number): Vec3 => ({
  x: mix(from.x, to.x, at),
  y: mix(from.y, to.y, at),
  z: mix(from.z, to.z, at),
});
/** The distance on the ground, whatever the height. */
export const groundDistance = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

/** From the plan of the city, where y is north, to 3D. */
export const toWorld = ([x, y]: Point, height = 0): Vec3 => ({ x, y: height, z: -y });
export const toPlan = ({ x, z }: Vec3): Point => [x, -z];

export const direction = (heading: number): Vec3 => ({
  x: Math.sin(heading),
  y: 0,
  z: Math.cos(heading),
});
export const headingTo = (from: Vec3, to: Vec3) => Math.atan2(to.x - from.x, to.z - from.z);
/** The heading of a direction on the plan. */
export const planHeading = ([x, y]: Point) => Math.atan2(x, -y);

/** The shortest way from one angle to another, between minus and plus half a turn. */
export function turnBetween(from: number, to: number) {
  const turn = (to - from) % (Math.PI * 2);
  if (turn > Math.PI) return turn - Math.PI * 2;
  if (turn < -Math.PI) return turn + Math.PI * 2;
  return turn;
}
export const mixAngle = (from: number, to: number, at: number) => from + turnBetween(from, to) * at;

/** Turns a place around y, and moves it: from the inside of something to the world. */
export const place = (local: Vec3, origin: Vec3, heading: number): Vec3 => {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  return {
    x: origin.x + local.x * cos + local.z * sin,
    y: origin.y + local.y,
    z: origin.z - local.x * sin + local.z * cos,
  };
};
/** The opposite of `place`. */
export const inside = (world: Vec3, origin: Vec3, heading: number): Vec3 => {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  const [dx, dz] = [world.x - origin.x, world.z - origin.z];
  return { x: dx * cos - dz * sin, y: world.y - origin.y, z: dx * sin + dz * cos };
};

/** A movement from 0 to 1 that begins and ends slowly. */
export const soft = (part: number) => {
  const t = clamp(part, 0, 1);
  return t * t * (3 - 2 * t);
};

/** How much of the way to cover in this step, so that the result does not depend on the frame rate. */
export const ease = (perSecond: number, seconds: number) => 1 - Math.exp(-perSecond * seconds);
