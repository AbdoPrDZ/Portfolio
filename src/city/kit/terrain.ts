import { add, vec, type Vec3 } from "../../sim/space.ts";
import type { Land } from "../../sim/world.ts";
import { buildings } from "../data/buildings/index.ts";
import { city } from "../data/city.ts";
import { districts } from "../data/districts.ts";
import { land } from "../data/land.ts";
import { plaza } from "../data/plaza.ts";
import {
  avenueBox,
  buildingBox,
  distanceTo,
  onward,
  outdoorBoxes,
  squareBox,
  type Box,
  type Point,
} from "../plan.ts";
import { fromSea, fromSeaRoad, SEA_ROAD } from "./coast.ts";
import { scatter } from "./flat.ts";

// How high the ground is at every place. There is one net of triangles for the whole city: the grass and the
// streets are drawn on it, and people, cars and trees stand on it. So nothing hangs in the air or sinks in.

/** The side of a cell of the net, in metres, and in the part with the lake and the waterfall. */
const CELL = 4;
const FINE = 2;
/** The net goes this far, a little behind the hedge. In the south it goes on into the sea. */
const END = 284;
const SOUTH = END + CELL * 63;
/** Flat ground reaches further than what stands on it, so no triangle under it leans. */
const MARGIN = CELL * 1.5;
/** From flat ground to a free field, in metres. */
const SOFT = 24;

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const far = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Ground with a height of its own. Where the distance is 0, it is exactly that high. */
type Feature = { distance: (at: Point) => number; height: (at: Point) => number };

const streets = districts
  .filter(({ square }) => square)
  .map((district) => ({
    district,
    front: onward(district),
    angle: Math.atan2(onward(district)[1], onward(district)[0]),
    high: land.plateaus[district.id],
  }))
  .sort((a, b) => a.angle - b.angle);

/** Also the road to the sea leaves the ring road where that is level. */
const crossed = [...streets, { angle: -Math.PI / 2, high: 0 }].sort((a, b) => a.angle - b.angle);

/** A value of each street, and between two streets a smooth way from one to the other. */
function between(at: Point, valueOf: (street: { high: number }) => number, flat: number) {
  const angle = Math.atan2(at[1], at[0]);
  const next = crossed.findIndex((street) => street.angle > angle);
  const to = crossed[next === -1 ? 0 : next]!;
  const from = crossed.at((next === -1 ? 0 : next) - 1)!;
  const whole = (to.angle - from.angle + Math.PI * 2) % (Math.PI * 2);
  const part = (angle - from.angle + Math.PI * 2) % (Math.PI * 2);
  return mix(valueOf(from), valueOf(to), smooth(flat, whole - flat, part));
}

const { radius, width } = city.ring;
const ringHeight = (at: Point) =>
  between(at, ({ high }) => high * land.atRing, (city.avenue.width / 2 + MARGIN) / radius);

/** Along a street: up from the plaza, level at the ring road, and on to the plateau. */
function streetHeight(high: number, square: number, r: number) {
  const ring = high * land.atRing;
  const flat = width / 2 + MARGIN;
  const start = city.plaza.radius + MARGIN;
  if (r < radius) return ring * smooth(start, radius - flat, r);
  return mix(ring, high, smooth(radius + flat, square - MARGIN, r));
}

/** Along the road to the sea: over a last rise, and down to the round place at its end. */
function seaRoadHeight([, y]: Point) {
  const { rise } = land.sea.road;
  const start = SEA_ROAD.from + MARGIN;
  if (-y < rise.at) return rise.high * smooth(start, rise.at, -y);
  return mix(rise.high, land.sea.high, smooth(rise.at, SEA_ROAD.to - 2, -y));
}

/** What is built for the sea has a height of its own too. */
function seaFeatures(): Feature[] {
  const { turn, promenade, high } = land.sea;
  const middle = (promenade.from + promenade.to) / 2;
  const box = around({
    centre: [0, middle],
    front: [0, -1],
    width: promenade.wide,
    depth: promenade.from - promenade.to,
  });
  return [
    {
      distance: (at) => Math.max(0, fromSeaRoad(at) - SEA_ROAD.half - MARGIN),
      height: seaRoadHeight,
    },
    {
      distance: (at) => Math.max(0, far(at, turn.at) - turn.radius - MARGIN),
      height: () => high,
    },
    { distance: (at) => distanceTo(box, at), height: () => high },
  ];
}

const around = (box: Box, by = MARGIN): Box => ({
  ...box,
  width: box.width + by * 2,
  depth: box.depth + by * 2,
});

function features(): Feature[] {
  const level = (box: Box, high: number): Feature => {
    const wide = around(box);
    return { distance: (at) => distanceTo(wide, at), height: () => high };
  };
  const { lookout } = land;
  return [
    {
      distance: (at) => Math.max(0, Math.hypot(...at) - city.plaza.radius - MARGIN),
      height: () => 0,
    },
    {
      distance: (at) => Math.max(0, Math.abs(Math.hypot(...at) - radius) - width / 2 - MARGIN),
      height: ringHeight,
    },
    ...districts.flatMap((district): Feature[] => {
      const high = land.plateaus[district.id];
      const square = squareBox(district);
      const avenue = avenueBox(district, city);
      const [fx, fy] = onward(district);
      const start = Math.hypot(...district.position) - (square?.depth ?? 0) / 2;
      const street = avenue && { ...avenue, width: avenue.width + MARGIN * 2 };
      return [
        ...(square ? [level(square, high)] : []),
        ...(street
          ? [
              {
                distance: (at: Point) => distanceTo(street, at),
                height: ([x, y]: Point) => streetHeight(high, start, x * fx + y * fy),
              },
            ]
          : []),
        ...buildings
          .filter(({ id }) => id[0] === district.id)
          .flatMap((building) => [
            level(buildingBox(building, district), high),
            ...outdoorBoxes(building, district).map(({ box }) => level(box, high)),
          ]),
      ];
    }),
    {
      distance: (at) => Math.max(0, far(at, lookout.at) - lookout.radius - MARGIN),
      height: () => lookout.high,
    },
    {
      // The path starts at the ring road and ends at the lookout.
      distance: ([x, y]) => {
        const end = lookout.at[1];
        const beside = Math.max(0, Math.abs(x - lookout.at[0]) - lookout.path / 2 - MARGIN);
        return Math.hypot(beside, Math.max(0, radius - y, y - end));
      },
      height: ([, y]) => {
        const start = radius + width / 2 + MARGIN;
        const end = lookout.at[1] - lookout.radius - MARGIN;
        return mix(
          ringHeight(lookout.at),
          lookout.high,
          smooth(start, Math.max(end, start + 1), y),
        );
      },
    },
    ...seaFeatures(),
  ];
}
const all = features();
const atSea = seaFeatures();

/** Gentle waves, so that no field is a table. */
const waves = ([x, y]: Point) =>
  Math.sin(x * 0.051 + 1.3) * Math.cos(y * 0.043 - 0.4) * 0.9 +
  Math.sin(x * 0.023 - y * 0.031 + 2.1) * 0.8;

/** Mountains far around the city. */
function range(at: Point) {
  const r = Math.hypot(...at);
  if (r < 262) return 0;
  const degrees = ((Math.atan2(at[1], at[0]) * 180) / Math.PI + 360) % 360;
  const list = land.range;
  const i = list.findLastIndex(([angle]) => angle <= degrees);
  const [a0, h0] = list[i]!;
  const [a1, h1] = i + 1 < list.length ? list[i + 1]! : [360, list[0]![1]];
  const high = mix(h0, h1, smooth(a0, a1, degrees));
  const turn = (degrees * Math.PI) / 180;
  // Ridges: some long, some short, and different at each distance.
  const ridge =
    0.62 +
    0.22 * Math.sin(turn * 11 + r * 0.013) +
    0.13 * Math.sin(turn * 23 - r * 0.031 + 1.7) +
    0.07 * Math.sin(turn * 47 + r * 0.06);
  return high * ridge * smooth(262, 400, r) * (1 - 0.35 * smooth(430, 640, r));
}

/** From 0 in the middle of the lake to 1 at its shore. Its shape is a little irregular. */
export function acrossLake([x, y]: Point) {
  const { lake } = land;
  const [dx, dy] = [(x - lake.at[0]) / lake.wide, (y - lake.at[1]) / lake.long];
  const turn = Math.atan2(dy, dx);
  const shape = 1 + 0.07 * Math.sin(turn * 3 + 0.6) + 0.05 * Math.sin(turn * 5 - 1);
  return Math.hypot(dx, dy) / shape;
}

/** How high the water of the stream stands, over the fall. */
export const streamLevel = land.lake.level + land.fall.high;

/** The mountain with its spring, and the lake before it. */
function carved(at: Point, before: number) {
  const [x, y] = at;
  const { lake, mountain, fall } = land;
  let high = before;

  const away = far(at, mountain.at);
  if (away < mountain.foot) {
    const turn = Math.atan2(y - mountain.at[1], x - mountain.at[0]);
    const rough = 1 + 0.12 * Math.sin(turn * 5 + 0.7) + 0.07 * Math.sin(turn * 9 + away * 0.2);
    const up = 1 - smooth(0, mountain.foot * Math.min(1, rough), away);
    high += mountain.high * up ** 1.25;
  }

  // The rock wall, left and right of the water. Behind it the ground is at least as high as the stream.
  const top = streamLevel;
  const beside = Math.abs(x - fall.lip[0]);
  const wall = 1 - smooth(fall.wide * 1.1, fall.wide * 2.9, beside);
  if (wall > 0 && y > fall.lip[1] - 8) {
    const behind = smooth(fall.lip[1] - 7, fall.lip[1], y);
    const rock = lake.level - 1 + (top + 1.4 - lake.level + 1) * behind;
    high = mix(
      high,
      y < fall.spring[1] ? Math.max(rock, y > fall.lip[1] ? high : rock) : high,
      wall,
    );
    // The bed of the stream.
    const inBed = 1 - smooth(fall.wide / 2 - 0.5, fall.wide / 2 + 1.5, beside);
    if (y >= fall.lip[1] - 0.1 && y < fall.spring[1] + 4) {
      const ends = 1 - smooth(fall.spring[1], fall.spring[1] + 4, y);
      high = mix(high, top - 0.5, inBed * ends);
    }
  }

  const q = acrossLake(at);
  if (q < 1.7) {
    const shore = lake.level + 0.55;
    // The wall of rock goes straight down into the water, everywhere else there is a flat shore.
    const isWall = wall * smooth(fall.lip[1] - 10, fall.lip[1] - 7, y);
    const flat = mix(high, shore, (1 - smooth(1.06, 1.7, q)) * (1 - isWall));
    const under = lake.level - lake.deep * (1 - smooth(0.35, 1, q)) - 0.02;
    high = mix(Math.min(flat, mix(under, shore, smooth(0.93, 1.08, q))), flat, smooth(1, 1.12, q));
    if (isWall > 0 && q < 1.12) high = mix(high, flat, isWall * smooth(0.9, 1, q));
  }
  // Under the fall the rock goes straight down, into deep water.
  if (y > lake.at[1] && y < fall.lip[1] - 0.1) {
    const inPool =
      smooth(lake.at[1] + 12, lake.at[1] + 18, y) *
      (1 - smooth(fall.wide / 2 + 0.3, fall.wide / 2 + 2.4, beside));
    high = mix(high, Math.min(high, lake.level - 1.7), inPool);
  }
  return high;
}

/** The land falls to the sea: a flat beach in the middle, and rocks at the capes. Under the water it goes on. */
function shored(at: Point, before: number) {
  const { level, deep } = land.sea;
  const away = fromSea(at);
  if (away > 130) return before;
  const cape = smooth(130, 210, Math.abs(at[0]));
  const inland = smooth(mix(30, 4, cape), mix(130, 46, cape), away);
  const beach =
    away > 0
      ? level + Math.min(2.6, away * 0.078)
      : level - Math.min(deep, -away * 0.064) - Math.max(0, -away - 80) * 0.06;
  return mix(beach, before, inland);
}

/** The height that the ground should have. The net below is made from it. */
function shapeAt(at: Point) {
  const r = Math.hypot(...at);
  let [sum, weights] = [0, 0];
  // Outside of the city there is nothing but fields and mountains.
  const near = r < city.radius + SOFT ? all : at[1] < 0 && Math.abs(at[0]) < 100 ? atSea : [];
  for (const { distance, height } of near) {
    const away = distance(at);
    if (away <= 0) return height(at);
    if (away >= SOFT) continue;
    const weight = ((SOFT - away) / (SOFT * away)) ** 2;
    sum += height(at) * weight;
    weights += weight;
  }
  const base = between(at, ({ high }) => high, 0.1) * smooth(city.plaza.radius, 190, r);
  // Bent a little, because no real hill is round.
  const bent: Point = [
    at[0] + 7 * Math.sin(at[1] * 0.062 + 0.8) + 3 * Math.sin(at[1] * 0.17),
    at[1] + 7 * Math.sin(at[0] * 0.057 - 1.1) + 3 * Math.sin(at[0] * 0.15 + 2),
  ];
  const hills = [...land.hills, ...land.sea.capes].reduce(
    (high, hill) => high + hill.high * (1 - smooth(hill.top, hill.foot, far(bent, hill.at))),
    0,
  );
  const field = shored(at, carved(at, base + hills + waves(at)) + range(at));
  // A field counts everywhere, and flat ground more the nearer it is.
  const own = 5 / SOFT ** 2;
  return (sum + field * own) / (weights + own);
}

/** The lines of the net, closer together at the lake. */
function lines(start: number, from: number, to: number) {
  const made = [start];
  while (made.at(-1)! < END) {
    const last = made.at(-1)!;
    made.push(last + (last >= from && last < to ? FINE : CELL));
  }
  return made;
}
const { lake, mountain } = land;
const xs = lines(-END, lake.at[0] - lake.wide - 9, lake.at[0] + lake.wide + 5);
const ys = lines(-SOUTH, lake.at[1] - lake.long - 11, mountain.at[1] + 4);

/** For each metre: in which column or row it is. */
const tableOf = (all: number[]) => {
  let i = 0;
  const start = all[0]!;
  return Uint16Array.from({ length: Math.ceil(END - start) + CELL * 2 }, (_, metre) => {
    while (i < all.length - 2 && all[i + 1]! <= metre + start) i++;
    return i;
  });
};
const tables = { x: tableOf(xs), y: tableOf(ys) };
const cellOf = (all: number[], table: Uint16Array, value: number) => {
  const metre = Math.min(table.length - 1, Math.max(0, Math.floor(value - all[0]!)));
  let i = table[metre]!;
  while (i < all.length - 2 && all[i + 1]! <= value) i++;
  return i;
};

const columns = xs.length;
let heights: Float32Array | null = null;
/** Made when somebody asks for it the first time: it takes a moment. */
function makeHeights() {
  heights = new Float32Array(columns * ys.length);
  for (const [row, y] of ys.entries())
    for (const [i, x] of xs.entries()) heights[row * columns + i] = shapeAt([x, y]);
  return heights;
}
const nodeAt = (i: number, row: number) => (heights ?? makeHeights())[row * columns + i]!;

/** Beside the road to the sea and at the beach the net is drawn between these lines, from west to east. */
const [WEST, EAST] = [-1, 1].map((side) => {
  const wanted = side * (land.sea.border.half + 34);
  return xs.reduce((best, x) => (Math.abs(x - wanted) < Math.abs(best - wanted) ? x : best));
}) as [number, number];
const isInStrip = ([x, y]: Point) => y < 0 && x >= WEST && x < EAST;
/** Whether a cell is drawn, by its corner in the south-west. Behind them larger triangles are enough. */
export const isFine = (corner: Point) => Math.hypot(...corner) <= END - 3 || isInStrip(corner);

/** A net with large cells for the coast around the beach, as far as the haze lets anybody see. */
export const coast = {
  xs: [
    ...[-1500, -1100, -860, -700, -600, -520, -460, -410, -370, -334, -304],
    ...[-280, -258, -238, -220, -202, -186, -170, -155, -140, WEST],
    ...[WEST + 20, EAST - 20, EAST],
    ...[142, 157, 172, 188, 204, 222, 240, 260, 284, 310, 340, 374, 410, 460, 520, 600, 700],
    ...[860, 1100, 1500],
  ],
  ys: [
    ...[-1700, -1300, -1040, -880, -770, -690, -640, -608, -586, -568, -SOUTH],
    ...[-520, -505, -490, -476, -462, -448, -434, -420, -404, -386, -366, -344, -320, -294],
    ...[-268, -240],
  ],
  /** Where the fine net lies already. At its edges both are there, so no gap can be seen. */
  isInside: ([x, y]: Point) => (x > WEST && x < EAST && y > -SOUTH) || Math.hypot(x, y) < END - 9,
  isInStrip,
};

/** The net of the ground, for drawing. Each cell has two triangles, divided from south-west to north-east. */
export const net = { xs, ys, high: nodeAt };

/** The plane of the triangle at a place: its height there, and how it rises to the east and to the north. */
function planeAt(x: number, y: number) {
  const [i, row] = [cellOf(xs, tables.x, x), cellOf(ys, tables.y, y)];
  const [wide, long] = [xs[i + 1]! - xs[i]!, ys[row + 1]! - ys[row]!];
  const [u, v] = [(x - xs[i]!) / wide, (y - ys[row]!) / long];
  const [sw, se, nw, ne] = [
    nodeAt(i, row),
    nodeAt(i + 1, row),
    nodeAt(i, row + 1),
    nodeAt(i + 1, row + 1),
  ];
  const [east, north] = u > v ? [se - sw, ne - se] : [ne - nw, nw - sw];
  return { high: sw + east * u + north * v, east: east / wide, north: north / long };
}

/** The height of the ground at a place on the map. */
export function heightAt([x, y]: Point): number {
  const inNet = Math.abs(x) < END - 1 && y < END - 1 && y > 1 - SOUTH;
  return inNet ? planeAt(x, y).high : shapeAt([x, y]);
}

/** The direction in which the ground faces, softened over the cells around: for light, not for feet. */
export function softNormalAt([x, y]: Point): Vec3 {
  const by = 2;
  const east = (heightAt([x + by, y]) - heightAt([x - by, y])) / (by * 2);
  const north = (heightAt([x, y + by]) - heightAt([x, y - by])) / (by * 2);
  const long = Math.hypot(east, 1, north);
  return vec(-east / long, 1 / long, north / long);
}

/** A corner of the ground: a place on the map with its height. */
export type Corner = { at: Point; high: number };

/** The part of a piece on the left side of a line from `a` to `b`. */
function cut(piece: Point[], [ax, ay]: Point, [bx, by]: Point): Point[] {
  const side = ([x, y]: Point) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  return piece.flatMap((here, i): Point[] => {
    const next = piece[(i + 1) % piece.length]!;
    const [a, b] = [side(here), side(next)];
    const kept: Point[] = a >= 0 ? [here] : [];
    if ((a > 0 && b < 0) || (a < 0 && b > 0)) {
      const t = a / (a - b);
      kept.push([mix(here[0], next[0], t), mix(here[1], next[1], t)]);
    }
    return kept;
  });
}

/** Lays a flat piece without hollow corners on the ground. On a slope it is cut along the triangles of the net. */
export function draped(piece: Point[]): Corner[][] {
  const [px, py] = [piece.map(([x]) => x), piece.map(([, y]) => y)];
  const [i0, i1] = [Math.min(...px), Math.max(...px)].map((x) => cellOf(xs, tables.x, x)) as [
    number,
    number,
  ];
  const [j0, j1] = [Math.min(...py), Math.max(...py)].map((y) => cellOf(ys, tables.y, y)) as [
    number,
    number,
  ];
  const first = nodeAt(i0, j0);
  let isLevel = true;
  for (let j = j0; j <= j1 + 1 && isLevel; j++)
    for (let i = i0; i <= i1 + 1 && isLevel; i++) isLevel = Math.abs(nodeAt(i, j) - first) < 1e-4;
  if (isLevel) return [piece.map((at) => ({ at, high: first }))];

  const area = piece.reduce((sum, [x, y], i) => {
    const [nx, ny] = piece[(i + 1) % piece.length]!;
    return sum + x * ny - nx * y;
  }, 0);
  const whole = area < 0 ? [...piece].reverse() : piece;
  const parts: Corner[][] = [];
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const [sw, se, ne, nw]: Point[] = [
        [xs[i]!, ys[j]!],
        [xs[i + 1]!, ys[j]!],
        [xs[i + 1]!, ys[j + 1]!],
        [xs[i]!, ys[j + 1]!],
      ];
      for (const [a, b, c] of [
        [sw!, se!, ne!],
        [sw!, ne!, nw!],
      ] as const) {
        const part = cut(cut(cut(whole, a, b), b, c), c, a);
        if (part.length < 3) continue;
        const [ha, hb, hc] = [a, b, c].map(([x, y]) =>
          nodeAt(xs[i] === x ? i : i + 1, ys[j] === y ? j : j + 1),
        ) as [number, number, number];
        const det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
        parts.push(
          part.map(([x, y]) => {
            const s = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / det;
            const t = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / det;
            return { at: [x, y] as Point, high: ha + (hb - ha) * s + (hc - ha) * t };
          }),
        );
      }
    }
  }
  return parts;
}

/** Whether plants and lamps can stand here: not in the water, not on rock, and not before the view of the lake. */
export function isMeadow(at: Point, room: number) {
  const { lookout, fall } = land;
  if (acrossLake(at) < 1.12 + room / 30) return false;
  // Nothing of this grows in the sand.
  if (fromSea(at) < 40 + room) return false;
  if (far(at, lookout.at) < lookout.radius + room) return false;
  // From the plaza the fall is seen behind the fountain.
  if (at[1] > 0 && at[1] < lake.at[1] && Math.abs(at[0]) < 11 + room) return false;
  if (Math.abs(at[0]) < fall.wide + room && at[1] > lake.at[1]) return false;
  return softNormalAt(at).y > 0.86;
}

/** Puts something that was planned for flat ground on the real one. */
export const raised = <T extends { at: Vec3 }>(thing: T): T => ({
  ...thing,
  at: add(thing.at, vec(0, heightAt([thing.at.x, -thing.at.z]))),
});

/** How deep the water is at a place. Dry ground: 0. */
export function waterAt(at: Point): number {
  const deep = (level: number) => Math.max(0, level - heightAt(at));
  if (acrossLake(at) < 1.15) return deep(land.lake.level);
  if (fromSea(at) < 12) return deep(land.sea.level);
  const { fall } = land;
  const isUnder = Math.abs(at[0] - fall.lip[0]) < fall.wide / 2 + 1.5;
  if (Math.hypot(...at) < plaza.fountain.radius - plaza.fountain.wall)
    return deep(plaza.fountain.level);
  if (isUnder && at[1] > land.lake.at[1] && at[1] < fall.lip[1]) return deep(land.lake.level);
  return isUnder && at[1] >= fall.lip[1] && at[1] < fall.spring[1] + 3 ? deep(streamLevel) : 0;
}

/** How somebody who walks finds the ground, in the space of the 3D world. */
export const ground: Land = {
  height: (x, z) => heightAt([x, -z]),
  normal(x, z) {
    const { east, north } = planeAt(x, -z);
    const long = Math.hypot(east, 1, north);
    return vec(-east / long, 1 / long, north / long);
  },
  water: (x, z) => waterAt([x, -z]),
};

/** Stones around the lake and at the waterfall: where they lie, how large they are, and how they are turned. */
export function rocks(): { at: Point; size: number; turn: number; kind: number }[] {
  const random = scatter(19);
  const { fall } = land;
  const made: ReturnType<typeof rocks> = [];
  const put = (at: Point, size: number) =>
    made.push({ at, size, turn: random() * Math.PI * 2, kind: Math.floor(random() * 3) });
  // Both sides of the fall, from the water up to the stream: large ones, and small ones that fill the gaps.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 17; i++) {
      const up = (i + random() * 0.9) / 17;
      const size = i % 3 === 0 ? 2.3 + random() * 1.3 : 0.9 + random() * 1.2;
      put(
        [
          side * (fall.wide / 2 + 0.5 + size * 0.55 + random() ** 2 * 5),
          mix(fall.lip[1] - 8.5, fall.lip[1] + 1.5, up),
        ],
        size,
      );
    }
    for (let i = 0; i < 7; i++)
      put(
        [side * (fall.wide / 2 + 0.9 + random() * 2.4), fall.lip[1] + 2 + i * 2.2],
        0.7 + random() * 1.2,
      );
  }
  for (let i = 0; i < 46; i++) {
    const turn = random() * Math.PI * 2;
    // The lookout stays free, and so does the view from it.
    if (Math.sin(turn) < -0.55) continue;
    const q = 0.98 + random() * 0.16;
    put(
      [
        land.lake.at[0] + Math.cos(turn) * land.lake.wide * q,
        land.lake.at[1] + Math.sin(turn) * land.lake.long * q,
      ],
      0.4 + random() ** 2 * 1.7,
    );
  }
  return made;
}
