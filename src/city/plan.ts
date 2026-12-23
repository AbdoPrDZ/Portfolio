import type { Building, City, District } from "./schema.ts";

// Turns the places in the data into positions in the city: metres, x to the east and y to the north.
// The map, the streets and the outside of the buildings all use this, so they always agree.

export type Point = readonly [x: number, y: number];

/** A rectangle on the ground. `front` is the direction of its front side, as a vector of length 1. */
export type Box = { centre: Point; front: Point; width: number; depth: number };

const add = ([x, y]: Point, [dx, dy]: Point, times = 1): Point => [x + dx * times, y + dy * times];
const right = ([x, y]: Point): Point => [y, -x];
const dot = ([ax, ay]: Point, [bx, by]: Point) => ax * bx + ay * by;

export function corners({ centre, front, width, depth }: Box): Point[] {
  const side = right(front);
  return [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ].map(([s, f]) => add(add(centre, side, (s! * width) / 2), front, (f! * depth) / 2));
}

/** The direction in which somebody from the plaza arrives. In the plaza itself: north. */
export function onward({ position: [x, y] }: District): Point {
  const distance = Math.hypot(x, y);
  return distance ? [x / distance, y / distance] : [0, 1];
}

type Spot = { across: number; along: number };

const at = (district: District, { across, along }: Spot) =>
  add(add(district.position, right(onward(district)), across), onward(district), along);

export function buildingBox(building: Building, district: District): Box {
  const ahead = onward(district);
  const [x, y] = ahead;
  const front = {
    onward: ahead,
    back: [-x, -y] as const,
    right: right(ahead),
    left: right([-x, -y]),
  }[building.faces];
  return { centre: at(district, building.position), front, ...building.size };
}

/** The middle of the entrance. */
export const entrance = ({ centre, front, depth }: Box) => add(centre, front, depth / 2);

/** The rooms in the open, which take ground beside the building. */
export const outdoorBoxes = (building: Building, district: District) =>
  building.floors.flatMap(({ rooms }) =>
    rooms.flatMap((room) =>
      room.type === "outdoor"
        ? [
            {
              room,
              box: { centre: at(district, room.position), front: onward(district), ...room.size },
            },
          ]
        : [],
    ),
  );

/**
 * The door to a place beside a building, in the middle of the wall that both have in common. `side` is -1 or 1, for
 * the wall to the left or to the right, and `z` counts toward the street. `near` and `far` are the place itself.
 */
export function sideDoor(
  { width, depth }: { width: number; depth: number },
  yard: { x0: number; x1: number; z0: number; z1: number },
) {
  const side = yard.x0 + yard.x1 < 0 ? (-1 as const) : (1 as const);
  const z = (Math.max(yard.z0, -depth / 2) + Math.min(yard.z1, depth / 2)) / 2;
  const [near, far] = side < 0 ? [-yard.x1, -yard.x0] : [yard.x0, yard.x1];
  return { side, z, near: near - width / 2, far: far - width / 2 };
}

export function squareBox(district: District): Box | undefined {
  if (!district.square) return undefined;
  return { centre: district.position, front: onward(district), ...district.square };
}

/** The street from the plaza to the square of a district. */
export function avenueBox(district: District, city: City): Box | undefined {
  if (!district.square) return undefined;
  const front = onward(district);
  const end = Math.hypot(...district.position) - district.square.depth / 2;
  // Its corners touch the edge of the round plaza, so no gap is left between them.
  const start = Math.sqrt(city.plaza.radius ** 2 - (city.avenue.width / 2) ** 2);
  return {
    centre: add([0, 0], front, (start + end) / 2),
    front,
    width: city.avenue.width,
    depth: end - start,
  };
}

/** Metres above the street of each floor, and of the roof. */
export function heights(building: Building, { floorHeight }: City) {
  const levels = building.floors.map((_, level) =>
    level === 0 ? 0 : floorHeight.ground + (level - 1) * floorHeight.upper,
  );
  return { levels, roof: levels.at(-1)! + floorHeight.upper };
}

function boxesTouch(a: Box, b: Box) {
  const first = corners(a);
  const second = corners(b);
  // Two rectangles are apart when a line fits between them, parallel to one of their sides.
  return [a.front, right(a.front), b.front, right(b.front)].every((direction) => {
    const one = first.map((corner) => dot(corner, direction));
    const other = second.map((corner) => dot(corner, direction));
    return Math.max(...one) > Math.min(...other) && Math.max(...other) > Math.min(...one);
  });
}

/**
 * How far a place is from a rectangle on the ground. Inside it: 0. The land asks this more than a million times
 * while the city loads, so it makes no lists.
 */
export function distanceTo({ centre, front, width, depth }: Box, point: Point) {
  const [x, y] = [point[0] - centre[0], point[1] - centre[1]];
  const beside = Math.abs(x * front[1] - y * front[0]) - width / 2;
  const ahead = Math.abs(x * front[0] + y * front[1]) - depth / 2;
  if (beside <= 0) return Math.max(0, ahead);
  return ahead <= 0 ? beside : Math.sqrt(beside * beside + ahead * ahead);
}

/** The nearest and the furthest distance between a rectangle and a point. */
const reach = (box: Box, point: Point) => ({
  nearest: distanceTo(box, point),
  furthest: Math.max(...corners(box).map((corner) => Math.hypot(...add(corner, point, -1)))),
});

/** Further from public ground than this, an entrance would open onto nothing. */
const DOORSTEP = 4;

/** Everything on the ground that is in the way of something else, in words a person can act on. */
export function findGroundProblems(
  city: City,
  districts: District[],
  buildings: Building[],
): string[] {
  const problems: string[] = [];
  const squares: { name: string; box: Box }[] = [];
  const avenues: { name: string; box: Box }[] = [];
  const lots: { name: string; box: Box }[] = [];
  const doors: { name: string; point: Point }[] = [];

  for (const district of districts) {
    const square = squareBox(district);
    const avenue = avenueBox(district, city);
    if (square) squares.push({ name: `the square of ${district.id}`, box: square });
    if (avenue) avenues.push({ name: `the street to ${district.id}`, box: avenue });
    for (const building of buildings.filter(({ id }) => id[0] === district.id)) {
      const box = buildingBox(building, district);
      lots.push({ name: building.id, box });
      doors.push({ name: building.id, point: entrance(box) });
      for (const { room, box: ground } of outdoorBoxes(building, district)) {
        lots.push({ name: `${building.id} ${room.id}`, box: ground });
      }
    }
  }

  // Streets cross the ring road and end in a square on purpose, so they are not compared with those.
  const pairs = [
    ...lots.flatMap((a, index) =>
      [...lots.slice(index + 1), ...squares, ...avenues].map((b) => [a, b]),
    ),
    ...squares.flatMap((a, index) => squares.slice(index + 1).map((b) => [a, b])),
  ];
  for (const [a, b] of pairs) {
    if (boxesTouch(a!.box, b!.box)) problems.push(`${a!.name} overlaps ${b!.name}`);
  }

  const inner = city.ring.radius - city.ring.width / 2;
  const outer = city.ring.radius + city.ring.width / 2;
  for (const { name, box } of [...lots, ...squares]) {
    const { nearest, furthest } = reach(box, [0, 0]);
    if (nearest < city.plaza.radius) problems.push(`${name} overlaps the plaza`);
    if (nearest < outer && furthest > inner) problems.push(`${name} overlaps the ring road`);
    if (furthest > city.radius) problems.push(`${name} is outside the city`);
  }

  for (const { name, point } of doors) {
    const distances = [
      Math.hypot(...point) - city.plaza.radius,
      ...[...squares, ...avenues].map(({ box }) => reach(box, point).nearest),
    ];
    if (Math.min(...distances) > DOORSTEP) {
      problems.push(`${name}: its entrance does not open onto a street, a square or the plaza`);
    }
  }
  return problems;
}
