import { PEOPLE } from "../people.ts";
import { add, vec, type Vec3 } from "../space.ts";
import type { Land, World } from "../world.ts";

/** Edges up to this height are taken without a jump, and without losing the ground on the way down. */
const STEP_UP = 0.35;
/** In the air the feet only get over very small edges. */
const TOE = 0.08;
/** The body stays this far from walls. */
const GAP = 0.02;
/** The steepest ground to stand on: 50 degrees. */
const STEEPEST = Math.cos((50 * Math.PI) / 180);
/** The ground is felt with a small ball, so nobody hangs in the air next to an edge. */
const FOOT = 0.12;
/** Where the water is deeper than this, the feet find no ground, and the water carries the body. */
export const FLOATS = 1.32 * PEOPLE;

/** What carries somebody at a place: the ground, or deep water. */
export function floorAt(land: Land, x: number, z: number) {
  const deep = land.water(x, z);
  return land.height(x, z) + Math.max(0, deep - FLOATS);
}

export type Move = { at: Vec3; grounded: boolean; ceiling: boolean; wall: boolean };

/**
 * Moves a person through the solids. The body is an upright shape that starts above the height of a step, and
 * the ground under it is felt from there, so ramps, steps and kerbs are all walked on smoothly.
 */
export function createWalker(world: World, person: { radius: number; height: number }) {
  const { radius, height } = person;
  const foot = world.ball(FOOT);
  const bodies = new Map(
    [STEP_UP, TOE].map((lift) => [
      lift,
      { shape: world.capsule(radius, height - lift), middle: (height + lift) / 2 },
    ]),
  );

  /** Along the ground, and along walls when something is in the way. */
  function along(start: Vec3, wish: Vec3, lift: number) {
    const { shape, middle } = bodies.get(lift)!;
    const at = { ...start };
    let left = vec(wish.x, 0, wish.z);
    let touched: Vec3 | null = null;
    let wall = false;
    for (let turn = 0; turn < 4; turn++) {
      const length = Math.hypot(left.x, left.z);
      if (length < 1e-6) break;
      const reach = (length + GAP * 4) / length;
      const hit = world.cast(
        shape,
        add(at, vec(0, middle, 0)),
        vec(left.x * reach, 0, left.z * reach),
      );
      const flat = hit && Math.hypot(hit.normal.x, hit.normal.z);
      if (!hit || !flat || flat < 0.05) {
        Object.assign(at, add(at, left));
        break;
      }
      const normal = vec(hit.normal.x / flat, 0, hit.normal.z / flat);
      const into = -(left.x * normal.x + left.z * normal.z) / length;
      if (into <= 0) {
        Object.assign(at, add(at, left));
        break;
      }
      // Stop where the gap to the wall is left, measured at a right angle to it.
      const free = Math.max(0, hit.distance - GAP / Math.max(into, 0.05));
      if (free >= length) {
        Object.assign(at, add(at, left));
        break;
      }
      wall = true;
      Object.assign(at, add(at, left, free / length));
      const rest = length - free;
      left = add(vec((left.x / length) * rest, 0, (left.z / length) * rest), normal, into * rest);
      // Two walls that meet: only along the first one, or not at all.
      if (touched && left.x * touched.x + left.z * touched.z < 0) break;
      touched = normal;
    }
    return { at, wall };
  }

  /** Whether the ground of the city lets somebody go from one place to another. The way back is always free. */
  function isOpen(from: Vec3, to: Vec3) {
    const { land } = world;
    if (!land) return true;
    const high = floorAt(land, to.x, to.z);
    // Whoever is in the air above it, swims, or goes down, may pass.
    if (high <= from.y + 0.02 || high <= floorAt(land, from.x, from.z)) return true;
    return land.normal(to.x, to.z).y >= STEEPEST;
  }

  /** At rock walls somebody walks along the edge. */
  function kept(from: Vec3, to: Vec3): { at: Vec3; wall: boolean } {
    if (isOpen(from, to)) return { at: to, wall: false };
    const [dx, dz] = [to.x - from.x, to.z - from.z];
    for (const turn of [0.5, -0.5, 1, -1, 1.4, -1.4]) {
      const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      const other = vec(
        from.x + (dx * cos + dz * sin) * cos,
        to.y,
        from.z + (dz * cos - dx * sin) * cos,
      );
      if (isOpen(from, other)) return { at: other, wall: true };
    }
    return { at: { ...from }, wall: true };
  }

  /** What is under a person: the ground of the city, or something that stands on it. */
  function ground(at: Vec3, lift: number, depth: number) {
    const { land } = world;
    const thing = under(at, lift, depth);
    if (!land) return thing;
    const y = floorAt(land, at.x, at.z);
    if (y < at.y - depth || (thing && thing.y >= y - 0.005)) return thing;
    const swims = land.water(at.x, at.z) > FLOATS;
    const normal = swims ? vec(0, 1, 0) : land.normal(at.x, at.z);
    return { y, steep: normal.y < STEEPEST, normal };
  }

  /** The height of a solid under a person, from the height of a step above the feet. */
  function under(at: Vec3, lift: number, depth: number) {
    const from = add(at, vec(0, lift + FOOT, 0));
    const hit = world.cast(foot, from, vec(0, -(lift + depth), 0));
    if (!hit) return null;
    // A ball that rests on an edge says little about the slope, so ask for the surface just behind the edge.
    const [dx, dz] = [hit.at.x - at.x, hit.at.z - at.z];
    const off = Math.hypot(dx, dz);
    const behind = off > 0.001 ? 0.01 / off : 0;
    const above = vec(hit.at.x + dx * behind, hit.at.y + 0.05, hit.at.z + dz * behind);
    const surface = world.surface(above, 0.2) ?? hit.normal;
    const steep = Math.max(surface.y, hit.normal.y) < STEEPEST;
    return { y: at.y + lift - hit.distance, steep, normal: hit.normal };
  }

  return {
    move(start: Vec3, wish: Vec3, wasGrounded: boolean): Move {
      const lift = wasGrounded && wish.y <= 0 ? STEP_UP : TOE;
      const { shape, middle } = bodies.get(lift)!;
      // Nobody is ever under the ground, wherever they were put.
      const lowest = world.land ? floorAt(world.land, start.x, start.z) : -Infinity;
      const from = { ...start, y: Math.max(start.y, lowest) };
      const out = world.wayOut(shape, add(from, vec(0, middle, 0)));
      if (out) Object.assign(from, add(from, vec(out.x, 0, out.z)));

      const moved = along(from, wish, lift);
      const { at, wall: atEdge } = kept(from, moved.at);
      const wall = moved.wall || atEdge;

      if (wish.y > 0) {
        const hit = world.cast(shape, add(at, vec(0, middle, 0)), vec(0, wish.y + GAP, 0));
        at.y += hit ? Math.max(0, hit.distance - GAP) : wish.y;
        if (world.land) at.y = Math.max(at.y, floorAt(world.land, at.x, at.z));
        return { at, grounded: false, ceiling: Boolean(hit), wall };
      }

      const depth = wasGrounded ? STEP_UP : -wish.y;
      const below = ground(at, lift, depth);
      if (!below)
        return { at: vec(at.x, at.y + wish.y, at.z), grounded: false, ceiling: false, wall };

      const rise = below.y - at.y;
      const tooLow =
        rise > 0.001 &&
        world.cast(shape, add(at, vec(0, middle, 0)), vec(0, rise + GAP, 0)) !== null;
      if (wasGrounded && ((below.steep && rise > 0.001) || tooLow)) {
        return { at: from, grounded: true, ceiling: false, wall: true };
      }
      if (below.steep && !wasGrounded) {
        // Slides down along a slope that is too steep to stand on.
        const slide = along(at, vec(below.normal.x * 0.06, 0, below.normal.z * 0.06), lift).at;
        return { at: vec(slide.x, below.y, slide.z), grounded: false, ceiling: false, wall };
      }
      return { at: vec(at.x, below.y, at.z), grounded: true, ceiling: false, wall };
    },
  };
}
