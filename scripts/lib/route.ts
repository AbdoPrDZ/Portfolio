import { buildings } from "../../src/city/data/buildings/index.ts";
import { city } from "../../src/city/data/city.ts";
import { districts } from "../../src/city/data/districts.ts";
import { land } from "../../src/city/data/land.ts";
import { pathsOf } from "../../src/city/kit/paths.ts";
import { onSeaRoad } from "../../src/city/kit/coast.ts";
import { heightAt } from "../../src/city/kit/terrain.ts";
import { onward } from "../../src/city/plan.ts";
import { cityLevel, entranceOf } from "../../src/sim/levels/city.ts";
import { partOf } from "../../src/sim/levels/level.ts";
import { pointOn, wayTo } from "../../src/sim/nav/way.ts";
import { headingTo, place, toWorld, vec, type Vec3 } from "../../src/sim/space.ts";

/** One part of a route: a walk along points, or a ride. The page plays them one after another. */
export type Leg =
  | { name: string; walk: Vec3[]; /** Looks at this at the end. */ look?: Vec3 }
  | { name: string; ride: string; to: number; inside: Vec3; out: Vec3 };
/** A place to stand and a direction to look in. */
export type View = { name: string; at: Vec3; heading: number };

const PLAZA = [vec(26, 0, 0), vec(130, 0, 0)];

function placedIn(id: string) {
  const level = cityLevel();
  const found = level.buildings!.find(({ layout }) => layout.building.id === id);
  if (!found) {
    const open = buildings.filter((one) => one.open).map((one) => one.id);
    throw new Error(`"${id}" is not open. Give one of these: city, ${open.join(", ")}`);
  }
  return { level, ...found };
}

/** Some of the numbers from 0 to `last`: the first two and the last one, or all of them. */
const some = (last: number, all: boolean) =>
  Array.from({ length: last + 1 }, (_, i) => i).filter((i) => all || i < 2 || i === last);

/**
 * A visit as a person makes it: along the street, into the building, by elevator to its floors, to an exhibit on
 * each of them, and out again. With `all` to every floor and every exhibit.
 */
export function visitTo(id: string, all: boolean): Leg[] {
  const { level, layout, ground } = placedIn(id);
  const paths = pathsOf(layout);
  const elevator = level.elevators!.filter(partOf(id))[0]!;
  const world = (at: Vec3) => place(at, ground.at, ground.heading);
  const depth = layout.building.size.depth / 2;

  const route: Leg[] = [];
  let here = { level: 0, at: vec(0, 0, depth - 3) };
  const go = (name: string, to: { level: number; at: Vec3 }, look?: Vec3) => {
    const way = wayTo(paths, here, to);
    if (!way) throw new Error(`${id}: no way to ${name}`);
    const walk = [];
    for (let s = 0.8; s < way.length; s += 0.8) walk.push(world(pointOn(way, s)));
    walk.push(world(to.at));
    route.push({ name, walk, ...(look && { look: world(look) }) });
    here = to;
  };
  const door = (floor: number) => ({
    level: floor,
    at: paths.nodes[paths.find(`${floor}.elevator-0`, floor)]!.at,
  });
  const ride = (to: number) => {
    go("the elevator", door(here.level));
    route.push({
      name: `ride to floor ${to}`,
      ride: elevator.id,
      to,
      inside: vec(elevator.at.x, 0, elevator.at.z),
      out: world(door(to).at),
    });
    here = door(to);
  };

  const outside = world(vec(0, 0, depth + 6));
  const start = world(vec(0, 0, depth + 40));
  route.push({ name: "the street", walk: [start, outside] });
  route.push({ name: "the door", walk: [world(here.at)] });
  for (const floor of some(layout.levels.length - 1, all)) {
    if (floor > 0) ride(floor);
    const mine = layout.bays.filter((bay) => bay.level === floor);
    for (const bay of all ? mine : mine.slice(0, 1)) {
      go(bay.id, { level: floor, at: bay.stand.at }, bay.at);
    }
  }
  ride(0);
  go("the hall", { level: 0, at: vec(0, 0, depth - 3) });
  route.push({ name: "the way out", walk: [outside, start] });
  return route;
}

/** Everything to look at in a building: from the street, in the hall, at each exhibit, and at each elevator. */
export function viewsIn(id: string): View[] {
  const { layout, ground } = placedIn(id);
  const depth = layout.building.size.depth / 2;
  const view = (name: string, from: Vec3, to: Vec3): View => {
    const [at, goal] = [from, to].map((spot) => place(spot, ground.at, ground.heading));
    return { name, at: at!, heading: headingTo(at!, goal!) };
  };
  return [
    view("from the street", vec(0, 0, depth + 40), vec()),
    view("before the door", vec(0, 0, depth + 7), vec()),
    view("the hall", vec(0, 0, depth - 2), vec()),
    ...layout.bays.map(({ id, stand, at }) => view(id, stand.at, at)),
    // From the elevator the whole depth of a floor is in the picture.
    ...layout.levels.map((y, level) => {
      const { at, heading } = layout.shafts[0]!;
      const from = place(vec(0, y, 2.6), at, heading);
      return view(`floor ${level}, from the elevator`, from, place(vec(0, y, 12), at, heading));
    }),
  ];
}

const withSquare = districts
  .filter(({ square }) => square)
  .sort((a, b) => Math.atan2(...onward(a)) - Math.atan2(...onward(b)));

/** On the paving, close to the fountain. */
const splashed = toWorld([9.5, -9.5]);

/** What can be seen in the streets: the plaza in all directions, every square, every crossing. */
export function viewsOfCity(): View[] {
  const level = cityLevel();
  return [
    { name: "the first picture", ...level.start },
    ...withSquare.flatMap((district): View[] => {
      const [x, y] = onward(district);
      const far = Math.hypot(...district.position);
      const on = (r: number) => toWorld([x * r, y * r]);
      const out = headingTo(on(0), on(1));
      return [
        { name: `plaza, to ${district.id}`, at: on(-24), heading: out },
        { name: `street to ${district.id}`, at: on(60), heading: out },
        { name: `square of ${district.id}`, at: on(far - 24), heading: out },
        { name: `square of ${district.id}, back`, at: on(far + 20), heading: out + Math.PI },
      ];
    }),
    // Water needs more than stone, for each point of the picture.
    { name: "the fountain", at: splashed, heading: headingTo(splashed, vec()) },
    { name: "the lake", at: toWorld(land.lookout.at), heading: Math.PI },
    { name: "in the lake", at: toWorld([0, land.lake.at[1] + 8]), heading: Math.PI },
    { name: "the road to the sea", at: toWorld(onSeaRoad(200).at), heading: 0 },
    { name: "the promenade", at: toWorld([-30, land.sea.promenade.to + 4]), heading: 0.9 },
    { name: "the sea, back to the city", at: toWorld([6, land.sea.shore + 6]), heading: Math.PI },
    // Along the ring road many trees are behind each other.
    ...[0.6, 2.7, 4.8].map((angle): View => ({
      name: `ring road at ${Math.round((angle * 180) / Math.PI)} degrees`,
      at: toWorld([Math.cos(angle) * city.ring.radius, Math.sin(angle) * city.ring.radius]),
      heading: -angle,
    })),
  ];
}

/** One lap: from the plaza into every square and back to the ring road, which leads to the next street. */
export function lapOfCity(): Vec3[] {
  const r = city.ring.radius;
  const lap = withSquare.flatMap((district, i) => {
    const [x, y] = onward(district);
    const far = Math.hypot(...district.position) + 18;
    const from = Math.atan2(y, x);
    const [nx, ny] = onward(withSquare[(i + 1) % withSquare.length]!);
    let turn = Math.atan2(ny, nx) - from;
    if (turn > Math.PI) turn -= Math.PI * 2;
    if (turn < -Math.PI) turn += Math.PI * 2;
    const steps = 12;
    return [
      toWorld([x * r, y * r]),
      toWorld([x * far, y * far]),
      ...Array.from({ length: steps }, (_, k) => {
        const angle = from + (turn * k) / steps;
        return toWorld([Math.cos(angle) * r, Math.sin(angle) * r]);
      }),
    ];
  });
  return [...PLAZA, ...lap, ...[...PLAZA].reverse()].map(({ x, z }) =>
    vec(x, heightAt([x, -z]), z),
  );
}

/** The doors of all open buildings, for laps that also go inside. */
export const doorsOfCity = (all: boolean) =>
  cityLevel(all ? () => true : undefined).buildings!.map((one) => entranceOf(one, 3));
