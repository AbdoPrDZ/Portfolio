import { STEP, type Moving } from "../loop.ts";
import {
  clamp,
  direction,
  ease,
  mix,
  mixAngle,
  mixVec,
  place,
  turnBetween,
  vec,
  type Vec3,
} from "../space.ts";
import type { Stage } from "../player/gear.ts";
import type { Land } from "../world.ts";
import type { Blocks, Flat } from "./blocks.ts";

/** The model is this much larger than its file, so it looks right beside the people here. */
export const CAR_SCALE = 1.1;

/** The car, in metres from its zero point, which lies on the ground between its axles. */
export const CAR = {
  front: 2.68,
  rear: -2.82,
  /** Half its width, without the mirrors. */
  side: 1.11,
  height: 1.62,
  /** Where its axles are, and the wheels on them. */
  axles: { front: 1.6225, rear: -1.6225 },
  wheels: { side: 0.9185, radius: 0.397 },
  /** The middle of its headlights: to a side, up, and to the front. */
  lamps: { side: 0.7, up: 0.8, front: 2.47 },
  /** Where somebody sits. Its windows are dark, so nobody sees them. */
  seat: vec(0, 0, 0),
};
/** From one axle to the other. */
export const BASE = CAR.axles.front - CAR.axles.rear;
/** What touches others: four round things, one behind another. */
export const ROUND = 1.1;
export const ROUNDS = [0, 1, 2, 3].map((i) => mix(CAR.rear + ROUND, CAR.front - ROUND, i / 3)) as [
  number,
  number,
  number,
  number,
];
const [TAIL, , , NOSE] = ROUNDS;
/** The wheels turn so far to a side. */
export const MOST = (37 * Math.PI) / 180;

/**
 * Metres per second: 112 km/h, 187 with the turbo, and 230 with the extra turbo. In the same order they are on the road
 * and on grass. The owner chose three speeds, after 90 and 130, and then 122 and 187. With more than 66 the car would
 * go through thin things between two steps.
 */
export const PACE = { road: [31, 52, 64], grass: [22, 33, 41], back: 10 } as const;
/** For each second, the first three as above. A real car is slower, and feels heavy with a keyboard. */
const PUSH = { gas: [18, 30, 44], brake: 28, roll: 3.4, stop: 33, slows: 8 } as const;
/**
 * To the side, in a bend: at speed the wheels turn less, so nobody loses the road by pressing a key. From `from` to
 * `to` metres per second the air presses the car on the road, and it holds better.
 */
const GRIP = { least: 17, most: 46, from: 15, to: 64 };
/** How fast the wheels go to where the driver wants them, and back. */
const HANDS = { turns: 12, back: 15 };
/**
 * A drift: the handbrake in a bend sets the rear wheels free, and the car goes on in one direction while its nose
 * looks in another one. Speeds in metres per second, angles in radians, times in seconds.
 */
export const DRIFT = {
  /** It begins from this speed on, with this much of the steering wheel, and ends below the second speed. */
  from: 7.5,
  steers: 0.3,
  ends: 2.5,
  /** So fast the nose turns with the steering wheel, and so much of the drift it takes back each second. */
  spin: 3.3,
  straightens: 2.6,
  quick: 7.5,
  /** How the wheels pull it into the new direction: on the road, with the handbrake, and on grass. */
  side: { road: 26, hand: 14, grass: 12 },
  /** The nose never looks further away than this, so nobody spins around. */
  most: 0.95,
  /** Below this the wheels hold again. */
  caught: 0.06,
  /** What it costs: with the handbrake, and for sliding. */
  hand: 4.2,
  scrubs: 5.2,
  /** The car turns around this point then, in metres before its middle: the rear swings out. */
  pivot: 0.9,
};
/** No car goes into water that is deeper, or up a slope that is steeper. */
const WET = 0.3;
const STEEPEST = Math.cos((27 * Math.PI) / 180);
/** How easily a push turns the car instead of moving it. */
const INERTIA = 2.4;

export type Place = { at: Vec3; heading: number };
type State = Place & {
  /** How it lies on the ground: the front up, and the right side up. */
  pitch: number;
  roll: number;
  /** The angle of the front wheels, to the left, and how far the wheels have rolled. */
  steer: number;
  rolled: number;
  /** How far the nose looks to the left of the direction in which the car goes. 0 when its wheels hold. */
  slip: number;
};
/**
 * What the driver does: from -1 to 1, forwards and to the right. `brake` always stops the car on its line. `hand` is
 * the handbrake: it does the same on a straight, and in a bend the car begins to drift.
 */
export type Pedals = {
  gas: number;
  steer: number;
  brake: boolean;
  hand: boolean;
  /** 1 asks for the turbo, and 2 for the extra turbo. */
  fast: Stage;
};
export const NO_PEDALS: Pedals = { gas: 0, steer: 0, brake: false, hand: false, fast: 0 };

/** How strong the wheels mark the ground, from 0 to 1. */
export type Marks = { front: number; rear: number };
const NO_MARKS: Marks = { front: 0, rear: 0 };
/** Grass keeps the way of every wheel. */
const ON_GRASS = 0.4;

export type CarBody = ReturnType<typeof createCarBody>;

/** Whether the ground can carry a car. */
export const carries = (land: Land | null, { x, z }: Flat) =>
  !land || (land.water(x, z) <= WET && land.normal(x, z).y >= STEEPEST);

/** Whether a car can stand at a place: all of it is free, and its ends are on good ground. */
export function fits(
  blocks: Blocks,
  land: Land | null,
  { at, heading }: { at: Flat; heading: number },
  room = 0,
) {
  const { x, z } = direction(heading);
  return ROUNDS.every((by, i) => {
    const spot = { x: at.x + x * by, z: at.z + z * by };
    return (
      blocks.isFree(spot.x, spot.z, ROUND + room) && (i === 1 || i === 2 || carries(land, spot))
    );
  });
}

/** A car that moves like a real one: only along its wheels, and never through anything. */
export function createCarBody(
  start: Place,
  { blocks, land, isPaved }: { blocks: Blocks; land: Land | null; isPaved: (at: Flat) => boolean },
) {
  const high = (x: number, z: number) => land?.height(x, z) ?? 0;

  /** The car lies on its four wheels. */
  function lie(at: Flat, heading: number): Pick<State, "at" | "pitch" | "roll"> {
    const wheel = (side: number, along: number) => {
      const { x, z } = place(vec(side * CAR.wheels.side, 0, along), vec(at.x, 0, at.z), heading);
      return high(x, z);
    };
    const [fl, fr] = [wheel(1, CAR.axles.front), wheel(-1, CAR.axles.front)];
    const [rl, rr] = [wheel(1, CAR.axles.rear), wheel(-1, CAR.axles.rear)];
    const [front, rear] = [(fl + fr) / 2, (rl + rr) / 2];
    const part = -CAR.axles.rear / BASE;
    return {
      at: vec(at.x, mix(rear, front, part), at.z),
      pitch: Math.atan2(front - rear, BASE),
      roll: Math.atan2((fr + rr - fl - rl) / 2, CAR.wheels.side * 2),
    };
  }

  const first: State = {
    ...lie(start.at, start.heading),
    heading: start.heading,
    steer: 0,
    rolled: 0,
    slip: 0,
  };
  const state: Moving<State> = { before: first, now: first };
  /** In the direction in which it goes. Its nose can look somewhere else. */
  let speed = 0;
  let drifts = false;
  /** How fast its nose turns to the left, in radians per second. */
  let yaw = 0;
  let paved = true;
  let locked = false;
  let marks = NO_MARKS;
  /** 1 while the turbo pushes, and 2 with the extra turbo. It never runs out. */
  let boost: Stage = 0;
  /** How hard it hit something in the last step, in metres per second. */
  let bump = 0;
  let braking = false;

  function rest() {
    speed = yaw = 0;
    braking = drifts = locked = false;
    marks = NO_MARKS;
  }

  /** The angle of the front wheels goes to where the driver wants it, and the nose follows. */
  function steers(wanted: number, by: number) {
    const { now } = state;
    const part = clamp((speed - GRIP.from) / (GRIP.to - GRIP.from), 0, 1);
    const grip = mix(GRIP.least, GRIP.most, part);
    const limit = Math.min(MOST, Math.atan((BASE * grip) / Math.max(1, speed * speed)));
    const steer = mix(
      now.steer,
      -wanted * limit,
      ease(wanted === 0 ? HANDS.back : HANDS.turns, STEP),
    );
    const turned = (by * Math.tan(steer)) / BASE;
    yaw = turned / STEP;
    // What is left of a drift ends softly.
    const slip = Math.abs(now.slip) < 0.003 ? 0 : now.slip * (1 - ease(9, STEP));
    return { steer, slip, turn: now.heading + turned };
  }

  /** The rear wheels slide. The nose turns fast, and the car follows it as well as its wheels can pull it. */
  function slides(wanted: number, hand: boolean, push: number) {
    const { heading, slip, steer } = state.now;
    const spin = -wanted * DRIFT.spin * clamp(speed / 9, 0.35, 1);
    yaw = mix(yaw, spin - slip * DRIFT.straightens, ease(DRIFT.quick, STEP));
    const { road, hand: held, grass } = DRIFT.side;
    const pull = (paved ? (hand ? held : road) : grass) * clamp(slip / 0.25, -1, 1);
    const follows = (pull + push * Math.sin(slip)) / Math.max(speed, 4);
    const next = clamp(slip + (yaw - follows) * STEP, -DRIFT.most, DRIFT.most);
    return {
      // The front wheels look to where the car goes, as those of every good driver.
      steer: mix(steer, clamp(-next, -MOST, MOST), ease(9, STEP)),
      slip: next,
      turn: heading - slip + follows * STEP + next,
    };
  }

  const deepAt = ({ x, z }: Flat) => land?.water(x, z) ?? 0;

  /** Out of whatever it touches, moved and turned like something heavy. */
  function free(at: Flat, heading: number, others: Flat[]) {
    let [x, z, turn] = [at.x, at.z, heading];
    for (let round = 0; round < 4; round++) {
      let touched = false;
      for (const by of ROUNDS) {
        const ahead = direction(turn);
        const [rx, rz] = [ahead.x * by, ahead.z * by];
        const [cx, cz] = [x + rx, z + rz];
        let push = blocks.push(cx, cz, ROUND);
        for (const other of others) {
          const [dx, dz] = [cx - other.x, cz - other.z];
          const gap = Math.hypot(dx, dz) || 0.01;
          const deep = ROUND * 2 - gap;
          if (deep > (push ? Math.hypot(push.x, push.z) : 0))
            push = { x: (dx / gap) * deep, z: (dz / gap) * deep };
        }
        if (!push) continue;
        touched = true;
        const deep = Math.hypot(push.x, push.z);
        const [nx, nz] = [push.x / deep, push.z / deep];
        const lever = nx * rz - nz * rx;
        const part = deep / (1 + (lever * lever) / INERTIA);
        x += nx * part;
        z += nz * part;
        turn += (part * lever) / INERTIA;
      }
      if (!touched) break;
    }
    return { at: { x, z }, heading: turn };
  }

  return {
    get at() {
      return state.now.at;
    },
    get heading() {
      return state.now.heading;
    },
    get speed() {
      return speed;
    },
    get steer() {
      return state.now.steer;
    },
    get bump() {
      return bump;
    },
    /** The angle between where it goes and where its nose looks. */
    get slip() {
      return state.now.slip;
    },
    /** How fast its nose turns to the left, in radians per second. */
    get yaw() {
      return yaw;
    },
    /** Its wheels do not turn, although it moves. */
    get isLocked() {
      return locked;
    },
    get drifts() {
      return drifts;
    },
    /** Whether it is faster than usual: 1 is the turbo, and 2 the extra turbo. */
    get boost() {
      return boost;
    },
    get marks() {
      return marks;
    },
    /** It stands on a street, and not on grass. */
    get isPaved() {
      return paved;
    },
    /** Its lights at the back shine. */
    get braking() {
      return braking;
    },
    /** What others must not touch. */
    get rounds(): Flat[] {
      const { at, heading } = state.now;
      const { x, z } = direction(heading);
      return ROUNDS.map((by) => ({ x: at.x + x * by, z: at.z + z * by }));
    },

    begin() {
      state.before = state.now;
      bump = 0;
    },

    /** Puts it somewhere else at once. */
    put(to: Place) {
      const { rolled } = state.now;
      state.now = { ...lie(to.at, to.heading), heading: to.heading, steer: 0, rolled, slip: 0 };
      state.before = state.now;
      rest();
      boost = 0;
    },

    /** Moves it along a way that was found to be free. */
    glide(to: { at: Flat; heading: number; speed: number; steer: number; brakes: boolean }) {
      const { now } = state;
      state.now = {
        ...lie(to.at, to.heading),
        heading: to.heading,
        steer: mix(now.steer, to.steer, ease(12, STEP)),
        rolled: now.rolled + (to.speed * STEP) / CAR.wheels.radius,
        slip: 0,
      };
      rest();
      paved = isPaved(to.at);
      boost = 0;
      speed = to.speed;
      yaw = (speed * Math.tan(to.steer)) / BASE;
      braking = to.brakes;
    },

    /** One step with a driver. `others` are the round things of other cars. */
    drive({ gas, steer: wanted, brake, hand, fast }: Pedals, others: Flat[] = []) {
      const { now } = state;
      const { at, heading } = now;
      paved = isPaved(at);
      if (hand && Math.abs(wanted) > DRIFT.steers && speed > DRIFT.from) drifts = true;
      if (brake || speed < DRIFT.ends || (!hand && Math.abs(now.slip) < DRIFT.caught))
        drifts = false;

      const isFirm = brake || (hand && !drifts);
      boost = gas > 0 && !isFirm ? fast : 0;
      const most = (paved ? PACE.road : PACE.grass)[boost];
      locked = hand && !drifts && speed > 2;

      const against = gas !== 0 && Math.sign(gas) !== Math.sign(speed) && Math.abs(speed) > 0.4;
      braking = isFirm || hand || against;
      const slope = land ? -9.81 * Math.sin(now.pitch) * 0.35 : 0;
      // After a boost it rolls on for a while. Grass slows it down much more.
      const calms = Math.max(most, speed - (paved ? PUSH.slows : PUSH.brake * 0.6) * STEP);
      let next = speed;
      if (isFirm || against) {
        const by = (isFirm ? PUSH.stop : PUSH.brake) * STEP;
        next = Math.abs(speed) <= by ? 0 : speed - Math.sign(speed) * by;
      } else if (speed > most) {
        next = calms;
      } else if (gas !== 0) {
        const [goal, highest] = gas > 0 ? [most * gas, most] : [PACE.back * gas, PACE.back];
        // Less and less push toward the highest speed.
        const part = Math.min(1, 0.25 + (Math.abs(goal - speed) / highest) * 1.4);
        const engine = PUSH.gas[boost];
        const push = Math.max(1, engine * part + slope * Math.sign(gas)) * STEP;
        next = goal > speed ? Math.min(goal, speed + push) : Math.max(goal, speed - push);
      } else {
        // On a slope the brakes hold it, as in every modern car.
        const by = PUSH.roll * STEP;
        next = Math.abs(speed) <= by ? 0 : speed - Math.sign(speed) * by;
      }
      if (drifts) {
        const costs = DRIFT.scrubs * Math.abs(Math.sin(now.slip)) + (hand ? DRIFT.hand : 0);
        next = Math.max(0, next - costs * STEP);
      }
      speed = next;

      const by = speed * STEP;
      const { steer, slip, turn } = drifts
        ? slides(wanted, hand, gas > 0 ? PUSH.gas[0] : 0)
        : steers(wanted, by);

      // Its rear axle follows the wheels, and everything else follows the rear axle. In a drift the rear swings out.
      const [old, fresh] = [direction(heading), direction(turn)];
      const middle = direction((heading - now.slip + turn - slip) / 2);
      const swings = clamp(Math.abs(now.slip) / 0.25, 0, 1);
      const pivot = mix(CAR.axles.rear, DRIFT.pivot, swings);
      const wish = {
        x: at.x + old.x * pivot + middle.x * by - fresh.x * pivot,
        z: at.z + old.z * pivot + middle.z * by - fresh.z * pivot,
      };
      let to = free(wish, turn, others);

      // At water and at rocks it stops. The way back is always open.
      const ahead = by >= 0 ? NOSE : TAIL;
      const ends = now.slip === 0 && slip === 0 ? [ahead] : [TAIL, NOSE];
      const there = direction(to.heading);
      const isStopped = ends.some((end) => {
        const was = { x: at.x + old.x * end, z: at.z + old.z * end };
        const comes = { x: to.at.x + there.x * end, z: to.at.z + there.z * end };
        if (carries(land, comes)) return false;
        return deepAt(comes) > deepAt(was) || high(comes.x, comes.z) > high(was.x, was.z);
      });
      if (isStopped) {
        const hit = Math.abs(speed);
        rest();
        bump = hit;
        to = { at: { x: at.x, z: at.z }, heading };
      }

      // Only what something took away counts: a car that turns also moves its middle.
      const taken = (wish.x - to.at.x) * middle.x + (wish.z - to.at.z) * middle.z;
      const real = speed - taken / STEP;
      if (Math.abs(speed) - Math.abs(real) > 0.4 || real * speed < 0) {
        const kept = speed > 0 ? clamp(real, 0, speed) : clamp(real, speed, 0);
        bump = Math.max(bump, Math.abs(speed - kept));
        speed = kept;
        if (bump > 3) drifts = false;
      }
      state.now = {
        ...lie(to.at, to.heading),
        heading: to.heading,
        steer,
        rolled: now.rolled + (locked ? 0 : (speed * STEP) / CAR.wheels.radius),
        slip: isStopped ? 0 : clamp(slip + turnBetween(turn, to.heading), -DRIFT.most, DRIFT.most),
      };

      const least = !paved && Math.abs(speed) > 1 ? ON_GRASS : 0;
      const slid = clamp(Math.abs(slip) / 0.4, 0, 1) * clamp(speed / 5, 0, 1);
      const spins = boost && speed < 14 ? 0.75 : 0;
      marks = {
        front: Math.max(least, locked ? 0.8 : 0, slid * 0.35),
        rear: Math.max(least, locked ? 0.8 : 0, slid, spins),
      };
    },

    view(part = 1): State {
      const { before, now } = state;
      return {
        at: mixVec(before.at, now.at, part),
        heading: mixAngle(before.heading, now.heading, part),
        pitch: mix(before.pitch, now.pitch, part),
        roll: mix(before.roll, now.roll, part),
        steer: mix(before.steer, now.steer, part),
        rolled: mix(before.rolled, now.rolled, part),
        slip: mix(before.slip, now.slip, part),
      };
    },
  };
}
