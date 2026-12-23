import { findBuilding } from "@/city/places";
import type { BuildingId } from "@/city/schema";
import type { Lines } from "@/content/schema";
import type { Elevator } from "@/sim/elevator/elevator";
import type { Game } from "@/sim/game";
import { buildingLevel } from "@/sim/levels/buildings";
import { partOf, type Level } from "@/sim/levels/level";
import { STEP } from "@/sim/loop";
import { standingIn } from "@/sim/nav/standing";
import { pointOn, wayAlong, wayTo, type Way } from "@/sim/nav/way";
import { groundDistance, headingTo, inside, place, vec, type Vec3 } from "@/sim/space";
import { expect } from "vitest";
import { feet, hold, play } from "./play";

export type Visit = Awaited<ReturnType<typeof visit>>;

/**
 * Somebody who visits a building with its robot. In every step this checks what must always be true: the
 * robot never jumps, never stays in the way, never leaves the visitor behind, and says nothing twice.
 */
export async function visit(
  id: BuildingId,
  options: {
    ground?: { at: Vec3; heading: number };
    lines?: Lines;
    /** A place with the building in it, such as the city. Without it the building stands by itself. */
    level?: Level;
  } = {},
) {
  const building = findBuilding(id);
  const level = options.level ?? buildingLevel(building, options);
  const game = await play(level);
  const guide = game.guides.find((one) => one.id === id)!;
  const { layout, ground } = level.buildings!.find(({ layout }) => layout.building.id === id)!;
  const elevators = game.elevators.filter(({ spot }) => partOf(id)(spot));
  const { paths, mayStand } = standingIn(layout);
  const toWorld = (at: Vec3) => place(at, ground.at, ground.heading);
  const toLocal = (at: Vec3) => inside(at, ground.at, ground.heading);

  let time = 0;
  let last = { at: guide.body.at, level: guide.level, reachable: true };
  let inTheWay = 0;
  const asked = new Set<string>();
  const heard = new Map<string, number>();
  let version = guide.speech.version;

  const here = () => toLocal(feet(game));
  const floor = () =>
    Math.max(
      0,
      layout.levels.findLastIndex((y) => here().y > y - 0.3),
    );
  const cabin = () => game.cabin;
  const inCabin = (elevator: Elevator) => elevator.holds(guide.rider.at);

  function check() {
    time += STEP;
    const { at } = guide.body;
    const where = `${id} after ${time.toFixed(1)} s, ${guide.mode} ${guide.state}, floor ${guide.level}`;
    // It moves like somebody who walks, never faster, and never jumps.
    if (Math.hypot(at.x - last.at.x, at.z - last.at.z) > 0.3) expect.fail(`jumps: ${where}`);
    if (Math.abs(at.y - last.at.y) > 0.2) expect.fail(`jumps up or down: ${where}`);

    // It leaves the floor of the visitor only with them, or to reach them.
    const apart = guide.level !== last.level && last.level === floor();
    const up = here().y - layout.levels[floor()]! > 0.3;
    if (apart && guide.mode !== "none" && !cabin() && !up) expect.fail(`leaves alone: ${where}`);

    // Standing, it is in nobody's way.
    const stands = !guide.body.walking && !elevators.some(inCabin);
    inTheWay = stands && !mayStand(guide.level, at) ? inTheWay + STEP : 0;
    if (inTheWay > 1) {
      expect.fail(`in the way at ${at.x.toFixed(1)} ${at.z.toFixed(1)}: ${where}`);
    }

    const { current } = guide.speech;
    if (guide.speech.version !== version && current) {
      const times = (heard.get(current.id) ?? 0) + 1;
      heard.set(current.id, times);
      if (times > 1 && !asked.has(current.id)) expect.fail(`says ${current.id} twice: ${where}`);
    }
    version = guide.speech.version;
    if (guide.rescues) expect.fail(`the robot got lost: ${where}`);
    for (const elevator of elevators) if (elevator.rescues) expect.fail(`rescue: ${where}`);
    last = { ...last, at, level: guide.level };
  }

  let way: Way | null = null;
  let walked = 0;
  let planned = -1;
  /** One step of walking to a place, on foot and by the stairs. True once they are there. */
  function walk(to: { level: number; at: Vec3 }, { near = 0.35, run = false } = {}): boolean {
    const at = here();
    const isThere = floor() === to.level && Math.abs(at.y - layout.levels[to.level]!) < 0.4;
    if (isThere && groundDistance(at, to.at) < near) {
      rest();
      way = null;
      return true;
    }
    const onStairs = at.y - layout.levels[floor()]! > 0.35;
    if (!way || walked >= way.length || (time - planned > 1 && !onStairs)) {
      way = wayTo(paths, onStairs ? onFlight(at) : { level: floor(), at }, to);
      walked = 0;
      planned = time;
    }
    if (!way) throw new Error(`${id}: no way to ${JSON.stringify(to)}`);
    // The next point a little ahead of them.
    while (walked < way.length && groundDistance(pointOn(way, walked), at) < 0.55) walked += 0.05;
    face(toWorld(pointOn(way, walked)));
    hold(game, { y: 1, run }, STEP, check);
    return false;
  }
  /** Half-way up, people go on or back: nobody walks through the pane between the flights. */
  function onFlight(at: Vec3) {
    const { points } = layout.climbs[floor()]!;
    const flight = wayAlong(points);
    let here = 0;
    let best = Infinity;
    for (let s = 0; s <= flight.length; s += 0.1) {
      const point = pointOn(flight, s);
      const far = Math.hypot(point.x - at.x, (point.y - at.y) * 2, point.z - at.z);
      if (far < best) [here, best] = [s, far];
    }
    const down = points.filter((_, i) => flight.along[i]! < here).reverse();
    const up = points.filter((_, i) => flight.along[i]! > here);
    return { level: floor(), at, flight: { down: [at, ...down], up: [at, ...up] } };
  }
  const face = (at: Vec3) => game.camera.reset(headingTo(feet(game), at));
  const rest = () => hold(game, {}, STEP, check);

  /** Goes on until something is true. */
  function until(what: string, test: () => boolean, each: () => void = rest, seconds = 90) {
    const end = time + seconds;
    while (!test()) {
      if (time > end) {
        const { x, y, z } = here();
        const { at } = guide.body;
        throw new Error(
          `${id}: waited ${seconds} s until ${what}. ${guide.mode} ${guide.state}, robot on ${guide.level} at ${at.x.toFixed(1)} ${at.y.toFixed(1)} ${at.z.toFixed(1)}, visitor at ${x.toFixed(1)} ${y.toFixed(1)} ${z.toFixed(1)}, says ${guide.speech.current?.id}`,
        );
      }
      each();
    }
  }
  const goTo = (to: { level: number; at: Vec3 }, options?: { near?: number; run?: boolean }) => {
    way = null;
    let isThere = false;
    until(
      `the visitor is on ${to.level}`,
      () => isThere,
      () => {
        isThere = walk(to, options);
      },
    );
  };
  const node = (name: string, level?: number) => {
    const { at, level: floor } = paths.nodes[paths.find(name, level)]!;
    return { at, level: floor };
  };

  /** Into a cabin that is open on this floor, or out of it. */
  function step(to: Vec3) {
    until(
      "the visitor passes the door",
      () => groundDistance(here(), to) < 0.3,
      () => {
        face(toWorld(to));
        hold(game, { y: 1 }, STEP, check);
      },
      6,
    );
  }
  const middleOf = (index: number, level: number) => {
    const { at } = layout.shafts[index]!;
    return vec(at.x, layout.levels[level], at.z);
  };
  /** Rides alone or with the robot, by pressing the buttons. */
  function ride(index: number, to: number) {
    const elevator = elevators[index]!;
    goTo(node(`${floor()}.elevator-${index}`));
    until(
      "the elevator is here",
      () => elevator.state === "open" && elevator.level === floor(),
      () => {
        if (elevator.level !== floor() || elevator.state === "idle") elevator.call(floor());
        rest();
      },
    );
    step(middleOf(index, floor()));
    elevator.call(to);
    until("the elevator arrives", () => elevator.state === "open" && elevator.level === to);
    step(node(`${to}.elevator-${index}`).at);
  }

  return {
    game: game as Game,
    guide,
    layout,
    building,
    heard,
    asked,
    get time() {
      return time;
    },
    here,
    toWorld,
    floor,
    node,
    walk,
    rest,
    until,
    goTo,
    ride,
    step,
    middleOf,
    /** Every line that a whole tour has to say. */
    required: [
      ...layout.levels.map((_, level) => `${id}.${level}.floor`),
      ...guide.stops.map((stop) => `${stop.id}.room`),
    ],
    /** Comes in and hears the greeting begin. */
    enter() {
      goTo({ level: 0, at: vec(0, 0, building.size.depth / 2 - 3) });
      expect(guide.asks, "asks the visitor").toBe(true);
      expect(heard.has(`${id}.greeting`)).toBe(true);
    },
    leave() {
      goTo({ level: 0, at: vec(0, 0, building.size.depth / 2 - 1.6) });
      const out = vec(0, 0, building.size.depth / 2 + 6);
      until(
        "the visitor is outside",
        () => groundDistance(here(), out) < 0.5,
        () => {
          face(toWorld(out));
          hold(game, { y: 1 }, STEP, check);
        },
      );
    },
    isHome: () => guide.state === "idle" && groundDistance(guide.body.at, layout.desk.at) < 0.4,

    /** Does what the robot asks: walks after it, and into the cabin that it waits in. */
    followRobot({ stairs = false } = {}) {
      const mine = cabin();
      const its = elevators.find(inCabin);
      if (mine) {
        const index = elevators.indexOf(mine);
        const arrived = mine.state === "open" && mine.going.length === 0;
        // A robot that follows waits for the visitor to choose. This one has changed their mind.
        if (arrived && guide.mode !== "lead" && guide.mode !== "to") {
          step(node(`${mine.level}.elevator-${index}`).at);
          return;
        }
        const isIn = groundDistance(here(), middleOf(index, floor())) < 0.4;
        if (!its || (arrived && mine.level !== boarded))
          step(node(`${mine.level}.elevator-${index}`).at);
        else if (!isIn) step(middleOf(index, mine.level));
        else rest();
        return;
      }
      const waitsAtDoors = guide.state === "waiting" || guide.state === "riding";
      const next = guide.stops.find((stop) => !heard.has(`${stop.id}.room`));
      const goal = next?.level ?? 0;
      if (stairs && waitsAtDoors && goal !== floor() && guide.level === floor()) {
        goTo(node("lobby", goal));
        return;
      }
      if (its && its.state === "open" && its.level === floor()) {
        boarded = its.level;
        const index = elevators.indexOf(its);
        if (walk(node(`${floor()}.elevator-${index}`))) step(middleOf(index, floor()));
        return;
      }
      const isNear = guide.level === floor() && groundDistance(here(), guide.body.at) < 2.4;
      if (isNear || guide.level !== floor() || guide.body.flight) return rest();
      walk({ level: guide.level, at: guide.body.at }, { near: 2 });
    },
  };
}
/** The floor on which the visitor went into the cabin. */
let boarded = -1;
