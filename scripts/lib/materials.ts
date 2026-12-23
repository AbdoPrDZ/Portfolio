import sharp from "sharp";
import {
  cellAt,
  GRAIN_NAMES,
  SHEET,
  SHEET_SIZE,
  type Grain,
} from "../../src/scene/materials/sheet.ts";

// Makes the picture with everything that surfaces are made of: photos of ambientCG without their colours, and some
// patterns of our own. Every cell can be repeated without an edge.

const SIZE = SHEET.cell;
const COUNT = SIZE * SIZE;

/** Four numbers for each point: light (0.5 is the middle), lean across and along (-1 to 1), and roughness. */
type Grained = { light: Float32Array; x: Float32Array; y: Float32Array; rough: Float32Array };

/** The same numbers each time. */
function chance(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const linear = (value: number) =>
  value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
const wrap = (i: number) => ((i % SIZE) + SIZE) % SIZE;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** A soft version of a cell that also has no edge. */
function soft(cell: Float32Array, reach: number): Float32Array {
  let from = cell;
  for (const isAcross of [true, false, true, false]) {
    const to = new Float32Array(COUNT);
    for (let line = 0; line < SIZE; line++) {
      const at = (i: number) => (isAcross ? line * SIZE + wrap(i) : wrap(i) * SIZE + line);
      let sum = 0;
      for (let i = -reach; i <= reach; i++) sum += from[at(i)]!;
      for (let i = 0; i < SIZE; i++) {
        to[at(i)] = sum / (reach * 2 + 1);
        sum += from[at(i + reach + 1)]! - from[at(i - reach)]!;
      }
    }
    from = to;
  }
  return from;
}

/** How a surface with these heights leans, in points of the cell. */
function lean(heights: Float32Array, strength: number) {
  const [x, y] = [new Float32Array(COUNT), new Float32Array(COUNT)];
  for (let row = 0; row < SIZE; row++) {
    for (let column = 0; column < SIZE; column++) {
      const at = (dx: number, dy: number) => heights[wrap(row + dy) * SIZE + wrap(column + dx)]!;
      x[row * SIZE + column] = clamp((at(-1, 0) - at(1, 0)) * strength, -1, 1);
      // Up in the picture is up on the wall.
      y[row * SIZE + column] = clamp((at(0, 1) - at(0, -1)) * strength, -1, 1);
    }
  }
  return { x, y };
}

type PhotoLook = {
  /** How much of the light and dark places is kept, and how much of the large ones. */
  contrast: number;
  large?: number;
  relief: number;
  /** The middle of the roughness, and how much it changes. */
  rough: [number, number];
  /** A quarter turn. */
  turned?: boolean;
  /** Smaller stones or grains: so many copies side by side. */
  copies?: number;
};

export async function materialPicture(from: string): Promise<Buffer> {
  /** One channel of a photo, square. */
  async function channel(id: string, part: string, look: PhotoLook, pick = 0) {
    const file = `${from}/ambientcg/${id}/${id}_1K-JPG_${part}.jpg`;
    const { width = 0, height = 0 } = await sharp(file).metadata();
    const side = Math.min(width, height);
    const each = SIZE / (look.copies ?? 1);
    // A wide photo is cut, so what comes after the cut is mixed into its beginning.
    const more = width > height ? 64 : 0;
    const { data, info } = await sharp(file)
      .extract({ left: 0, top: 0, width: Math.round(side * (1 + more / each)), height: side })
      .resize(each + more, each, { fit: "fill" })
      .raw()
      .toBuffer({ resolveWithObject: true });
    const value = (x: number, y: number) => {
      const at = (y * (each + more) + x) * info.channels;
      const part = (c: number) => data[at + Math.min(c, info.channels - 1)]! / 255;
      return pick >= 0
        ? part(pick)
        : linear(part(0)) * 0.3 + linear(part(1)) * 0.6 + linear(part(2)) * 0.1;
    };
    return Float32Array.from({ length: COUNT }, (_, i) => {
      const [column, row] = [(i % SIZE) % each, Math.floor(i / SIZE) % each];
      const [x, y] = look.turned ? [row, each - 1 - column] : [column, row];
      const here = value(x, y);
      return x < more ? here + (value(x + each, y) - here) * (1 - x / more) : here;
    });
  }

  async function photo(id: string, look: PhotoLook): Promise<Grained> {
    const [colour, nx, ny, rough] = await Promise.all([
      channel(id, "Color", look, -1),
      channel(id, "NormalGL", look, 0),
      channel(id, "NormalGL", look, 1),
      channel(id, "Roughness", look),
    ]);
    const large = soft(colour, 40);
    const all = colour.reduce((sum, value) => sum + value, 0) / COUNT;
    const middle = rough.reduce((sum, value) => sum + value, 0) / COUNT;
    const keep = look.large ?? 0.35;
    const light = colour.map((value, i) => {
      const fine = value / large[i]! - 1;
      const wide = large[i]! / all - 1;
      return clamp(0.5 * (1 + (fine + wide * keep) * look.contrast), 0, 1);
    });
    const [a, b] = [nx, ny].map((cell) => cell!.map((value) => (value * 2 - 1) * look.relief));
    return {
      light,
      x: look.turned ? b!.map((value) => -value) : a!,
      y: look.turned ? a! : b!,
      rough: rough.map((value) => clamp(look.rough[0] + (value - middle) * look.rough[1], 0.04, 1)),
    };
  }

  /** Large stones in rows, each a little lighter or darker than its neighbours. */
  async function slabs(): Promise<Grained> {
    const stone = await photo("Asphalt031", {
      contrast: 0.42,
      large: 0,
      relief: 0.22,
      rough: [0.72, 0.5],
    });
    const [rows, columns, joint] = [4, 2, 1.5];
    const [w, h] = [SIZE / columns, SIZE / rows];
    const heights = new Float32Array(COUNT);
    const random = chance(11);
    const tones = Array.from({ length: rows * columns }, () => [
      (random() - 0.5) * 0.13,
      (random() - 0.5) * 0.035,
      (random() - 0.5) * 0.035,
      (random() - 0.5) * 0.14,
    ]);
    const light = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      const [px, py] = [(i % SIZE) + 0.5, Math.floor(i / SIZE) + 0.5];
      const row = Math.floor(py / h);
      const x = (px + (row % 2) * (w / 2)) % SIZE;
      const column = Math.floor(x / w);
      const edge = Math.min(x % w, w - (x % w), py % h, h - (py % h));
      const [tone, tx, ty, rough] = tones[row * columns + column]!;
      const gap = clamp((edge - joint) / 1.6, 0, 1);
      heights[i] = gap;
      light[i] = clamp((stone.light[i]! + tone! * 0.5) * (0.42 + 0.58 * gap), 0, 1);
      stone.x[i]! += tx!;
      stone.y[i]! += ty!;
      stone.rough[i] = clamp(stone.rough[i]! + rough! + (1 - gap) * 0.25, 0, 1);
    }
    const edges = lean(heights, 0.6);
    return {
      light,
      x: stone.x.map((value, i) => clamp(value + edges.x[i]!, -1, 1)),
      y: stone.y.map((value, i) => clamp(value + edges.y[i]!, -1, 1)),
      rough: stone.rough,
    };
  }

  /** Small pieces of stone in cement, ground flat. */
  async function terrazzo(): Promise<Grained> {
    const random = chance(5);
    const pieces = Array.from({ length: 2300 }, () => {
      const size = 1.2 + random() ** 3 * 9;
      const [x, y] = [random() * SIZE, random() * SIZE];
      const corners = Array.from({ length: 6 }, (_, i) => {
        const angle = ((i + random() * 0.8) / 6) * Math.PI * 2;
        const r = size * (0.6 + random() * 0.5);
        return [x + Math.cos(angle) * r, y + Math.sin(angle) * r] as const;
      });
      const tone = random() < 0.3 ? 40 + random() * 60 : 140 + random() * 115;
      return [-SIZE, 0, SIZE]
        .flatMap((dx) => [-SIZE, 0, SIZE].map((dy) => [dx, dy] as const))
        .filter(
          ([dx, dy]) => x + dx > -12 && x + dx < SIZE + 12 && y + dy > -12 && y + dy < SIZE + 12,
        )
        .map(
          ([dx, dy]) =>
            `<polygon fill="rgb(${tone},${tone},${tone})" points="${corners
              .map(([a, b]) => `${(a + dx).toFixed(1)},${(b + dy).toFixed(1)}`)
              .join(" ")}"/>`,
        )
        .join("");
    });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}"><rect width="100%" height="100%" fill="rgb(128,128,128)"/>${pieces.join("")}</svg>`;
    const { data, info } = await sharp(Buffer.from(svg))
      .raw()
      .toBuffer({ resolveWithObject: true });
    const flat = () => new Float32Array(COUNT);
    return {
      light: Float32Array.from(
        { length: COUNT },
        (_, i) => 0.5 + (data[i * info.channels]! / 255 - 0.5) * 0.34,
      ),
      x: flat(),
      y: flat(),
      rough: Float32Array.from({ length: COUNT }, () => 0.2),
    };
  }

  /** Upright strips of wood with a dark gap between them. */
  async function slats(): Promise<Grained> {
    const wood = await photo("Wood097", {
      contrast: 1,
      large: 0.4,
      relief: 0.4,
      rough: [0.55, 0.4],
      turned: true,
    });
    const each = SIZE / 10;
    const random = chance(3);
    const tones = Array.from({ length: 10 }, () => (random() - 0.5) * 0.16);
    const heights = new Float32Array(COUNT);
    const light = wood.light.map((value, i) => {
      const x = (i % SIZE) + 0.5;
      const strip = Math.floor(x / each);
      const from = Math.min(x % each, each - (x % each));
      const up = clamp((from - each * 0.16) / 2.4, 0, 1);
      heights[i] = up;
      return clamp((value + tones[strip]! * 0.5) * (0.1 + 0.9 * up), 0, 1);
    });
    const edges = lean(heights, 0.85);
    return {
      light,
      x: wood.x.map((value, i) => clamp(value + edges.x[i]!, -1, 1)),
      y: wood.y,
      rough: wood.rough,
    };
  }

  const makers: Record<Grain, () => Promise<Grained>> = {
    paint: () =>
      photo("Plaster001", { contrast: 0.12, large: 0.5, relief: 0.12, rough: [0.62, 0.2] }),
    plaster: () =>
      photo("Plaster001", { contrast: 0.5, large: 0.6, relief: 0.6, rough: [0.86, 0.4] }),
    concrete: () =>
      photo("Concrete034", { contrast: 0.8, large: 0.5, relief: 0.8, rough: [0.78, 0.6] }),
    travertine: () =>
      photo("Travertine009", { contrast: 0.85, large: 0.8, relief: 0.5, rough: [0.5, 0.6] }),
    slabs,
    setts: () =>
      photo("PavingStones151", { contrast: 0.7, large: 0.2, relief: 0.8, rough: [0.78, 0.5] }),
    asphalt: () =>
      photo("Asphalt031", { contrast: 0.7, large: 0.2, relief: 0.7, rough: [0.86, 0.4] }),
    veneer: () => photo("Wood097", { contrast: 1, large: 0.7, relief: 0.35, rough: [0.45, 0.5] }),
    oak: () =>
      photo("WoodFloor051", { contrast: 0.8, large: 0.4, relief: 0.6, rough: [0.42, 0.6] }),
    metal: () => photo("Metal049A", { contrast: 0.8, large: 0.5, relief: 0.4, rough: [0.36, 0.6] }),
    carpet: () => photo("Carpet016", { contrast: 1, large: 0.2, relief: 1, rough: [0.95, 0.1] }),
    terrazzo,
    slats,
    grass: () => photo("Grass001", { contrast: 0.85, large: 0.3, relief: 0.8, rough: [0.9, 0.2] }),
  };

  const sheet = Buffer.alloc(SHEET_SIZE.width * SHEET_SIZE.height, 128);
  for (const [i, name] of GRAIN_NAMES.entries()) {
    const { light, x, y, rough } = await makers[name]();
    const half = (cell: Float32Array) => cell.map((value) => value * 0.5 + 0.5);
    [light, half(x), half(y), rough].forEach((cell, part) => {
      const { left, top } = cellAt(i, part);
      for (let row = 0; row < SIZE; row++) {
        const to = (top + row) * SHEET_SIZE.width + left;
        for (let column = 0; column < SIZE; column++) {
          sheet[to + column] = Math.round(clamp(cell[row * SIZE + column]!, 0, 1) * 255);
        }
      }
    });
  }
  return sharp(sheet, { raw: { ...SHEET_SIZE, channels: 1 } })
    .webp({ quality: 74, effort: 6 })
    .toBuffer();
}
