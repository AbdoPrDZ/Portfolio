import { vec, type Vec3 } from "../space.ts";
import type { Land, Solid } from "../world.ts";

// Everything in the city that a drone must not fly through. A building is one block, also when its doors are open.

/** Something round that stands upright, such as the crown of a tree. */
export type Round = { at: Vec3; radius: number; height: number };

/** The side of a square of the list of what is near, in metres. */
const CELL = 10;
/** So many times it looks for what is still in the way, after it got out of one thing. */
const TRIES = 4;

type Thing = {
  x: number;
  y: number;
  z: number;
  /** Half of its size. A round thing has the same to all sides. */
  wide: number;
  high: number;
  deep: number;
  sin: number;
  cos: number;
  isRound: boolean;
};

export type Air = ReturnType<typeof createAir>;

export function createAir(solids: Solid[], rounds: Round[], land: Land | null) {
  const cells = new Map<number, Thing[]>();
  const keyOf = (x: number, z: number) => (x + 512) * 1024 + z + 512;
  function add(thing: Thing, ex: number, ez: number) {
    const [x0, x1] = [thing.x - ex, thing.x + ex].map((x) => Math.floor(x / CELL)) as [
      number,
      number,
    ];
    const [z0, z1] = [thing.z - ez, thing.z + ez].map((z) => Math.floor(z / CELL)) as [
      number,
      number,
    ];
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        const list = cells.get(keyOf(x, z));
        if (list) list.push(thing);
        else cells.set(keyOf(x, z), [thing]);
      }
    }
  }
  for (const { at, size, heading = 0 } of solids) {
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const [wide, high, deep] = [size.x / 2, size.y / 2, size.z / 2];
    const [ex, ez] = [
      Math.abs(cos) * wide + Math.abs(sin) * deep,
      Math.abs(sin) * wide + Math.abs(cos) * deep,
    ];
    add({ ...at, wide, high, deep, sin, cos, isRound: false }, ex, ez);
  }
  for (const { at, radius, height } of rounds) {
    const middle = { x: at.x, y: at.y + height / 2, z: at.z };
    const size = { wide: radius, high: height / 2, deep: radius };
    add({ ...middle, ...size, sin: 0, cos: 1, isRound: true }, radius, radius);
  }

  /** The shortest way out of one thing for a ball, or null when it does not touch it. */
  function out(thing: Thing, at: Vec3, radius: number): Vec3 | null {
    const [dx, dy, dz] = [at.x - thing.x, at.y - thing.y, at.z - thing.z];
    const oy = Math.abs(dy) - thing.high;
    if (oy >= radius) return null;
    const up = Math.sign(dy) || 1;
    if (thing.isRound) {
      const away = Math.hypot(dx, dz);
      const or = away - thing.wide;
      if (or >= radius) return null;
      const [nx, nz] = away > 1e-6 ? [dx / away, dz / away] : [1, 0];
      if (or <= 0 && oy <= 0)
        return or > oy
          ? vec(nx * (radius - or), 0, nz * (radius - or))
          : vec(0, up * (radius - oy), 0);
      const [gr, gy] = [Math.max(0, or), Math.max(0, oy)];
      const gap = Math.hypot(gr, gy);
      if (gap >= radius) return null;
      const by = (radius - gap) / gap;
      return vec(nx * gr * by, up * gy * by, nz * gr * by);
    }
    const across = dx * thing.cos - dz * thing.sin;
    const along = dx * thing.sin + dz * thing.cos;
    const [ox, oz] = [Math.abs(across) - thing.wide, Math.abs(along) - thing.deep];
    if (ox >= radius || oz >= radius) return null;
    let [x, y, z] = [0, 0, 0];
    if (ox <= 0 && oy <= 0 && oz <= 0) {
      // Its middle is inside: out through the nearest side.
      if (ox >= oy && ox >= oz) x = (Math.sign(across) || 1) * (radius - ox);
      else if (oz >= oy) z = (Math.sign(along) || 1) * (radius - oz);
      else y = up * (radius - oy);
    } else {
      const [gx, gy, gz] = [Math.max(0, ox), Math.max(0, oy), Math.max(0, oz)];
      const gap = Math.hypot(gx, gy, gz);
      if (gap >= radius) return null;
      const by = (radius - gap) / gap;
      [x, y, z] = [Math.sign(across) * gx * by, up * gy * by, Math.sign(along) * gz * by];
    }
    return vec(x * thing.cos + z * thing.sin, y, -x * thing.sin + z * thing.cos);
  }

  /** The deepest thing that a ball touches here, and the way out of it. */
  function deepest(at: Vec3, radius: number): Vec3 | null {
    let [found, most] = [null as Vec3 | null, 1e-9];
    const [x0, x1] = [Math.floor((at.x - radius) / CELL), Math.floor((at.x + radius) / CELL)];
    const [z0, z1] = [Math.floor((at.z - radius) / CELL), Math.floor((at.z + radius) / CELL)];
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        for (const thing of cells.get(keyOf(x, z)) ?? []) {
          const way = out(thing, at, radius);
          if (!way) continue;
          const long = way.x * way.x + way.y * way.y + way.z * way.z;
          if (long > most) [found, most] = [way, long];
        }
      }
    }
    return found;
  }

  return {
    /** The lowest place over the ground or the water here. */
    floor: (x: number, z: number) => (land ? land.height(x, z) + land.water(x, z) : 0),
    isFree: (at: Vec3, radius: number) => deepest(at, radius) === null,
    /** Where a ball ends that is put here, outside of everything, and how far it was moved. Null when it was free. */
    free(at: Vec3, radius: number): { at: Vec3; by: Vec3 } | null {
      let now = at;
      for (let i = 0; i < TRIES; i++) {
        const way = deepest(now, radius);
        if (!way) break;
        now = { x: now.x + way.x, y: now.y + way.y, z: now.z + way.z };
      }
      return now === at ? null : { at: now, by: vec(now.x - at.x, now.y - at.y, now.z - at.z) };
    },
  };
}
