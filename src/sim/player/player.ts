import { PEOPLE } from "../people.ts";
import { STEP, type Moving } from "../loop.ts";
import {
  add,
  clamp,
  direction,
  ease,
  mix,
  mixAngle,
  mixVec,
  turnBetween,
  type Vec3,
} from "../space.ts";
import type { World } from "../world.ts";
import { createGear, type Gear } from "./gear.ts";
import { createWalker, FLOATS } from "./walker.ts";

export const VISITOR = { radius: 0.3, height: 1.75 * PEOPLE, eyes: 1.55 * PEOPLE };
/**
 * Metres per second, chosen with the owner, who found 3.2 and then 4.6 slow for normal walking. Real people
 * are slower, but in a large city that feels like wading. At a run, 190 m between districts take 22 seconds. The owner
 * asked for a second speed over it, and then for more of it: with that one it is 9 seconds, nearly as fast as a car.
 */
export const SPEED = { walk: 6.2, run: 8.6, rush: 21 };
const SPEEDS = [SPEED.walk, SPEED.run, SPEED.rush] as const;

const GRAVITY = 20;
/** Gives a jump of about 1.1 m. */
const JUMP = 6.7;
/**
 * A second press in the air makes a long jump of it, once until they land: up again, and ahead with `least` metres per
 * second, or with `more` than they had. They fall softer in it, so it goes far.
 */
export const LEAPS = { up: 6.6, least: 13, more: 4, most: 25, falls: 0.72 };
/** In water that carries the body, only this part of the speed is left. */
const IN_WATER = 0.42;
/** In deeper water than this nobody gets faster than a run. */
const KNEES = 0.35;
/** In deeper water nobody can jump. */
const JUMPS_IN = 0.95;
/** How quickly the speed follows the wish of the visitor, per second. */
const GRIP = { ground: 16, air: 2.5, rush: 7 };
/** Over a run they get faster by this, in metres per second for each second. */
const GAINS = 15;
/**
 * Nobody stops at once from the second speed: they slide, turned to the side. `from` is the speed at which that begins,
 * `to` the one at which they stand, and `slows` how much of it goes in each second.
 */
export const SLIDES = { from: 11.5, to: 1.4, slows: 24 };
/** Who asks for a way back slides too. -1 is straight back. */
const BACK = -0.35;
/** A jump still counts this long after the edge of a platform, and this long before landing. */
const FORGIVING = 0.12;
const LANDING = 0.25;

/** What the visitor wants to do, whatever device they use. */
export type Intent = {
  /** From -1 to 1, seen by the camera: x to the right, y forward. */
  move: { x: number; y: number };
  run: boolean;
  /** Shift was pressed just now. On foot the second press makes them faster still. */
  faster: boolean;
  jump: boolean;
  /** In a car: the brake, for as long as it is held. */
  brake: boolean;
  /** In a car: the horn, for as long as it is held. */
  horn: boolean;
  /** With a drone: down, for as long as it is held. `brake` is up. */
  sink: boolean;
};
export const NO_INTENT: Intent = {
  move: { x: 0, y: 0 },
  run: false,
  faster: false,
  jump: false,
  brake: false,
  horn: false,
  sink: false,
};

/** What they do while something else holds them: the seat of a car, a chair, or a drone that they fly. */
export type Held =
  "drive" | "walk" | "interact" | "sitDown" | "sit" | "getUp" | "getIn" | "getOut" | "fly";
export type Motion =
  "idle" | "run" | "slide" | "jump" | "leap" | "fall" | "land" | "swim" | "float" | Held;
type State = { at: Vec3; heading: number };

export type Player = ReturnType<typeof createPlayer>;

const rushOf = (speed: number) => (speed - SPEED.run) / (SPEED.rush - SPEED.run);

export function createPlayer(world: World, start: State) {
  const walker = createWalker(world, VISITOR);
  const state: Moving<State> = { before: { ...start }, now: { ...start } };
  let velocity: Vec3 = { x: 0, y: 0, z: 0 };
  let grounded = true;
  let sinceGround = 0;
  let sinceWish = Infinity;
  let sinceLanding = Infinity;
  let interacting = 0;
  /** How far others have carried the visitor up, in total: before the last step and now. */
  const lift = { before: 0, now: 0 };
  /** Places on firm ground, newest first: the way back for someone who falls out of the world. */
  let safe: State[] = [start];
  let sinceSafe = 0;
  /** How deep the water is where the visitor stands. */
  let deep = 0;
  let held: Held | null = null;
  const gear = createGear();
  let slides = false;
  /** The speed of a long jump, or 0. */
  let leaps = 0;

  const put = (at: Vec3) => {
    state.now.at = { ...at };
  };

  /** Moves the visitor somewhere else at once, without a smooth line in between. */
  function teleport(to: State) {
    put(to.at);
    state.now.heading = to.heading;
    state.before = { at: { ...to.at }, heading: to.heading };
    velocity = { x: 0, y: 0, z: 0 };
    safe = [to];
    held = null;
    slides = false;
    leaps = 0;
    gear.reset();
  }

  return {
    teleport,

    /** Moved by a car or by a chair: on its seat, or on the way to it. */
    sit(to: State, doing: Held | null) {
      put(to.at);
      state.now.heading = to.heading;
      velocity = { x: 0, y: 0, z: 0 };
      grounded = true;
      deep = 0;
      interacting = 0;
      held = doing;
      slides = false;
      leaps = 0;
      gear.reset();
    },
    /** On their own feet again, where they are. */
    stand() {
      held = null;
      safe = [{ at: { ...state.now.at }, heading: state.now.heading }];
      sinceSafe = 0;
    },

    /** Before the platforms move: remembers where the visitor was. */
    begin() {
      state.before = { at: { ...state.now.at }, heading: state.now.heading };
      lift.before = lift.now;
    },

    /** Moved by something else, such as the cabin of an elevator. */
    carry(by: Vec3) {
      put(add(state.now.at, by));
      lift.now += by.y;
    },

    /** `most` is the fastest that this place allows. */
    step(intent: Intent, viewHeading: number, most: Gear = 2) {
      // The wish, turned from the view of the camera into the world.
      const size = Math.min(1, Math.hypot(intent.move.x, intent.move.y));
      const wanted = viewHeading + Math.atan2(-intent.move.x, intent.move.y);
      const { x, z } = state.now.at;
      deep = grounded ? (world.land?.water(x, z) ?? 0) : 0;
      const free = mix(1, IN_WATER, clamp(deep / FLOATS, 0, 1));
      const asks = gear.step({ pressed: intent.faster, runs: intent.run, moves: size >= 0.05 });
      // Nobody rushes through water.
      const own = SPEEDS[Math.min(asks, most, deep > KNEES ? 1 : 2)]!;
      const wants = size < 0.05 ? 0 : size * free * own;
      // In a long jump they go on by themselves, and only choose the direction.
      const speed = leaps > 0 ? leaps : wants;
      const goal = direction(leaps > 0 && wants === 0 ? state.now.heading : wanted);
      // The faster they are, the wider are their bends, and the longer is their way to a stop.
      const fast = Math.hypot(velocity.x, velocity.z);
      const over = clamp(rushOf(Math.max(speed, fast)), 0, 1);
      const perSecond = grounded ? mix(GRIP.ground, GRIP.rush, over) : GRIP.air;
      const grip = ease(perSecond, STEP);
      const ahead = fast > 0.1 ? (goal.x * velocity.x + goal.z * velocity.z) / fast : 1;
      const stops = grounded && deep < KNEES && (speed === 0 || ahead < BACK);
      slides = stops && fast > (slides ? SLIDES.to : SLIDES.from);
      if (slides) {
        const left = Math.max(0, 1 - (SLIDES.slows * STEP) / fast);
        velocity.x *= left;
        velocity.z *= left;
      } else if (interacting <= 0 || speed > 0) {
        const pace =
          leaps > 0 ? speed : Math.min(speed, Math.max(fast, SPEED.run) + GAINS / perSecond);
        velocity.x += (goal.x * pace - velocity.x) * grip;
        velocity.z += (goal.z * pace - velocity.z) * grip;
      }
      if (speed === 0 && grounded && Math.hypot(velocity.x, velocity.z) < 0.05) {
        velocity.x = 0;
        velocity.z = 0;
      }
      if (wants > 0 && !slides) {
        interacting = 0;
        state.now.heading = mixAngle(state.now.heading, wanted, ease(14, STEP));
      }

      sinceWish = intent.jump ? 0 : sinceWish + STEP;
      sinceGround = grounded ? 0 : sinceGround + STEP;
      sinceLanding += STEP;
      interacting -= STEP;
      if (sinceWish < FORGIVING && sinceGround < FORGIVING && velocity.y <= 0 && deep < JUMPS_IN) {
        velocity.y = JUMP;
        grounded = false;
        sinceGround = Infinity;
        sinceWish = Infinity;
      } else if (intent.jump && !grounded && leaps === 0 && most === 2) {
        // Not in a room: there it would only end at a wall.
        leaps = clamp(Math.hypot(velocity.x, velocity.z) + LEAPS.more, LEAPS.least, LEAPS.most);
        const to = direction(wants > 0 ? wanted : state.now.heading);
        velocity = { x: to.x * leaps, y: LEAPS.up, z: to.z * leaps };
        sinceWish = Infinity;
      } else {
        const falls = GRAVITY * (leaps > 0 ? LEAPS.falls : 1);
        velocity.y = grounded ? 0 : Math.max(-30, velocity.y - falls * STEP);
      }

      const from = state.now.at;
      const falling = velocity.y;
      const wasGrounded = grounded;
      const wish = { x: velocity.x * STEP, y: velocity.y * STEP, z: velocity.z * STEP };
      const move = walker.move(from, wish, grounded);
      grounded = move.grounded;
      if (grounded && !wasGrounded && falling < -3) sinceLanding = 0;
      // Whoever meets a wall falls down at it.
      if (grounded || move.wall) leaps = 0;
      // A ceiling ends a jump, and a wall takes the speed that goes into it.
      if (grounded || move.ceiling) velocity.y = 0;
      if (move.wall) {
        velocity.x = (move.at.x - from.x) / STEP;
        velocity.z = (move.at.z - from.z) / STEP;
      }

      const next = move.at;
      if (next.y < -10) {
        teleport(safe.at(-1)!);
        return;
      }
      put(next);
      sinceSafe += STEP;
      if (grounded && sinceSafe > 0.5) {
        safe = [{ at: { ...next }, heading: state.now.heading }, ...safe].slice(0, 3);
        sinceSafe = 0;
      }
    },

    /** Turns to something and reaches out to it. Walking away ends it. */
    interact(heading: number, seconds = 0.9) {
      state.now.heading = heading;
      interacting = seconds;
    },

    /** Turns slowly to look at something, for example the person who talks. */
    turnTo(heading: number) {
      state.now.heading += clamp(turnBetween(state.now.heading, heading), -4 * STEP, 4 * STEP);
    },

    /** The place of the feet and the heading, at a moment between the last two steps. */
    view: (at = 1): State => ({
      at: mixVec(state.before.at, state.now.at, at),
      heading: mixAngle(state.before.heading, state.now.heading, at),
    }),
    /** The height that an elevator gave the visitor. The camera follows it without any delay. */
    lift: (at = 1) => mix(lift.before, lift.now, at),
    get speed() {
      return Math.hypot(velocity.x, velocity.z);
    },
    /** In metres per second. While something else moves them it is 0. */
    get velocity(): Readonly<Vec3> {
      return velocity;
    },
    /** How much of the second speed they have, from 0 at a run to 1. */
    get rush() {
      return held ? 0 : clamp(rushOf(Math.hypot(velocity.x, velocity.z)), 0, 1);
    },
    get grounded() {
      return grounded;
    },
    /** How deep they are in water, in metres. */
    get deep() {
      return Math.min(deep, FLOATS);
    },
    get motion(): Motion {
      if (held) return held;
      const speed = Math.hypot(velocity.x, velocity.z);
      if (leaps > 0) return "leap";
      if (!grounded)
        return velocity.y > 1
          ? "jump"
          : sinceGround > 0.15
            ? "fall"
            : speed > 0.3
              ? "walk"
              : "idle";
      if (deep > FLOATS - 0.12) return speed > 0.3 ? "swim" : "float";
      if (slides) return "slide";
      if (interacting > 0) return "interact";
      if (speed > (SPEED.walk + SPEED.run) / 2) return "run";
      if (speed > 0.3) return "walk";
      return sinceLanding < LANDING ? "land" : "idle";
    },
  };
}
