import { obstacles, partArea } from "@/city/kit/free";
import type { Layout, Part, Rect } from "@/city/kit/types";

// The soft light in the rooms of a building, worked out once from its plan: how much the lamps give at each place,
// how much light comes through the windows, and where things stand so close that less light gets between them.

/** Cells on each side of a floor. */
export const CELLS = 160;
/** The light itself changes slowly, so it is worked out for larger cells. */
const [LAMPS, SKY] = [80, 40];
/** Metres after which a lamp and a window do not count any more. */
const REACH = { lamp: 9, window: 16 };
/** The height at which walls are in the way of light. */
const EYES = 1.6;

type Lamp = { x: number; z: number; area: number };

/** Long things are divided, so their light comes from all of their length. */
function pieces({ x0, x1, z0, z1 }: Rect, each: number): Lamp[] {
  const [nx, nz] = [x1 - x0, z1 - z0].map((long) => Math.max(1, Math.round(long / each)));
  const area = ((x1 - x0) * (z1 - z0)) / (nx! * nz!);
  return Array.from({ length: nx! * nz! }, (_, i) => ({
    x: x0 + ((x1 - x0) * ((i % nx!) + 0.5)) / nx!,
    z: z0 + ((z1 - z0) * (Math.floor(i / nx!) + 0.5)) / nz!,
    area,
  }));
}

/** The average of the cells around each one, twice. */
function blurred(cells: Float32Array, side: number, reach: number) {
  let from = cells;
  for (const isAcross of [true, false, true, false]) {
    const to = new Float32Array(cells.length);
    for (let line = 0; line < side; line++) {
      const at = (i: number) => {
        const k = Math.min(side - 1, Math.max(0, i));
        return isAcross ? line * side + k : k * side + line;
      };
      let sum = 0;
      for (let i = -reach; i <= reach; i++) sum += from[at(i)]!;
      for (let i = 0; i < side; i++) {
        to[at(i)] = sum / (reach * 2 + 1);
        sum += from[at(i + reach + 1)]! - from[at(i - reach)]!;
      }
    }
    from = to;
  }
  return from;
}

/** The value between the cells. */
function between(cells: Float32Array, side: number, u: number, v: number) {
  const [x, y] = [u, v].map((one) => Math.min(side - 1.001, Math.max(0, one * side - 0.5)));
  const [i, j] = [Math.floor(x!), Math.floor(y!)];
  const [a, b] = [x! - i, y! - j];
  const at = (di: number, dj: number) => cells[(j + dj) * side + i + di]!;
  return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
}

function lightOfFloor(layout: Layout, level: number): Uint8Array {
  const { width, depth } = layout.building.size;
  const bottom = layout.levels[level]!;
  const next = layout.levels[level + 1] ?? layout.roof;
  const parts = layout.parts.filter(
    (part) =>
      (part.level === level || part.level === "shell") &&
      part.at.y - part.size.y / 2 < next - 0.35 &&
      part.at.y + part.size.y / 2 > bottom + 0.05,
  );
  /** For each cell whether something of a list is in it. */
  const raster = (areas: Rect[]) => {
    const cells = new Float32Array(CELLS * CELLS);
    const [w, d] = [width / CELLS, depth / CELLS];
    for (const { x0, x1, z0, z1 } of areas) {
      const [i0, i1] = [x0, x1].map((x) => (x + width / 2) / w) as [number, number];
      const [j0, j1] = [z0, z1].map((z) => (z + depth / 2) / d) as [number, number];
      for (let j = Math.max(0, Math.floor(j0)); j < Math.min(CELLS, Math.ceil(j1)); j++) {
        for (let i = Math.max(0, Math.floor(i0)); i < Math.min(CELLS, Math.ceil(i1)); i++) {
          const cover =
            (Math.min(i + 1, i1) - Math.max(i, i0)) * (Math.min(j + 1, j1) - Math.max(j, j0));
          const k = j * CELLS + i;
          cells[k] = Math.min(1, cells[k]! + cover);
        }
      }
    }
    return cells;
  };

  const isClear = ({ material, unseen }: Part) =>
    unseen || material === "glass" || material === "rail" || material === "lamp";
  const inTheWay = parts.filter(
    (part) =>
      !isClear(part) &&
      part.at.y - part.size.y / 2 < bottom + EYES &&
      part.at.y + part.size.y / 2 > bottom + EYES,
  );
  const walls = raster(inTheWay.map(partArea));
  const closed = Uint8Array.from(walls, (cover) => Number(cover >= 0.4));
  const isFree = (x: number, z: number) => {
    const i = Math.floor((x / width + 0.5) * CELLS);
    const j = Math.floor((z / depth + 0.5) * CELLS);
    return i < 0 || j < 0 || i >= CELLS || j >= CELLS || !closed[j * CELLS + i];
  };
  // This is asked some hundred thousand times while the city loads, so it goes along the line in cells.
  const sees = (x: number, z: number, to: { x: number; z: number }, far: number) => {
    const steps = Math.ceil(far / 0.2);
    const di = (((to.x - x) / width) * CELLS) / steps;
    const dj = (((to.z - z) / depth) * CELLS) / steps;
    let i = (x / width + 0.5) * CELLS;
    let j = (z / depth + 0.5) * CELLS;
    for (let k = 1; k < steps; k++) {
      i += di;
      j += dj;
      if (closed[(j | 0) * CELLS + (i | 0)]) return false;
    }
    return true;
  };

  /** What all lights of a kind give at each cell. Inside of a wall it is what is beside it. */
  function sum(
    side: number,
    lights: Lamp[],
    reach: number,
    give: (light: Lamp, far: number) => number,
  ) {
    const cells = new Float32Array(side * side).fill(-1);
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        const x = ((i + 0.5) / side - 0.5) * width;
        const z = ((j + 0.5) / side - 0.5) * depth;
        if (!isFree(x, z)) continue;
        let all = 0;
        for (const light of lights) {
          const dx = light.x - x;
          const dz = light.z - z;
          if (dx * dx + dz * dz >= reach * reach) continue;
          const far = Math.sqrt(dx * dx + dz * dz);
          if (sees(x, z, light, far)) all += give(light, far);
        }
        cells[j * side + i] = all;
      }
    }
    for (let round = 0; round < 2; round++) {
      const before = cells.slice();
      before.forEach((value, k) => {
        if (value >= 0) return;
        const [i, j] = [k % side, Math.floor(k / side)];
        const around = [
          [i - 1, j],
          [i + 1, j],
          [i, j - 1],
          [i, j + 1],
        ].flatMap(([a, b]) => {
          const near = a! >= 0 && b! >= 0 && a! < side && b! < side ? before[b! * side + a!]! : -1;
          return near >= 0 ? [near] : [];
        });
        if (around.length) cells[k] = around.reduce((a, b) => a + b, 0) / around.length;
      });
    }
    return blurred(
      cells.map((value) => Math.max(0, value)),
      side,
      1,
    );
  }

  const fixtures = parts.filter(({ material }) => material === "lamp").map(partArea);
  const lamps = fixtures.flatMap((area) => pieces(area, 1.2));
  const high = next - bottom - 1.2;
  const lampLight = sum(LAMPS, lamps, REACH.lamp, ({ area }, far) => {
    const away = far * far + high * high;
    return (area * high * high * 11) / (away * away);
  });

  // The light of the sky comes in through the glass of the outer walls, and through the roof of the hall.
  const [halfX, halfZ] = [width / 2, depth / 2];
  const inward = ({ x, z }: Pick<Lamp, "x" | "z">) =>
    Math.abs(Math.abs(x) - halfX) < Math.abs(Math.abs(z) - halfZ)
      ? { x: -Math.sign(x), z: 0 }
      : { x: 0, z: -Math.sign(z) };
  const windows = parts
    .filter((part) => part.level === "shell" && part.material === "glass" && part.size.y > 0.5)
    .flatMap((part) => {
      const low = Math.max(bottom, part.at.y - part.size.y / 2);
      const top = Math.min(next, part.at.y + part.size.y / 2);
      const divided = pieces(partArea(part), 1.6);
      const area = (Math.max(part.size.x, part.size.z) * (top - low)) / divided.length;
      return divided.map((piece) => {
        const to = inward(piece);
        return { x: piece.x + to.x * 0.45, z: piece.z + to.z * 0.45, area };
      });
    });
  const daylight = sum(
    SKY,
    windows,
    REACH.window,
    ({ area }, far) => (area * 0.16) / (far * far + 2.2),
  );

  const contact = blurred(raster(obstacles(layout, level)), CELLS, 2);
  const shine = blurred(raster(fixtures), CELLS, 0);

  const data = new Uint8Array(CELLS * CELLS * 4);
  for (let j = 0; j < CELLS; j++) {
    for (let i = 0; i < CELLS; i++) {
      const [u, v] = [(i + 0.5) / CELLS, (j + 0.5) / CELLS];
      const k = j * CELLS + i;
      const soft = (value: number) => (1 - Math.exp(-value)) * 255;
      data[k * 4] = soft(between(lampLight, LAMPS, u, v));
      data[k * 4 + 1] = soft(between(daylight, SKY, u, v));
      data[k * 4 + 2] = (1 - Math.min(1, contact[k]!)) * 255;
      data[k * 4 + 3] = Math.min(1, shine[k]!) * 255;
    }
  }
  return data;
}

export type RoomLight = { cells: number; floors: number; data: Uint8Array };

/** Four numbers for each cell of each floor: lamps, daylight, how free it is around it, and lamps above it. */
export function roomLightOf(layout: Layout): RoomLight {
  const floors = layout.levels.length;
  const data = new Uint8Array(CELLS * CELLS * 4 * floors);
  layout.levels.forEach((_, level) => {
    data.set(lightOfFloor(layout, level), level * CELLS * CELLS * 4);
  });
  return { cells: CELLS, floors, data };
}

/** The same numbers for one place, for people who walk there. `height` is over the ground floor. */
export function lightAt(
  { cells, data }: RoomLight,
  { building, levels }: Pick<Layout, "building" | "levels">,
  { x, y, z }: { x: number; y: number; z: number },
) {
  const level = Math.max(
    0,
    levels.findLastIndex((bottom) => bottom <= y + 0.5),
  );
  const cell = (at: number, long: number) =>
    Math.min(cells - 1, Math.max(0, Math.floor((at / long + 0.5) * cells)));
  const k = (cell(z, building.size.depth) * cells + cell(x, building.size.width)) * 4;
  const from = level * cells * cells * 4 + k;
  return { lamps: data[from]! / 255, day: data[from + 1]! / 255 };
}
