import { land } from "../data/land.ts";
import { distanceTo, avenueBox, buildingBox, onward, squareBox, type Point } from "../plan.ts";
import type { Building, City, District, DistrictId } from "../schema.ts";
import { besideSeaRoad, isAtSeaRoad, onSeaRoad } from "./coast.ts";
import { frame, type Frame } from "./flat.ts";

// Where cars drive in the city: lanes on the right side of every street, a round way in the plaza and in each square,
// and the ring road. It is all calculated from the same numbers as the streets.

/** Where a car can take somebody. */
export type StopId = DistrictId | "lake" | "sea";

/** One direction of a piece of road. It leads from one node to another. */
export type Lane = { from: string; to: string; points: Point[] };
export type Roads = {
  lanes: Lane[];
  /** The nodes at which a car stops for a place. */
  stops: { id: StopId; nodes: string[] }[];
  /** A place where a car stands and waits, and where it looks. */
  parking: { id: string; at: Point; toward: Point }[];
  /** Whether a place has a hard ground. On grass a car is slower. */
  isPaved: (at: Point) => boolean;
};

/** From the middle of a street to the middle of a lane. */
const LANE = 2.2;
/** The round ways: around the fountain, in the middle of a square, and around the bed at the sea. */
const ROUND = { plaza: 15.5, square: 5.2, sea: 9.6 };
/** So far from the middle of a crossing its lanes begin to bend. */
const CROSSING = 11;
/** Metres between two points of a lane. */
const EVERY = 1;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const far = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const along = (count: number, at: (t: number) => Point) =>
  Array.from({ length: count + 1 }, (_, i) => at(i / count));

const straight = (a: Point, b: Point) =>
  along(Math.max(1, Math.round(far(a, b) / EVERY)), (t) => [
    mix(a[0], b[0], t),
    mix(a[1], b[1], t),
  ]);

/** Around a middle, from one angle to another. A smaller second angle goes with the clock. */
const round = ([x, y]: Point, r: number, from: number, to: number) =>
  along(Math.max(2, Math.round((Math.abs(to - from) * r) / EVERY)), (t) => {
    const angle = mix(from, to, t);
    return [x + Math.cos(angle) * r, y + Math.sin(angle) * r];
  });

type Aim = { at: Point; to: Point };
/** A soft bend from one direction into another. */
function bend(a: Aim, b: Aim): Point[] {
  const long = far(a.at, b.at);
  const by = long * 0.4;
  const [p, q]: Point[] = [
    [a.at[0] + a.to[0] * by, a.at[1] + a.to[1] * by],
    [b.at[0] - b.to[0] * by, b.at[1] - b.to[1] * by],
  ];
  return along(Math.max(3, Math.round((long * 1.1) / EVERY)), (t) => {
    const s = 1 - t;
    const [k0, k1, k2, k3] = [s ** 3, 3 * s * s * t, 3 * s * t * t, t ** 3];
    return [0, 1].map(
      (c) => k0 * a.at[c]! + k1 * p![c]! + k2 * q![c]! + k3 * b.at[c]!,
    ) as unknown as Point;
  });
}

const DEGREE = Math.PI / 180;
const TURN = Math.PI * 2;

/** Somebody on a circle against the clock (1) or with it (-1). */
const onCircle = ([x, y]: Point, r: number, angle: number, way: 1 | -1 = 1): Aim => ({
  at: [x + Math.cos(angle) * r, y + Math.sin(angle) * r],
  to: [-Math.sin(angle) * way, Math.cos(angle) * way],
});

export function roadsOf({
  city,
  districts,
  buildings,
}: {
  city: City;
  districts: District[];
  buildings: Building[];
}): Roads {
  const { radius } = city.ring;
  const lanes: Lane[] = [];
  const lane = (from: string, to: string, points: Point[]) => lanes.push({ from, to, points });
  const parking: Roads["parking"] = [];
  const stops: Roads["stops"] = [];

  const streets = districts
    .filter(({ square }) => square)
    .map((district) => {
      const ahead = onward(district);
      const angle = Math.atan2(ahead[1], ahead[0]);
      return { id: district.id, district, ahead, angle: (angle + TURN) % TURN };
    })
    .sort((a, b) => a.angle - b.angle);
  const middle: Point = [0, 0];
  const edge = city.plaza.radius - 14;

  /** The ring road between two streets, and in the middle of it the crossing with the road to the sea. */
  function seaRoad(
    gap: Record<"before" | "after", string> &
      Record<"from" | "to" | "bow", number> & { middle: number },
  ) {
    const { before, after, from, to, bow } = gap;
    const [near, far] = [gap.middle - bow, gap.middle + bow];
    const [r0, r1] = [radius + LANE, radius - LANE];
    lane(`${before}.ring+`, "sea.at+", round(middle, r0, from, near));
    lane("sea.at+", "sea.on+", round(middle, r0, near, far));
    lane("sea.on+", `${after}.at-ring+`, round(middle, r0, far, to));
    lane(`${after}.ring-`, "sea.at-", round(middle, r1, to, far));
    lane("sea.at-", "sea.on-", round(middle, r1, far, near));
    lane("sea.on-", `${before}.at-ring-`, round(middle, r1, near, from));

    const { at, radius: wide } = land.sea.turn;
    const [start, gate] = [radius + CROSSING, -at[1] - ROUND.sea - 8];
    const out = (south: number): Aim => ({
      at: besideSeaRoad(LANE, south),
      to: onSeaRoad(south).ahead,
    });
    const home = (south: number): Aim => {
      const [x, y] = onSeaRoad(south).ahead;
      return { at: besideSeaRoad(-LANE, south), to: [-x, -y] };
    };
    lane("sea.at+", "sea.out", bend(onCircle(middle, r0, near), out(start)));
    lane("sea.at-", "sea.out", bend(onCircle(middle, r1, far, -1), out(start)));
    lane("sea.home", "sea.on+", bend(home(start), onCircle(middle, r0, far)));
    lane("sea.home", "sea.on-", bend(home(start), onCircle(middle, r1, near, -1)));

    // Along all bends of the road, and around the bed at its end. The car stops where it looks at the water.
    const count = Math.round((gate - start) / EVERY);
    const [west, south, east] = [180, 270, 360].map((degrees) => degrees * DEGREE) as [
      number,
      number,
      number,
    ];
    lane("sea.out", "sea.stop", [
      ...along(count, (t) => out(mix(start, gate, t)).at),
      ...bend(out(gate), onCircle(at, ROUND.sea, west)).slice(1),
      ...round(at, ROUND.sea, west, south).slice(1),
    ]);
    lane("sea.stop", "sea.home", [
      ...round(at, ROUND.sea, south, east),
      ...bend(onCircle(at, ROUND.sea, east), home(gate)).slice(1),
      ...along(count, (t) => home(mix(gate, start, t)).at).slice(1),
    ]);
    // At the edge of the round place, on the side of the promenade.
    const beside = -38 * DEGREE;
    const spot = wide - 2.3;
    parking.push({
      id: "sea",
      at: [at[0] + Math.cos(beside) * spot, at[1] + Math.sin(beside) * spot],
      toward: [-Math.sin(beside), Math.cos(beside)],
    });
  }

  for (const [i, { id, district, ahead, angle }] of streets.entries()) {
    const at: Frame = frame(middle, ahead);
    const back: Point = [-ahead[0], -ahead[1]];
    const out = (along: number): Aim => ({ at: at(LANE, along), to: ahead });
    const home = (along: number): Aim => ({ at: at(-LANE, along), to: back });
    const [near, behind] = [radius - CROSSING, radius + CROSSING];
    const square = Math.hypot(...district.position);
    const gate = square - ROUND.square - 6;

    // Out of the plaza, over the crossing, once around in the square, and back.
    lane(`${id}.out`, `${id}.near`, straight(out(edge).at, out(near).at));
    lane(`${id}.near`, `${id}.behind`, straight(out(near).at, out(behind).at));
    const arrives = onCircle(district.position, ROUND.square, angle - 90 * DEGREE);
    lane(`${id}.behind`, `${id}.stop`, [
      ...straight(out(behind).at, out(gate).at),
      ...bend(out(gate), arrives).slice(1),
    ]);
    const leaves = onCircle(district.position, ROUND.square, angle + 90 * DEGREE);
    lane(`${id}.stop`, `${id}.home-behind`, [
      ...round(district.position, ROUND.square, angle - 90 * DEGREE, angle + 90 * DEGREE),
      ...bend(leaves, home(gate)).slice(1),
      ...straight(home(gate).at, home(behind).at).slice(1),
    ]);
    lane(`${id}.home-behind`, `${id}.home-near`, straight(home(behind).at, home(near).at));
    lane(`${id}.home-near`, `${id}.home`, straight(home(near).at, home(edge).at));

    // The round way in the plaza goes against the clock.
    const by = 22 * DEGREE;
    const [exit, entry] = [angle - by, angle + by];
    lane(`plaza.${id}.exit`, `${id}.out`, bend(onCircle(middle, ROUND.plaza, exit), out(edge)));
    lane(`${id}.home`, `plaza.${id}.entry`, bend(home(edge), onCircle(middle, ROUND.plaza, entry)));
    lane(`plaza.${id}.exit`, `plaza.${id}.entry`, round(middle, ROUND.plaza, exit, entry));

    // The ring road: outside against the clock, inside with it.
    const bow = CROSSING / radius;
    const next = streets[(i + 1) % streets.length]!;
    const nextAngle = next.angle > angle ? next.angle : next.angle + TURN;
    const [r0, r1] = [radius + LANE, radius - LANE];
    const isLake = Math.abs(Math.atan2(land.lake.at[1], land.lake.at[0]) - (angle + nextAngle) / 2);
    /** The street that leads to the lake begins here. */
    const half = isLake < 0.2 ? Math.atan2(land.lake.at[1], land.lake.at[0]) : null;
    const [a, b] = [angle + bow, nextAngle - bow];
    const south = TURN * 0.75;
    if (Math.abs(south - (angle + nextAngle) / 2) < 0.2) {
      seaRoad({ before: id, after: next.id, from: a, to: b, middle: south, bow });
    } else if (half === null) {
      lane(`${id}.ring+`, `${next.id}.at-ring+`, round(middle, r0, a, b));
      lane(`${next.id}.ring-`, `${id}.at-ring-`, round(middle, r1, b, a));
    } else {
      lane(`${id}.ring+`, "lake.+", round(middle, r0, a, half));
      lane("lake.+", `${next.id}.at-ring+`, round(middle, r0, half, b));
      lane(`${next.id}.ring-`, "lake.-", round(middle, r1, b, half));
      lane("lake.-", `${id}.at-ring-`, round(middle, r1, half, a));
    }
    // What arrives at the crossing, and where it can go. Nobody turns around there.
    const arriving = [
      { node: `${id}.near`, aim: out(near), arm: "home" },
      { node: `${id}.home-behind`, aim: home(behind), arm: "square" },
      { node: `${id}.at-ring+`, aim: onCircle(middle, r0, angle - bow), arm: "before" },
      { node: `${id}.at-ring-`, aim: onCircle(middle, r1, angle + bow, -1), arm: "after" },
    ];
    const leaving = [
      { node: `${id}.behind`, aim: out(behind), arm: "square" },
      { node: `${id}.home-near`, aim: home(near), arm: "home" },
      { node: `${id}.ring+`, aim: onCircle(middle, r0, angle + bow), arm: "after" },
      { node: `${id}.ring-`, aim: onCircle(middle, r1, angle - bow, -1), arm: "before" },
    ];
    for (const from of arriving) {
      for (const to of leaving) {
        const isStraight =
          (from.arm === "home" && to.arm === "square") ||
          (from.arm === "square" && to.arm === "home");
        if (from.arm !== to.arm && !isStraight) lane(from.node, to.node, bend(from.aim, to.aim));
      }
    }

    stops.push({ id, nodes: [`${id}.stop`] });
    // Beside the round way, before the beds, looking at it.
    const inSquare = frame(district.position, ahead);
    parking.push({ id, at: inSquare(13.4, -4.5), toward: [-ahead[1], ahead[0]] });
  }

  // Between two streets the round way of the plaza goes on. In one of these gaps stands the pavilion.
  const front = buildings.find(({ id }) => id.startsWith("p"));
  const home = districts.find(({ id }) => id === "p");
  const door = front && home ? buildingBox(front, home).centre : ([0, -1] as Point);
  const doorAngle = (Math.atan2(door[1], door[0]) + TURN) % TURN;
  for (const [i, { id, angle }] of streets.entries()) {
    const next = streets[(i + 1) % streets.length]!;
    const nextAngle = next.angle > angle ? next.angle : next.angle + TURN;
    const [from, to] = [angle + 22 * DEGREE, nextAngle - 22 * DEGREE];
    const stop = [doorAngle, doorAngle + TURN].find((turn) => turn > from && turn < to);
    if (stop === undefined) {
      lane(`plaza.${id}.entry`, `plaza.${next.id}.exit`, round(middle, ROUND.plaza, from, to));
      continue;
    }
    lane(`plaza.${id}.entry`, "p.stop", round(middle, ROUND.plaza, from, stop));
    lane("p.stop", `plaza.${next.id}.exit`, round(middle, ROUND.plaza, stop, to));
    // Beside the way to the pavilion, where every visitor begins. It looks at them.
    const beside = stop + 12 * DEGREE;
    parking.unshift({
      id: "p",
      at: [Math.cos(beside) * 41, Math.sin(beside) * 41],
      toward: [-Math.cos(beside + 0.5), -Math.sin(beside + 0.5)],
    });
  }
  stops.unshift({ id: "p", nodes: ["p.stop"] });
  stops.push({ id: "lake", nodes: ["lake.+", "lake.-"] }, { id: "sea", nodes: ["sea.stop"] });

  const boxes = districts.flatMap((district) =>
    [squareBox(district), avenueBox(district, city)].flatMap((box) => box ?? []),
  );
  return {
    lanes,
    stops,
    parking,
    isPaved: (at) => {
      const r = Math.hypot(...at);
      if (r < city.plaza.radius || Math.abs(r - radius) < city.ring.width / 2) return true;
      return isAtSeaRoad(at) || boxes.some((box) => distanceTo(box, at) === 0);
    },
  };
}
