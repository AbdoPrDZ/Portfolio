import { scatter } from "../../city/kit/flat.ts";
import type { Roads } from "../../city/kit/roads.ts";
import type { Blocks, Flat } from "../car/blocks.ts";
import { ROUND } from "../car/body.ts";
import { wayAlong } from "../nav/way.ts";
import { clamp, groundDistance, headingTo, vec, type Vec3 } from "../space.ts";
import type { Land } from "../world.ts";
import { seatsOf, type Area, type SeatedThing } from "./area.ts";

/** What the city knows about its streets for people on foot. */
export type Streets = {
  roads: Roads;
  /** Benches, and everything else that stands there. */
  things: SeatedThing[];
  /** Before a door nobody stands around. */
  doors: Vec3[];
};

/** Half the width of the way that belongs to a car, and where people walk beside it. */
const LANE = { half: 1.9, walk: 2.2 };
/** The radius of somebody on foot, with some air. */
const ROOM = 0.42;
/** Metres between places in the open, and between those beside a lane. */
const EVERY = { open: 3.4, lane: 3 };
/** So far two places can be from each other to be joined: on foot, and over a street. */
const JOINS = { walk: 5.6, cross: 9.6 };
/** Over a street people go only if the way around is much longer. */
const CROSSING = 2.6;
/** So far they go at once. */
const TRIP = { least: 9, most: 48 };
/** A way is short. After so many places there is none, and they go somewhere else. */
const PLACES = 320;
/** The size of the squares in which things are looked up. */
const CELL = 5;
const DOOR = 4.5;
/** From the middle of each round part of a car. */
const CAR = ROUND + 0.35;

type Node = { at: Vec3; links: { to: number; cost: number }[] | null };

/** Things that are looked up by their place. */
function createGrid<T>() {
  const cells = new Map<number, T[]>();
  const key = (x: number, z: number) => (x + 512) * 1024 + z + 512;
  return {
    add({ x, z }: Flat, thing: T) {
      const at = key(Math.floor(x / CELL), Math.floor(z / CELL));
      const list = cells.get(at);
      if (list) list.push(thing);
      else cells.set(at, [thing]);
    },
    *near({ x, z }: Flat, far: number) {
      for (let cx = Math.floor((x - far) / CELL); cx <= Math.floor((x + far) / CELL); cx++) {
        for (let cz = Math.floor((z - far) / CELL); cz <= Math.floor((z + far) / CELL); cz++) {
          yield* cells.get(key(cx, cz)) ?? [];
        }
      }
    },
  };
}

export type Walks = ReturnType<typeof createWalks>;

/** Where people walk in the city: beside the lanes, and over the plaza and the squares. */
export function createWalks(
  { roads, things, doors }: Streets,
  blocks: Blocks,
  land: Land | null,
  /** Cars that stand somewhere. */
  parked: () => readonly Flat[],
) {
  const high = (x: number, z: number) => land?.height(x, z) ?? 0;
  const lanes = createGrid<Flat>();
  const points = roads.lanes.flatMap(({ points }) => points.map(([x, y]) => ({ x, z: -y })));
  for (const point of points) lanes.add(point, point);
  const isLane = ({ x, z }: Flat, half = LANE.half) => {
    for (const one of lanes.near({ x, z }, half)) {
      if (Math.hypot(one.x - x, one.z - z) < half) return true;
    }
    return false;
  };
  const isFar = (from: readonly Flat[], { x, z }: Flat, far: number) =>
    from.every((one) => Math.hypot(one.x - x, one.z - z) > far);
  /** Something stands there for ever, or there is water. Cars come and go. */
  const isBuilt = ({ x, z }: Flat) => !blocks.isFree(x, z, ROOM) || (land?.water(x, z) ?? 0) > 0.02;
  const isOpen = (at: Flat) => !isBuilt(at) && isFar(parked(), at, CAR);
  /** No car stands on a straight line. */
  const isPassed = (from: Flat, to: Flat) => {
    const [dx, dz] = [to.x - from.x, to.z - from.z];
    const long = dx * dx + dz * dz || 1;
    return parked().every(({ x, z }) => {
      const t = clamp(((x - from.x) * dx + (z - from.z) * dz) / long, 0, 1);
      return Math.hypot(from.x + dx * t - x, from.z + dz * t - z) > CAR;
    });
  };
  const isWalled = (from: Flat, to: Flat) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.5));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (isBuilt({ x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t }))
        return true;
    }
    return false;
  };
  const isClear = (from: Flat, to: Flat) => isPassed(from, to) && !isWalled(from, to);
  const crosses = (from: Flat, to: Flat) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.8));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (isLane({ x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t })) return true;
    }
    return false;
  };

  const nodes: Node[] = [];
  const grid = createGrid<number>();
  function addNode({ x, z }: Flat, apart: number) {
    if (!roads.isPaved([x, -z]) || isBuilt({ x, z }) || isLane({ x, z })) return;
    for (const i of grid.near({ x, z }, apart)) {
      if (Math.hypot(nodes[i]!.at.x - x, nodes[i]!.at.z - z) < apart) return;
    }
    grid.add({ x, z }, nodes.length);
    nodes.push({ at: vec(x, high(x, z), z), links: null });
  }
  for (const { points } of roads.lanes) {
    // Their points are one metre from each other.
    for (let i = 1; i < points.length; i += EVERY.lane) {
      const [[ax, ay], [bx, by]] = [points[i - 1]!, points[i]!];
      const long = Math.hypot(bx - ax, by - ay) || 1;
      const [dx, dy] = [(bx - ax) / long, (by - ay) / long];
      addNode({ x: bx + dy * LANE.walk, z: -(by - dx * LANE.walk) }, EVERY.lane * 0.6);
    }
  }
  const random = scatter(7);
  for (const { x, z } of openPlaces(roads)) {
    const shake = () => (random() - 0.5) * EVERY.open * 0.5;
    addNode({ x: x + shake(), z: z + shake() }, EVERY.open * 0.55);
  }

  /** The neighbours of a place are looked for when somebody comes there first. */
  function linksOf(index: number) {
    const node = nodes[index]!;
    if (node.links) return node.links;
    const links: { to: number; cost: number }[] = [];
    for (const to of grid.near(node.at, JOINS.cross)) {
      if (to === index) continue;
      const other = nodes[to]!.at;
      const far = groundDistance(node.at, other);
      if (far > JOINS.cross) continue;
      const over = crosses(node.at, other);
      if ((!over && far > JOINS.walk) || isWalled(node.at, other)) continue;
      links.push({ to, cost: over ? far * CROSSING : far });
    }
    node.links = links;
    return links;
  }

  /** The nearest place of the network that somebody can walk to. */
  function nearest(at: Vec3) {
    const near = [...grid.near(at, 7)]
      .map((i) => ({ i, far: groundDistance(nodes[i]!.at, at) }))
      .sort((a, b) => a.far - b.far);
    return near.slice(0, 12).find(({ i }) => isClear(at, nodes[i]!.at))?.i ?? null;
  }

  function search(from: number, to: number): number[] | null {
    const end = nodes[to]!.at;
    const best = new Map([[from, 0]]);
    const came = new Map<number, number>();
    const open = new Map([[from, groundDistance(nodes[from]!.at, end)]]);
    for (let turns = 0; open.size && turns < PLACES; turns++) {
      let [here, least] = [-1, Infinity];
      for (const [i, guess] of open) if (guess < least) [here, least] = [i, guess];
      if (here === to) {
        const way = [to];
        for (let i = came.get(to); i !== undefined; i = came.get(i)) way.unshift(i);
        return way;
      }
      open.delete(here);
      for (const { to: next, cost } of linksOf(here)) {
        const whole = best.get(here)! + cost;
        if (whole >= (best.get(next) ?? Infinity)) continue;
        if (!isPassed(nodes[here]!.at, nodes[next]!.at)) continue;
        best.set(next, whole);
        came.set(next, here);
        open.set(next, whole + groundDistance(nodes[next]!.at, end));
      }
    }
    return null;
  }

  /** People do not walk from one place to the next like on a string: what they see they go to. */
  function straighten(points: Vec3[]) {
    const out = [points[0]!];
    for (let i = 0; i < points.length - 1;) {
      let next = i + 1;
      for (let j = Math.min(points.length - 1, i + 7); j > next; j--) {
        const [a, b] = [points[i]!, points[j]!];
        if (!crosses(a, b) && isClear(a, b)) next = j;
      }
      out.push(points[next]!);
      i = next;
    }
    return out;
  }

  const mayStand = (at: Vec3) => isOpen(at) && !isLane(at, 2.3) && isFar(doors, at, DOOR);

  let known = 0;
  const area: Area = {
    paths: {
      isFree: (_, at) => isOpen(at),
      clear: (_, from, to) => isClear(from, to),
    },
    mayStand: (_, at) => mayStand(at),
    way(from, to) {
      const isNear = groundDistance(from.at, to.at) < 9 && !crosses(from.at, to.at);
      if (isNear && isClear(from.at, to.at)) return wayAlong([from.at, to.at]);
      const [start, end] = [nearest(from.at), nearest(to.at)];
      if (start === null || end === null) return null;
      const way = search(start, end);
      return way && wayAlong(straighten([from.at, ...way.map((i) => nodes[i]!.at), to.at]));
    },
    somewhere(from, random) {
      for (let i = 0; i < 12; i++) {
        const angle = random() * Math.PI * 2;
        const far = TRIP.least + random() * (TRIP.most - TRIP.least);
        const spot = around(from.at, angle, far);
        if (spot) return { level: 0, at: spot, heading: outlook(spot, random) };
      }
      return null;
    },
    seats: seatsOf(things, (_, at) => !isBuilt(at)),
    height: ({ x, z }) => high(x, z),
    isLane: (at) => isLane(at),
  };

  /** A place where somebody can stand, about so far away in a direction. */
  function around({ x, z }: Vec3, angle: number, far: number): Vec3 | null {
    const aim = vec(x + Math.sin(angle) * far, 0, z + Math.cos(angle) * far);
    let [best, least] = [null as Vec3 | null, 4];
    for (const i of grid.near(aim, 4)) {
      const { at } = nodes[i]!;
      const away = groundDistance(at, aim);
      if (away < least && mayStand(at)) [best, least] = [at, away];
    }
    return best;
  }
  /** Who stands in a street looks at what is there: mostly at its middle. */
  const outlook = (at: Vec3, random: () => number) => headingTo(at, vec()) + (random() - 0.5) * 3;

  return {
    area,
    around,
    /** Finds a few more neighbours, so nobody has to look for many of them at once. */
    prepare() {
      if (known < nodes.length) linksOf(known++);
    },
    places: nodes.map(({ at }) => at),
  };
}

/** An even net over the places where people walk everywhere: the plaza and the squares. */
function openPlaces(roads: Roads): Flat[] {
  const middles = [
    { x: 0, z: 0, far: 46 },
    ...roads.parking
      .filter(({ id }) => id !== "p")
      .map(({ at: [x, y] }) => ({ x, z: -y, far: 26 })),
  ];
  return middles.flatMap(({ x, z, far }) => {
    const count = Math.ceil(far / EVERY.open);
    const out: Flat[] = [];
    for (let i = -count; i <= count; i++) {
      for (let j = -count; j <= count; j++) {
        const spot = { x: (i + (j % 2) / 2) * EVERY.open, z: j * EVERY.open * 0.87 };
        if (Math.hypot(spot.x, spot.z) < far) out.push({ x: x + spot.x, z: z + spot.z });
      }
    }
    return out;
  });
}
