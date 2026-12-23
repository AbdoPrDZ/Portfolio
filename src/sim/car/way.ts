import type { Lane, Roads, StopId } from "../../city/kit/roads.ts";
import { clamp, direction, mix, planHeading, turnBetween, vec, type Vec3 } from "../space.ts";
import type { Flat } from "./blocks.ts";
import { BASE, CAR, MOST, ROUND } from "./body.ts";

// How a car finds its way by itself. On the lanes it follows the lines of the road. From anywhere else it looks for a
// way to a lane that a real car can drive: forwards, backwards and in bends, like somebody who leaves a parking place.

/** Where a car is on its way: the place of its zero point. */
export type Pose = { at: Flat; heading: number };
type Step = Pose & { back: boolean; steer: number; cap: number };

/** A way that is ready to be driven. */
export type Track = {
  steps: Step[];
  /** Metres from the start to each step, and the speed that is right there. */
  along: number[];
  speeds: number[];
  length: number;
};

/** Whether a car can stand here, with this much room around it. */
export type Fits = (pose: Pose, room: number) => boolean;

/** Metres per second: on a lane, and forwards and backwards on the way to one. */
const CAP = { lane: 29, free: 7, back: 3 };
/** For each second: to the side in a bend, and forwards and backwards. */
const SOFT = { side: 6.2, gas: 6.5, brake: 5.5 };

/** One move of the search, in metres, and the angles of the wheels that it tries. */
const MOVE = 1.5;
const ANGLES = [-0.92, -0.45, 0, 0.45, 0.92].map((part) => part * MOST);
const ROOM = 0.14;
/** Out of a tight place it may go with less room, for so many metres. */
const SQUEEZES = { room: 0.03, metres: 5 };
/** A car needs so many metres of a lane to come onto it. */
const MERGES = 5;
/** And so many must be free after it. */
const AFTER = 22;
/** So near to its stop a car that comes across the grass has arrived. */
const BESIDE = 2.6;
/** A metre on the lanes counts less than one across the grass, so it rather drives to a lane that leads there. */
const ON_LANE = 0.4;
/** The more of it, the less it looks for something still shorter. */
const HURRY = 1.6;
/** It gives up after so many places: somewhere from where no way leads out. */
const PATIENCE = 24_000;

const rearOf = ({ at, heading }: Pose): Flat => {
  const { x, z } = direction(heading);
  return { x: at.x + x * CAR.axles.rear, z: at.z + z * CAR.axles.rear };
};
const fromRear = (rear: Flat, heading: number): Pose => {
  const { x, z } = direction(heading);
  return { at: { x: rear.x - x * CAR.axles.rear, z: rear.z - z * CAR.axles.rear }, heading };
};
const far = (a: Flat, b: Flat) => Math.hypot(a.x - b.x, a.z - b.z);

/** Drives a little, forwards or backwards, with the wheels at one angle. */
function moved(pose: Pose, by: number, steer: number): Pose {
  const rear = rearOf(pose);
  const turn = (by * Math.tan(steer)) / BASE;
  const middle = direction(pose.heading + turn / 2);
  return fromRear({ x: rear.x + middle.x * by, z: rear.z + middle.z * by }, pose.heading + turn);
}

/** The cheapest first. */
function createQueue<T>() {
  const items: { cost: number; item: T }[] = [];
  return {
    get size() {
      return items.length;
    },
    push(cost: number, item: T) {
      let i = items.push({ cost, item }) - 1;
      while (i > 0) {
        const up = (i - 1) >> 1;
        if (items[up]!.cost <= items[i]!.cost) break;
        [items[up], items[i]] = [items[i]!, items[up]!];
        i = up;
      }
    },
    pop(): T | undefined {
      const top = items[0];
      const last = items.pop();
      if (!top || !last) return undefined;
      if (items.length) {
        items[0] = last;
        for (let i = 0; ;) {
          const [l, r] = [i * 2 + 1, i * 2 + 2];
          let least = i;
          if (l < items.length && items[l]!.cost < items[least]!.cost) least = l;
          if (r < items.length && items[r]!.cost < items[least]!.cost) least = r;
          if (least === i) break;
          [items[least], items[i]] = [items[i]!, items[least]!];
          i = least;
        }
      }
      return top.item;
    },
  };
}

type Road = Lane & { places: Flat[]; headings: number[]; along: number[]; length: number };

export type Map3 = ReturnType<typeof createRoadMap>;

/** The side of a square of the map of distances, in metres, and how far it reaches from the middle of the city. */
const SQUARE = 3;
const REACH = 288;
/** To the south it goes on to the sea. */
const SOUTH = 540;
const WIDE = Math.ceil((REACH * 2) / SQUARE);
const LONG = Math.ceil((REACH + SOUTH) / SQUARE);

/** Between two benches a car may fit and still not get around the corner, so there each metre counts more. */
const TIGHT = 7;
/** The free room around a place, in metres, that a car needs at least, and that is enough to turn in. */
export const NEEDS = { least: ROUND + 0.05, well: ROUND + 1.3 };

/** The lanes, ready for the search. `roomAt` says how much of `NEEDS` there is: 0 for less than the least. */
export function createRoadMap({ lanes, stops }: Roads, roomAt: (at: Flat) => 0 | 1 | 2) {
  const roads: Road[] = lanes.map((lane) => {
    const places = lane.points.map(([x, y]) => ({ x, z: -y }));
    const along = [0];
    for (let i = 1; i < places.length; i++)
      along.push(along[i - 1]! + far(places[i - 1]!, places[i]!));
    const headings = lane.points.map((_, i) => {
      const [a, b] = [
        lane.points[Math.max(0, i - 1)]!,
        lane.points[Math.min(i + 1, places.length - 1)]!,
      ];
      return planHeading([b[0] - a[0], b[1] - a[1]]);
    });
    return { ...lane, places, headings, along, length: along.at(-1)! };
  });
  const into = new Map<string, Road[]>();
  const outOf = new Map<string, Road[]>();
  for (const road of roads) {
    into.set(road.to, [...(into.get(road.to) ?? []), road]);
    outOf.set(road.from, [...(outOf.get(road.from) ?? []), road]);
  }

  /** Metres on the lanes from every node to a stop. Asked for once, and then known. */
  const known = new Map<StopId, Map<string, number>>();
  function restTo(stop: StopId) {
    const found = known.get(stop);
    if (found) return found;
    const rest = new Map<string, number>();
    const queue = createQueue<[string, number]>();
    for (const node of stops.find(({ id }) => id === stop)!.nodes) queue.push(0, [node, 0]);
    while (queue.size) {
      const [node, cost] = queue.pop()!;
      if (rest.has(node)) continue;
      rest.set(node, cost);
      for (const road of into.get(node) ?? [])
        queue.push(cost + road.length, [road.from, cost + road.length]);
    }
    known.set(stop, rest);
    return rest;
  }

  /** All places on the lanes at which a car can begin to follow them. */
  const spots = roads.flatMap((road) =>
    road.places.flatMap((at, i) =>
      // Where the lane is too short for a soft line, another one is better.
      i % 2 || road.length - road.along[i]! < MERGES
        ? []
        : [{ road, i, at, heading: road.headings[i]! }],
    ),
  );
  /** Where a car stands at each stop. */
  const endsOf = (stop: StopId): Flat[] =>
    stops.find(({ id }) => id === stop)!.nodes.map((node) => into.get(node)![0]!.places.at(-1)!);
  const CELL = 6;
  const cells = new Map<string, typeof spots>();
  for (const spot of spots) {
    const key = `${Math.floor(spot.at.x / CELL)} ${Math.floor(spot.at.z / CELL)}`;
    cells.set(key, [...(cells.get(key) ?? []), spot]);
  }
  const near = ({ x, z }: Flat) => {
    const [cx, cz] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    return [-1, 0, 1].flatMap((dx) =>
      [-1, 0, 1].flatMap((dz) => cells.get(`${cx + dx} ${cz + dz}`) ?? []),
    );
  };

  /** Asked for once for the whole city, before the first drive. */
  let open: Uint8Array | null = null;
  const openSquares = () =>
    (open ??= Uint8Array.from({ length: WIDE * LONG }, (_, i) =>
      roomAt(middleOf(i % WIDE, Math.floor(i / WIDE))),
    ));
  const middleOf = (i: number, k: number): Flat => ({
    x: (i + 0.5) * SQUARE - REACH,
    z: (k + 0.5) * SQUARE - REACH,
  });
  const squareOf = ({ x, z }: Flat) =>
    [
      clamp(Math.floor((x + REACH) / SQUARE), 0, WIDE - 1),
      clamp(Math.floor((z + REACH) / SQUARE), 0, LONG - 1),
    ] as const;

  /** From everywhere in the city around all obstacles to a lane, and on it to a stop. */
  const fields = new Map<StopId, Float32Array>();
  function distancesTo(stop: StopId) {
    let field = fields.get(stop);
    if (!field) {
      const free = openSquares();
      const rest = restTo(stop);
      const least = new Float32Array(WIDE * LONG).fill(Infinity);
      const queue = createQueue<number>();
      const begin = (at: Flat, cost: number) => {
        const [i, k] = squareOf(at);
        const index = k * WIDE + i;
        if (cost >= least[index]!) return;
        least[index] = cost;
        queue.push(cost, index);
      };
      for (const { road, i, at } of spots)
        begin(at, (road.length - road.along[i]! + rest.get(road.to)!) * ON_LANE);
      for (const end of endsOf(stop)) begin(end, 0);
      const ready = new Uint8Array(WIDE * LONG);
      while (queue.size) {
        const index = queue.pop()!;
        if (ready[index]) continue;
        ready[index] = 1;
        const [i, k] = [index % WIDE, Math.floor(index / WIDE)];
        for (let di = -1; di <= 1; di++) {
          for (let dk = -1; dk <= 1; dk++) {
            const [ni, nk] = [i + di, k + dk];
            if (ni < 0 || nk < 0 || ni >= WIDE || nk >= LONG) continue;
            const next = nk * WIDE + ni;
            if (!free[next]) continue;
            const cost =
              least[index]! + Math.hypot(di, dk) * SQUARE * (free[next] === 1 ? TIGHT : 1);
            if (cost >= least[next]!) continue;
            least[next] = cost;
            queue.push(cost, next);
          }
        }
      }
      fields.set(stop, (field = least));
    }
    const known = field;
    // The best of the squares around, because the middle of its own one may be taken by a tree.
    return ({ x, z }: Flat) => {
      const [i, k] = squareOf({ x, z });
      let best = Infinity;
      for (let di = -1; di <= 1; di++) {
        for (let dk = -1; dk <= 1; dk++) {
          const [ni, nk] = [i + di, k + dk];
          if (ni < 0 || nk < 0 || ni >= WIDE || nk >= LONG) continue;
          const there = middleOf(ni, nk);
          best = Math.min(best, known[nk * WIDE + ni]! + Math.hypot(there.x - x, there.z - z));
        }
      }
      return best;
    };
  }

  /** The lane to take at a node, or nothing at the stop itself. */
  function nextOf(node: string, stop: StopId): Road | null {
    const rest = restTo(stop);
    if (rest.get(node) === 0) return null;
    return outOf
      .get(node)!
      .reduce((best, one) =>
        one.length + rest.get(one.to)! < best.length + rest.get(best.to)! ? one : best,
      );
  }

  /** From a place on a lane to a stop: the lanes one after another. */
  function follow(road: Road, i: number, stop: StopId) {
    const steps: { rear: Flat; heading: number }[] = [];
    const add = (one: Road, from: number) => {
      for (let k = from; k < one.places.length; k++)
        steps.push({ rear: one.places[k]!, heading: one.headings[k]! });
    };
    add(road, i);
    for (let next = nextOf(road.to, stop); next; next = nextOf(next.to, stop)) add(next, 1);
    return steps;
  }
  /** The next places on the way from a spot to a stop. */
  function ahead(road: Road, i: number, stop: StopId, metres: number): Pose[] {
    const poses: Pose[] = [];
    let [one, from, far] = [road, i, 0];
    for (;;) {
      for (let k = from; k < one.places.length; k++) {
        if (k > from) far += one.along[k]! - one.along[k - 1]!;
        if (far > metres) return poses;
        poses.push(fromRear(one.places[k]!, one.headings[k]!));
      }
      const next = nextOf(one.to, stop);
      if (!next) return poses;
      [one, from] = [next, 0];
    }
  }
  return { roads, spots, near, restTo, distancesTo, endsOf, follow, ahead };
}

type Node = {
  pose: Pose;
  cost: number;
  back: boolean;
  steer: number;
  from: Node | null;
  /** The end of the search: from here on it follows a lane, or it has arrived. */
  spot: Map3["spots"][number] | null;
  isThere: boolean;
};

/** From somewhere beside a lane onto it, in a soft line. */
function merge(
  pose: Pose,
  { road, i }: Map3["spots"][number],
): { steps: Step[]; next: number } | null {
  let next = i;
  while (next < road.places.length - 1 && road.along[next]! - road.along[i]! < MERGES + 1) next++;
  const rear = rearOf(pose);
  const [to, heading] = [road.places[next]!, road.headings[next]!];
  const long = far(rear, to);
  const [a, b] = [direction(pose.heading), direction(heading)];
  const by = long * 0.38;
  const at = (t: number): Flat => {
    const s = 1 - t;
    const [k0, k1, k2, k3] = [s ** 3, 3 * s * s * t, 3 * s * t * t, t ** 3];
    return {
      x: k0 * rear.x + k1 * (rear.x + a.x * by) + k2 * (to.x - b.x * by) + k3 * to.x,
      z: k0 * rear.z + k1 * (rear.z + a.z * by) + k2 * (to.z - b.z * by) + k3 * to.z,
    };
  };
  const count = Math.max(2, Math.ceil(long / 0.6));
  const steps: Step[] = [];
  let last = pose.heading;
  for (let k = 1; k <= count; k++) {
    const here = at(k / count);
    const [p, q] = [at(Math.max(0, k / count - 0.02)), at(Math.min(1, k / count + 0.02))];
    const turned = k === count ? heading : Math.atan2(q.x - p.x, q.z - p.z);
    // Tighter than its wheels can turn: another place on the lane is better.
    if (Math.abs(turnBetween(last, turned)) > ((long / count) * Math.tan(MOST)) / BASE + 0.03)
      return null;
    last = turned;
    steps.push({ ...fromRear(here, turned), back: false, steer: 0, cap: CAP.free });
  }
  return { steps, next };
}

/** Looks for a way from any place onto the lanes, and along them to a stop. */
function search(map: Map3, start: Pose, stop: StopId, fits: Fits, isStill: Fits): Step[] | null {
  const rest = map.restTo(stop);
  const restAt = ({ road, i }: Map3["spots"][number]) =>
    road.length - road.along[i]! + rest.get(road.to)!;
  const guess = map.distancesTo(stop);
  if (guess(rearOf(start)) === Infinity) return null;

  const queue = createQueue<Node>();
  const done = new Set<string>();
  const add = (node: Node) =>
    queue.push(
      node.cost +
        HURRY *
          (node.isThere ? 0 : node.spot ? restAt(node.spot) * ON_LANE : guess(rearOf(node.pose))),
      node,
    );
  const ends = map.endsOf(stop);
  /** Whether the lane is free after a spot. Otherwise a car would come back to it before what it drives around. */
  const known = new Map<Map3["spots"][number], boolean>();
  const isFreeAfter = (spot: Map3["spots"][number]) => {
    let free = known.get(spot);
    if (free === undefined) {
      free = map.ahead(spot.road, spot.i, stop, AFTER).every((pose) => isStill(pose, 0.1));
      known.set(spot, free);
    }
    return free;
  };
  add({ pose: start, cost: 0, back: false, steer: 0, from: null, spot: null, isThere: false });

  for (let tries = 0; queue.size && tries < PATIENCE; tries++) {
    const node = queue.pop()!;
    if (node.spot || node.isThere) return stepsOf(map, node, stop);
    const { pose, cost } = node;
    const rear = rearOf(pose);
    const turn = Math.round(pose.heading / (Math.PI / 10)) % 20;
    const key = `${Math.round(rear.x / 0.8)} ${Math.round(rear.z / 0.8)} ${(turn + 20) % 20} ${node.back}`;
    if (done.has(key)) continue;
    done.add(key);

    if (ends.some((end) => far(rear, end) < BESIDE)) {
      add({ pose, cost, back: false, steer: 0, from: node, spot: null, isThere: true });
      continue;
    }
    for (const spot of map.near(rear)) {
      const off = Math.abs(turnBetween(pose.heading, spot.heading));
      if (off > 0.4 || far(rear, spot.at) > 1.1 || !isFreeAfter(spot)) continue;
      const joins = merge(pose, spot);
      if (!joins?.steps.every((step) => fits(step, 0.02))) continue;
      add({ pose, cost: cost + off * 2, back: false, steer: 0, from: node, spot, isThere: false });
    }
    for (const back of [false, true]) {
      for (const steer of ANGLES) {
        const by = back ? -MOVE : MOVE;
        const to = moved(pose, by, steer);
        const room = cost < SQUEEZES.metres ? SQUEEZES.room : ROOM;
        if (!fits(to, room) || !fits(moved(pose, by / 2, steer), room)) continue;
        const changes = node.from !== null && node.back !== back;
        const price =
          MOVE * (back ? 2.2 : 1) * (1 + Math.abs(steer) * 0.25) +
          (changes ? 4 : 0) +
          Math.abs(steer - node.steer) * 0.5;
        add({ pose: to, cost: cost + price, back, steer, from: node, spot: null, isThere: false });
      }
    }
  }
  return null;
}

function stepsOf(map: Map3, end: Node, stop: StopId): Step[] {
  const chain: Node[] = [];
  for (let node: Node | null = end.from; node?.from; node = node.from) chain.unshift(node);
  const steps: Step[] = [];
  for (const { from, back, steer } of chain) {
    for (let k = 1; k <= 3; k++) {
      const by = ((back ? -MOVE : MOVE) * k) / 3;
      steps.push({ ...moved(from!.pose, by, steer), back, steer, cap: back ? CAP.back : CAP.free });
    }
  }
  if (!end.spot) return steps;
  const { steps: joins, next } = merge(end.pose, end.spot)!;
  steps.push(...joins);
  for (const { rear, heading } of map.follow(end.spot.road, next, stop).slice(1))
    steps.push({ ...fromRear(rear, heading), back: false, steer: 0, cap: CAP.lane });
  return steps;
}

/** Gives every step its speed: slow in bends, and soft before each stop. */
function timed(start: Pose, found: Step[]): Track {
  const steps: Step[] = [
    { ...start, back: found[0]?.back ?? false, steer: 0, cap: CAP.free },
    ...found,
  ];
  const along = [0];
  for (let i = 1; i < steps.length; i++)
    along.push(along[i - 1]! + far(rearOf(steps[i - 1]!), rearOf(steps[i]!)));
  const gap = (i: number) => along[i]! - along[i - 1]!;
  const bends = steps.map((step, i) => {
    if (!i) return 0;
    const turn = turnBetween(steps[i - 1]!.heading, step.heading);
    return gap(i) > 0.02 ? (turn / gap(i)) * (step.back ? -1 : 1) : 0;
  });
  // The wheels turn before the bend, not in jumps.
  const soft = bends.map((_, i) => {
    const near = bends.slice(Math.max(1, i - 2), i + 3);
    return near.reduce((sum, bend) => sum + bend, 0) / Math.max(1, near.length);
  });
  const speeds = steps.map(({ cap }, i) => {
    const most = Math.sqrt(SOFT.side / Math.max(1e-4, Math.abs(soft[i]!)));
    const changes = i > 0 && i < steps.length - 1 && steps[i]!.back !== steps[i + 1]!.back;
    return changes ? 0.3 : Math.min(cap, most);
  });
  speeds[speeds.length - 1] = 0;
  for (let i = speeds.length - 2; i >= 0; i--)
    speeds[i] = Math.min(speeds[i]!, Math.sqrt(speeds[i + 1]! ** 2 + 2 * SOFT.brake * gap(i + 1)));
  return {
    steps: steps.map((step, i) => ({
      ...step,
      steer: clamp(Math.atan(soft[i]! * BASE), -MOST, MOST),
    })),
    along,
    speeds,
    length: along.at(-1)!,
  };
}

/** Where a car is after some metres of its way. */
export function poseAt({ steps, along, speeds }: Track, distance: number, hint = 0) {
  let i = Math.max(1, Math.min(hint, steps.length - 1));
  while (i < steps.length - 1 && along[i]! < distance) i++;
  while (i > 1 && along[i - 1]! > distance) i--;
  const [a, b] = [steps[Math.max(0, i - 1)]!, steps[Math.min(i, steps.length - 1)]!];
  const long = steps.length > 1 ? along[i]! - along[i - 1]! : 0;
  const t = long > 0 ? clamp((distance - along[i - 1]!) / long, 0, 1) : 1;
  return {
    at: { x: mix(a.at.x, b.at.x, t), z: mix(a.at.z, b.at.z, t) },
    heading: a.heading + turnBetween(a.heading, b.heading) * t,
    back: b.back,
    steer: mix(a.steer, b.steer, t),
    speed: mix(speeds[Math.max(0, i - 1)]!, speeds[Math.min(i, steps.length - 1)]!, t),
    i,
  };
}

/** The cars and people on it: round things on the ground. */
export type Thing = Flat & { radius: number };

/**
 * The whole way to a stop, or null when there is none. `isStill` are cars that somebody left there: they are driven
 * around. Where one of them stands on the stop itself, the way ends before it.
 */
export function findWay(
  map: Map3,
  start: Pose,
  stop: StopId,
  fits: Fits,
  isStill: Fits,
): Track | null {
  const both: Fits = (pose, room) => fits(pose, room) && isStill(pose, room);
  let whole: Step[] = [];
  let from = start;
  for (let round = 0; round < 4; round++) {
    // When there is no way around it, for example because it stands on the stop, it drives up to it.
    const found =
      search(map, from, stop, both, isStill) ?? search(map, from, stop, fits, () => true);
    if (!found) return whole.length ? timed(start, whole) : null;
    const blocked = found.findIndex((step) => !isStill(step, 0.1));
    if (blocked < 0) return timed(start, [...whole, ...found]);
    let left = 0;
    for (let i = found.length - 1; i > blocked; i--) left += far(found[i]!.at, found[i - 1]!.at);
    // It stops some metres before what is in its way, and drives around it from there.
    let [cut, room] = [blocked, 0];
    while (cut > 0 && room < 5) {
      room += far(found[cut]!.at, found[cut - 1]!.at);
      cut--;
    }
    whole = [...whole, ...found.slice(0, cut + 1)];
    if (left < 9 || cut === 0) break;
    from = found[cut]!;
  }
  return timed(start, whole);
}

export const toVec = ({ x, z }: Flat): Vec3 => vec(x, 0, z);
