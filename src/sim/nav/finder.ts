import type { Mark } from "../../city/kit/ways.ts";
import { pathsOf } from "../../city/kit/paths.ts";
import { stopsOf } from "../../city/kit/stops.ts";
import type { Elevator } from "../elevator/elevator.ts";
import type { PlacedBuilding } from "../levels/level.ts";
import { STEP } from "../loop.ts";
import { groundDistance, headingTo, inside, place, vec, type Vec3 } from "../space.ts";
import type { Where } from "../where.ts";
import { pointOn, wayAlong, wayTo } from "./way.ts";

/** A room that the visitor wants to go to. */
export type Goal = { room: string; name: string; level: number };

/** From light to light, in metres. */
const EVERY = 1.5;
/** So near to the place of the robot in it, somebody is in the room. */
const THERE = 2.6;
/** From here an elevator is called, so that it is there when they are, and again when its doors closed before. */
const CALLS = { first: 14, again: 4 };
/** Seconds from one look at the way to the next. */
const LOOKS = 0.35;

export type Finder = ReturnType<typeof createFinder>;

/**
 * Shows somebody the way to a room of the building that they are in: lights on the floor to the elevator, which comes
 * and goes to the right floor by itself, and from there to the room. It never moves the visitor, who can also take
 * the stairs, or go somewhere else.
 */
export function createFinder(elevators: readonly Elevator[]) {
  let goal: Goal | null = null;
  let home: PlacedBuilding | null = null;
  let marks: Mark[] = [];
  let since = LOOKS;
  let called = false;

  function stop() {
    [goal, home, marks, called] = [null, null, [], false];
  }

  /** The lights lie still while somebody walks along them, so they are counted from the end of the way. */
  function show({ ground }: PlacedBuilding, points: Vec3[]) {
    const way = wayAlong(points);
    marks = [];
    for (let left = 0.5; left < way.length - 0.8; left += EVERY) {
      const [at, next] = [pointOn(way, way.length - left), pointOn(way, way.length - left + 0.3)];
      marks.push({
        at: place(at, ground.at, ground.heading),
        heading: headingTo(at, next) + ground.heading,
        lean: vec(0, 1, 0),
        far: way.length - left,
      });
    }
  }

  return {
    get goal() {
      return goal;
    },
    /** The lights on the floor. The list is new only when the way is. */
    get marks() {
      return marks;
    },
    stop,

    /** `room` is a room of the building that the visitor is in. */
    go(where: Where, room: string) {
      const plan = where?.building.layout.rooms.find(({ id }) => id === room);
      stop();
      if (!where || !plan) return false;
      home = where.building;
      goal = { room, name: plan.name, level: plan.level };
      since = LOOKS;
      return true;
    },

    step(visitor: { at: Vec3; where: Where; cabin: Elevator | null }) {
      if (!goal || !home) return;
      const { where, cabin } = visitor;
      if (cabin) {
        marks = [];
        const isThere = cabin.level === goal.level && cabin.state !== "moving";
        if (!isThere && !cabin.going.includes(goal.level)) cabin.call(goal.level);
        return;
      }
      if (where?.building !== home) return stop();
      since += STEP;
      if (since < LOOKS) return;
      since = 0;

      const { layout, ground } = home;
      const at = inside(visitor.at, ground.at, ground.heading);
      const { level } = where;
      // On the stairs, or in a jump: the way is found again on the next floor.
      if (Math.abs(at.y - layout.levels[level]!) > 0.4) {
        if (marks.length) marks = [];
        return;
      }
      const from = { level, at: { ...at, y: layout.levels[level]! } };
      const paths = pathsOf(layout);
      if (level === goal.level) {
        const { room } = goal;
        const to = stopsOf(layout).find(({ id }) => id === room)!.at;
        if (groundDistance(at, to) < THERE) return stop();
        const way = wayTo(paths, from, { level, at: to });
        if (way) show(home, way.points);
        return;
      }
      const ways = layout.shafts.flatMap(({ index }) => {
        const door = paths.nodes[paths.find(`${level}.elevator-${index}`)]!.at;
        const way = wayTo(paths, from, { level, at: door });
        return way ? [{ index, way }] : [];
      });
      const best = ways.sort((a, b) => a.way.length - b.way.length)[0];
      if (!best) return;
      show(home, best.way.points);
      const elevator = elevators.find(
        ({ spot }) => spot.id === `${layout.building.id}.elevator-${best.index}`,
      );
      const isNear = best.way.length < (called ? CALLS.again : CALLS.first);
      const isOpen = elevator?.goal === level && ["open", "opening"].includes(elevator.state);
      if (elevator && isNear && !isOpen && !elevator.going.includes(level)) {
        called = true;
        elevator.call(level);
      }
    },
  };
}
