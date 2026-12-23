import { LANE } from "../../city/kit/core.ts";
import type { Paths } from "../../city/kit/paths.ts";
import { STEP, type Moving } from "../loop.ts";
import { pointOn, wayAlong, type Spot, type Way } from "../nav/way.ts";
import {
  add,
  clamp,
  direction,
  groundDistance,
  mixAngle,
  mixVec,
  turnBetween,
  vec,
  type Vec3,
} from "../space.ts";

/** Metres per second for each second. */
const PUSH = 9;
/** Corners are rounded by this much. */
const ROUND = 0.35;
/** Free space between the middle of the robot and the middle of somebody it walks around. */
const APART = 0.95;
const TURN = 7;

type State = { at: Vec3; heading: number };
export type Body = ReturnType<typeof createBody>;

/**
 * The robot as a moving body, in the space of its building. It is not solid: it follows the network of
 * ways, which keeps it out of walls, and the visitor can always walk through it.
 */
export function createBody(
  paths: Pick<Paths, "isFree" | "clear">,
  start: State & { level: number },
) {
  const state: Moving<State> = {
    before: { at: start.at, heading: start.heading },
    now: { at: start.at, heading: start.heading },
  };
  let level = start.level;
  let way: Way | null = null;
  let walked = 0;
  let speed = 0;
  /** How far it is from its way: beside it, or still coming from the last one. It never jumps. */
  let off = vec();
  /** Seconds without getting on, although there is a way. */
  let stuck = 0;

  const flightAt = (distance: number) =>
    way?.flights.find(({ from, to }) => distance >= from && distance < to) ?? null;

  /** A little to the side, when somebody stands or walks in the way and there is room for it. */
  function sideStep(ahead: Vec3, person: Vec3 | null, middle: Vec3) {
    if (!person || Math.abs(person.y - middle.y) > 1.5) return 0;
    const [dx, dz] = [person.x - middle.x, person.z - middle.z];
    const front = dx * ahead.x + dz * ahead.z;
    const beside = dx * ahead.z - dz * ahead.x;
    if (front < -0.6 || front > 2.2 || Math.abs(beside) > APART) return 0;
    const flight = flightAt(walked);
    const most = flight ? LANE / 2 - 0.4 : Infinity;
    const choices = [beside + APART, beside - APART].sort((a, b) => Math.abs(a) - Math.abs(b));
    for (const choice of choices) {
      if (flight) return clamp(choice, -most, most);
      const there = add(add(middle, vec(ahead.z, 0, -ahead.x), choice), ahead, 0.3);
      if (paths.isFree(level, there) && paths.clear(level, middle, there)) return choice;
    }
    // No room: the visitor is walked through rather than blocked.
    return 0;
  }

  return {
    get level() {
      return level;
    },
    get at() {
      return state.now.at;
    },
    get speed() {
      return speed;
    },
    /** It has a way and has not come to its end. */
    get walking() {
      return way !== null;
    },
    /** Metres to the end of its way. */
    get left() {
      return way ? way.length - walked : 0;
    },
    get flight() {
      return flightAt(walked);
    },
    get stuck() {
      return stuck;
    },

    /** Where a new way starts: on a floor, or in the middle of a flight, which is only left at its ends. */
    get spot(): Spot {
      const flight = flightAt(walked);
      if (!way || !flight) return { level, at: state.now.at };
      const [here, points] = [pointOn(way, walked), way.points];
      const before = points.filter(
        (_, i) => way!.along[i]! >= flight.from - 0.01 && way!.along[i]! < walked,
      );
      const after = points.filter(
        (_, i) => way!.along[i]! > walked && way!.along[i]! <= flight.to + 0.01,
      );
      const [back, on] = [
        [here, ...before.reverse()],
        [here, ...after],
      ];
      return {
        level: flight.level,
        at: here,
        flight: flight.up ? { down: back, up: on } : { down: on, up: back },
      };
    },

    go(next: Way) {
      off = add(state.now.at, next.points[0]!, -1);
      way = next;
      walked = 0;
      stuck = 0;
    },
    /** Inside a cabin there is no network: a straight line to somewhere near. */
    goStraight(points: Vec3[]) {
      this.go(wayAlong([state.now.at, ...points]));
    },
    stop() {
      way = null;
      stuck = 0;
    },
    /** Moved by a cabin, or pushed aside by a car. */
    carry(by: Vec3) {
      state.now.at = add(state.now.at, by);
      if (way) way = { ...way, points: way.points.map((point) => add(point, by)) };
    },
    put(to: State & { level: number }) {
      way = null;
      speed = 0;
      off = vec();
      stuck = 0;
      level = to.level;
      state.now = { at: to.at, heading: to.heading };
      state.before = state.now;
    },
    setLevel(next: number) {
      level = next;
    },

    begin() {
      state.before = { ...state.now };
    },
    /** One step along the way at most at this pace. Standing still, it turns to `face`. */
    step(pace: number, face: number | null, person: Vec3 | null) {
      const { now } = state;
      if (!way) {
        speed = Math.max(0, speed - PUSH * 2 * STEP);
        if (face !== null) {
          const turn = turnBetween(now.heading, face);
          const most = Math.min(TURN, Math.abs(turn) * 6 + 0.2) * STEP;
          now.heading += clamp(turn, -most, most);
        }
        return;
      }
      const left = way.length - walked;
      const wanted = Math.min(pace, Math.sqrt(2 * PUSH * left) + 0.05);
      speed =
        speed < wanted
          ? Math.min(wanted, speed + PUSH * STEP)
          : Math.max(wanted, speed - PUSH * 2.5 * STEP);
      const by = Math.min(left, speed * STEP);
      stuck = pace > 0 && by < 0.0005 && left > 0.05 ? stuck + STEP : 0;
      walked += by;

      const round = Math.min(ROUND, walked, way.length - walked);
      const [behind, front] = [pointOn(way, walked - round), pointOn(way, walked + round)];
      const middle = mixVec(behind, front, 0.5);
      const [back, on] = [pointOn(way, walked - 0.1), pointOn(way, walked + 0.1)];
      const length = groundDistance(back, on);
      const ahead =
        length > 0.01
          ? vec((on.x - back.x) / length, 0, (on.z - back.z) / length)
          : direction(now.heading);
      const beside = left > 0.5 ? sideStep(ahead, person, middle) : 0;
      const missing = add(vec(ahead.z * beside, 0, -ahead.x * beside), off, -1);
      const far = Math.hypot(missing.x, missing.y, missing.z);
      off = add(
        off,
        missing,
        far > 0 ? Math.min(1, (Math.min(2.6, far * 8 + 0.1) * STEP) / far) : 0,
      );

      const flight = flightAt(walked);
      if (!flight) {
        const passed = way.flights.filter(({ to }) => to <= walked).at(-1);
        if (passed) level = passed.up ? passed.level + 1 : passed.level;
      } else level = flight.level;

      const next = add(middle, off);
      if (length > 0.01 && speed > 0.2) {
        const turn = turnBetween(now.heading, Math.atan2(ahead.x, ahead.z));
        now.heading +=
          clamp(turn, -TURN * STEP, TURN * STEP) * Math.min(1, Math.abs(turn) * 3 + 0.1);
      }
      now.at = next;
      if (walked >= way.length - 1e-6 && Math.hypot(off.x, off.y, off.z) < 0.02) way = null;
    },

    view: (at = 1): State => ({
      at: mixVec(state.before.at, state.now.at, at),
      heading: mixAngle(state.before.heading, state.now.heading, at),
    }),
  };
}
