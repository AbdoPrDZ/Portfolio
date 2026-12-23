import { city } from "../data/city.ts";
import { land } from "../data/land.ts";
import type { Point } from "../plan.ts";

// The sea in the south: the long road to it, its shore, and how far people can go there. Only places on the map. How
// high they are is in `terrain.ts`, and what stands there in `streets.ts`.

const { sea } = land;
const { road, turn, border } = sea;

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Half the width of the road to the sea: as wide as the ring road. */
const HALF = city.ring.width / 2;
/** The road is measured in metres to the south of the plaza: from the ring road to the round place at its end. */
export const SEA_ROAD = {
  half: HALF,
  from: city.ring.radius + HALF,
  to: -turn.at[1] - Math.sqrt(turn.radius ** 2 - HALF ** 2),
};
/** Between these it bends, once to each side. At both ends it is straight. */
const [BENDS_FROM, BENDS_TO] = [SEA_ROAD.from + 8, SEA_ROAD.to - 6];

/** The middle of the road at so many metres to the south, and the direction to the sea. */
export function onSeaRoad(south: number): { at: Point; ahead: Point } {
  const long = BENDS_TO - BENDS_FROM;
  const part = Math.min(1, Math.max(0, (south - BENDS_FROM) / long));
  const [wave, fades] = [Math.sin(part * Math.PI * 2), Math.sin(part * Math.PI) ** 2];
  const leans =
    (road.bends * Math.PI * 2 * Math.cos(part * Math.PI * 2) * fades +
      road.bends * wave * Math.PI * Math.sin(part * Math.PI * 2)) /
    long;
  const size = Math.hypot(leans, 1);
  return { at: [road.bends * wave * fades, -south], ahead: [leans / size, -1 / size] };
}

/** Somebody who goes to the sea: so many metres to the right of the middle, and so far to the south. */
export function besideSeaRoad(across: number, south: number): Point {
  const { at, ahead } = onSeaRoad(south);
  return [at[0] + ahead[1] * across, at[1] - ahead[0] * across];
}

/** How far a place is from the middle of the road to the sea. */
export function fromSeaRoad([x, y]: Point) {
  const south = Math.min(SEA_ROAD.to, Math.max(SEA_ROAD.from, -y));
  const { at, ahead } = onSeaRoad(south);
  // The road never bends so much that this would be wrong by more than some centimetres.
  return Math.hypot((x - at[0]) * -ahead[1], y - at[1]);
}

/** Where the water meets the sand, for each place from west to east. Far to both sides the land goes further out. */
export function shoreline(x: number) {
  const waves = 3.2 * Math.sin(x * 0.043 + 0.7) + 1.7 * Math.sin(x * 0.112 - 0.5);
  const cape = x < 0 ? 128 * smooth(120, 300, -x) : 96 * smooth(140, 340, x);
  return sea.shore + waves - cape;
}

/** Metres from the water: on the land more than 0, and in the sea less. */
export const fromSea = ([x, y]: Point) => y - shoreline(x);

/** Whether a place lies on what is paved for the sea, with some room around it: the road, its round end, the promenade. */
export function isAtSeaRoad(at: Point, room = 0) {
  const [x, y] = at;
  if (y > -SEA_ROAD.from) return false;
  const { promenade } = sea;
  if (-y < SEA_ROAD.to && fromSeaRoad(at) < HALF + room) return true;
  if (Math.hypot(x - turn.at[0], y - turn.at[1]) < turn.radius + room) return true;
  const beside = Math.abs(x) - promenade.wide / 2;
  if (beside < room && y < promenade.from + room && y > promenade.to - room) return true;
  // Between the round place and the promenade.
  return Math.abs(x) < sea.joins + room && y < turn.at[1] && y > promenade.from - room;
}

/**
 * The room between a place and the border, in metres. Outside of it: less than 0. The land where people can go is
 * the circle of the city, and a wide strip from it into the sea.
 */
export function roomInside([x, y]: Point) {
  const inCity = city.radius - Math.hypot(x, y);
  const inStrip = y < 0 ? Math.min(border.half - Math.abs(x), y - border.end) : -Infinity;
  return Math.max(inCity, inStrip);
}

/** Metres between two buoys. */
const APART = 14;

/** Where buoys show how far somebody can swim. */
export function buoys(): Point[] {
  const { half, end } = border;
  const across = Math.round((half * 2) / APART);
  return [
    ...Array.from({ length: across + 1 }, (_, i): Point => [(i / across - 0.5) * 2 * half, end]),
    ...[-half, half].flatMap((x) => {
      // From where the water is so deep that they swim.
      const out = shoreline(x) - 17;
      const count = Math.floor((out - end) / APART);
      return Array.from({ length: Math.max(0, count) }, (_, i): Point => [
        x,
        end + (i + 1) * APART,
      ]);
    }),
  ];
}

/** The nearest place that has so much room to the border, for something that flew too far. */
export function backInside(at: Point, room: number): Point {
  if (roomInside(at) >= room) return at;
  const r = Math.hypot(...at) || 1;
  const most = city.radius - room;
  const inCity: Point = [(at[0] / r) * most, (at[1] / r) * most];
  const side = border.half - room;
  const inStrip: Point = [
    Math.min(side, Math.max(-side, at[0])),
    Math.min(0, Math.max(border.end + room, at[1])),
  ];
  const far = ([x, y]: Point) => Math.hypot(x - at[0], y - at[1]);
  return far(inCity) < far(inStrip) ? inCity : inStrip;
}
