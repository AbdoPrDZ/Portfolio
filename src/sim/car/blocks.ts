import type { Land, Solid } from "../world.ts";

// Everything that stands in the streets, seen from above. A car asks this many times for each step and thousands of
// times for a plan, so it is flat, and it knows at once what is near.

/** A place on the ground. */
export type Flat = { x: number; z: number };

/** The side of a square of the list of what is near, in metres. */
const CELL = 8;
/** What is lower than this is driven over, and what begins higher is driven under. */
const BAND = { low: 0.2, high: 1.5 };

type Block = { x: number; z: number; wide: number; deep: number; sin: number; cos: number };

export type Blocks = ReturnType<typeof createBlocks>;

export function createBlocks(solids: Solid[], land: Land | null = null) {
  const cells = new Map<number, Block[]>();
  const keyOf = (x: number, z: number) =>
    (Math.floor(x / CELL) + 512) * 1024 + Math.floor(z / CELL) + 512;

  for (const { at, size, heading = 0 } of solids) {
    const ground = land?.height(at.x, at.z) ?? 0;
    if (at.y + size.y / 2 < ground + BAND.low || at.y - size.y / 2 > ground + BAND.high) continue;
    const block: Block = {
      x: at.x,
      z: at.z,
      wide: size.x / 2,
      deep: size.z / 2,
      sin: Math.sin(heading),
      cos: Math.cos(heading),
    };
    const [ex, ez] = [
      Math.abs(block.cos) * block.wide + Math.abs(block.sin) * block.deep,
      Math.abs(block.sin) * block.wide + Math.abs(block.cos) * block.deep,
    ];
    for (let x = Math.floor((at.x - ex) / CELL); x <= Math.floor((at.x + ex) / CELL); x++) {
      for (let z = Math.floor((at.z - ez) / CELL); z <= Math.floor((at.z + ez) / CELL); z++) {
        const key = (x + 512) * 1024 + z + 512;
        const list = cells.get(key);
        if (list) list.push(block);
        else cells.set(key, [block]);
      }
    }
  }

  /** The deepest overlap of a round thing with a block: the way out of it, or null. */
  function push(x: number, z: number, radius: number): Flat | null {
    let [px, pz, most] = [0, 0, 1e-6];
    const [x0, x1] = [Math.floor((x - radius) / CELL), Math.floor((x + radius) / CELL)];
    const [z0, z1] = [Math.floor((z - radius) / CELL), Math.floor((z + radius) / CELL)];
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        for (const block of cells.get((cx + 512) * 1024 + cz + 512) ?? []) {
          const [dx, dz] = [x - block.x, z - block.z];
          const across = dx * block.cos - dz * block.sin;
          const along = dx * block.sin + dz * block.cos;
          const [ox, oz] = [Math.abs(across) - block.wide, Math.abs(along) - block.deep];
          if (ox >= radius || oz >= radius) continue;
          let [nx, nz, deep] = [0, 0, 0];
          if (ox <= 0 && oz <= 0) {
            // Its middle is inside: out through the nearest side.
            if (ox > oz) [nx, deep] = [Math.sign(across) || 1, radius - ox];
            else [nz, deep] = [Math.sign(along) || 1, radius - oz];
          } else {
            const [gx, gz] = [Math.max(0, ox), Math.max(0, oz)];
            const gap = Math.sqrt(gx * gx + gz * gz);
            if (gap >= radius) continue;
            [nx, nz, deep] = [
              (gx / gap) * Math.sign(across),
              (gz / gap) * Math.sign(along),
              radius - gap,
            ];
          }
          if (deep <= most) continue;
          most = deep;
          px = (nx * block.cos + nz * block.sin) * deep;
          pz = (-nx * block.sin + nz * block.cos) * deep;
        }
      }
    }
    return most > 1e-6 ? { x: px, z: pz } : null;
  }

  return {
    push,
    isFree: (x: number, z: number, radius: number) => push(x, z, radius) === null,
    /** Whether something round can go in a straight line. */
    isClear(from: Flat, to: Flat, radius: number) {
      const long = Math.hypot(to.x - from.x, to.z - from.z);
      const steps = Math.max(1, Math.ceil(long / Math.max(0.3, radius * 0.7)));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        if (push(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t, radius)) return false;
      }
      return true;
    },
    /** How many blocks there are near a place, for tests. */
    near: (x: number, z: number) => cells.get(keyOf(x, z))?.length ?? 0,
  };
}
