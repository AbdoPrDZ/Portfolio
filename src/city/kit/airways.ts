import { land } from "../data/land.ts";
import { buildingBox, onward, squareBox, type Point } from "../plan.ts";
import type { Building, City, District } from "../schema.ts";
import { frame } from "./flat.ts";

// Where drones fly in the city, and where one waits for the visitor. Like the lanes of the cars, all of it is calculated
// from the numbers of the streets: the ways lead over streets, squares and water, never over a roof that is in the way.

/** Metres to the east and to the north, and over the ground at that place. */
export type AirPoint = readonly [x: number, y: number, high: number];

/** A way that a drone flies around and around. */
export type Airway = {
  id: string;
  points: AirPoint[];
  /** Metres per second. */
  speed: number;
  /** The same while it uses its turbo, now and then. Only on a way without narrow bends. */
  turbo?: number;
  /** It carries a parcel. The others carry only their camera. */
  hasCargo: boolean;
};

export type Airways = {
  ways: Airway[];
  /** A drone waits here for somebody who wants to fly it, and looks in a direction. Its goggles lie on the stand. */
  pads: { id: string; at: Point; toward: Point; stand: Point }[];
};

/** The round table on which a drone waits, and the stand beside it, in metres. */
export const PAD = { radius: 0.85, high: 0.2 };
export const STAND = { width: 0.5, depth: 0.4, high: 1.08, beside: 1.7 };

const TURN = Math.PI * 2;
/** In metres over the ground. The trees beside the streets end at 12. */
const HIGH = { street: 17, plaza: 16, ring: 15, back: 20, tower: 24, lake: 13, over: 46 };

const round = (
  [x, y]: Point,
  [wide, long]: Point,
  high: number,
  { points = 16, way = 1 }: { points?: number; way?: 1 | -1 } = {},
): AirPoint[] =>
  Array.from({ length: points }, (_, i) => {
    const angle = (i / points) * TURN * way;
    return [x + Math.cos(angle) * wide, y + Math.sin(angle) * long, high];
  });

export function airwaysOf({
  city,
  districts,
  buildings,
}: {
  city: City;
  districts: District[];
  buildings: Building[];
}): Airways {
  const { radius } = city.ring;
  const streets = districts
    .filter((district) => squareBox(district))
    .map((district) => {
      const ahead = onward(district);
      return { id: district.id, district, ahead, angle: Math.atan2(ahead[1], ahead[0]) };
    })
    .sort((a, b) => a.angle - b.angle);
  const on = (r: number, angle: number, high: number): AirPoint => [
    Math.cos(angle) * r,
    Math.sin(angle) * r,
    high,
  ];

  const ways: Airway[] = [
    {
      id: "ring",
      points: round([0, 0], [radius, radius], HIGH.ring, { points: 26 }),
      speed: 9,
      turbo: 26,
      hasCargo: true,
    },
    {
      id: "ring-back",
      points: round([0, 0], [radius - 9, radius - 9], HIGH.back, { points: 24, way: -1 }),
      speed: 11,
      turbo: 29,
      hasCargo: true,
    },
    {
      id: "plaza",
      points: round([0, 0], [24, 24], HIGH.plaza, { points: 12 }),
      speed: 5.5,
      hasCargo: false,
    },
    {
      id: "over",
      points: round([0, 0], [178, 178], HIGH.over, { points: 26, way: -1 }),
      speed: 13,
      turbo: 34,
      hasCargo: true,
    },
    {
      id: "lake",
      points: round(
        [land.lake.at[0], land.lake.at[1] - 4],
        [land.lake.wide - 7, land.lake.long - 5],
        HIGH.lake,
      ),
      speed: 6,
      hasCargo: false,
    },
  ];
  // Out of the plaza over one street and back over the next one.
  for (let i = 0; i + 1 < streets.length; i += 2) {
    const [a, b] = [streets[i]!, streets[i + 1]!];
    const middle = (a.angle + b.angle) / 2;
    ways.push({
      id: `street-${a.id}${b.id}`,
      points: [
        on(40, middle, HIGH.plaza),
        on(58, a.angle, HIGH.street),
        on(92, a.angle, HIGH.street),
        on(124, a.angle + 0.05, HIGH.street + 2),
        on(radius, middle, HIGH.back + 4),
        on(124, b.angle - 0.05, HIGH.street + 2),
        on(92, b.angle, HIGH.street),
        on(58, b.angle, HIGH.street),
      ],
      speed: 7.5 + i / 2,
      hasCargo: i % 4 === 0,
    });
  }
  // Around the tallest building of the first open district: its camera looks at the facade.
  const tower = buildings.find(({ id }) => id === "b1");
  const own = tower && districts.find(({ id }) => id === tower.id[0]);
  if (tower && own) {
    const { centre, width, depth } = buildingBox(tower, own);
    const far = Math.hypot(width, depth) / 2 + 6;
    ways.push({
      id: "tower",
      points: round(centre, [far, far], HIGH.tower, { points: 12 }),
      speed: 4.5,
      hasCargo: false,
    });
  }

  const pads: Airways["pads"] = [];
  /** `side` is -1 or 1: the stand is to the left or to the right of somebody who looks where the drone looks. */
  const pad = (id: string, at: Point, toward: Point, side: 1 | -1) =>
    pads.push({ id, at, toward, stand: frame(at, toward)(STAND.beside * side, -0.5) });
  // Beside the way to the pavilion, where every visitor begins, across from the car.
  const front = buildings.find(({ id }) => id.startsWith("p"));
  const home = districts.find(({ id }) => id === "p");
  if (front && home) {
    const [x, y] = buildingBox(front, home).centre;
    const angle = Math.atan2(y, x) - (12 * Math.PI) / 180;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    pad("p", [cos * 40, sin * 40], [-cos, -sin], 1);
  }
  for (const { id, district, ahead } of streets) {
    // On the other side of the square than the car.
    pad(id, frame(district.position, ahead)(-13.6, -5.2), [ahead[1], -ahead[0]], -1);
  }
  const { at, radius: wide } = land.lookout;
  pad("lake", [at[0] - wide * 0.42, at[1] - 2.2], [0, 1], -1);
  return { ways, pads };
}
