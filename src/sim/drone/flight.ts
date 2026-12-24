import { backInside } from "../../city/kit/coast.ts";
import { STEP } from "../loop.ts";
import type { Stage } from "../player/gear.ts";
import { clamp, direction, ease, mix, mixAngle, mixVec, turnBetween, type Vec3 } from "../space.ts";
import type { Air } from "./air.ts";
import type { AirPose } from "./way.ts";

/** The drone of the visitor, in metres: a little larger than a real one, so that they find it again in the sky. */
export const DRONE = {
  /** From the middle to the rim of a guard. This much stays free around it. */
  radius: 0.46,
  /** Its middle over its feet. */
  stands: 0.085,
};
/** Metres per second: usually, fast, and with the turbo. In the same order how much quicker it goes up and down. */
export const FLIES = { ahead: [9, 19, 34], up: 5.5, down: 4.5, quicker: [1, 1.6, 2.2] } as const;
/** In one go it moves by no more than this, in metres, so it never flies through something. */
const PIECE = 0.3;
/** The highest place, in metres over the plaza, and how near it comes to the border of the city. */
export const BOUNDS = { high: 62, edge: 12, low: 0.55 };
/** How quickly the speed follows the wish, per second. It glides on for a moment, as a drone does. */
const GRIP = { goes: 2.3, stops: 1.9, rises: 4 };
/** Radians for each metre per second of its speed, and for each one of what is still missing. */
const LEANS = { speed: 0.019, push: 0.028, most: 0.6 };
/** This much of its speed comes back from a wall. */
const BOUNCE = 0.28;

export type Wish = {
  /** From -1 to 1: x to the right, y ahead. */
  move: { x: number; y: number };
  /** From -1, down, to 1. */
  rise: number;
  gear: Stage;
  /** Where the camera looks. The nose follows it. */
  heading: number;
};
export const HOVERS = { move: { x: 0, y: 0 }, rise: 0, gear: 0 } as const;

export type Pose = AirPose & {
  /** How fast its propellers turn, from 0 to about 1.2. */
  power: number;
};
export type Flight = ReturnType<typeof createFlight>;

const copy = (pose: Pose): Pose => ({ ...pose, at: { ...pose.at } });

/** A drone that somebody flies, or that flies home by itself. */
export function createFlight(home: { at: Vec3; heading: number }, air: Air) {
  const rests = (): Pose => ({ ...home, at: { ...home.at }, pitch: 0, roll: 0, power: 0 });
  let now = rests();
  let before = copy(now);
  let velocity: Vec3 = { x: 0, y: 0, z: 0 };
  /** Metres per second at which it met something in this step. */
  let bump = 0;

  function lean(pitch: number, roll: number, seconds = STEP) {
    now.pitch = mix(now.pitch, clamp(pitch, -LEANS.most, LEANS.most), ease(6, seconds));
    now.roll = mix(now.roll, clamp(roll, -LEANS.most, LEANS.most), ease(6, seconds));
  }

  /** One piece of its way. What it meets there turns its speed away. */
  function goes(seconds: number) {
    const next = {
      x: now.at.x + velocity.x * seconds,
      y: now.at.y + velocity.y * seconds,
      z: now.at.z + velocity.z * seconds,
    };
    const free = air.free(next, DRONE.radius);
    if (free) {
      const long = Math.hypot(free.by.x, free.by.y, free.by.z);
      if (long > 1e-6) {
        const [nx, ny, nz] = [free.by.x / long, free.by.y / long, free.by.z / long];
        const into = -(velocity.x * nx + velocity.y * ny + velocity.z * nz);
        if (into > 0) {
          bump = Math.max(bump, into);
          const by = into * (1 + BOUNCE);
          velocity.x += nx * by;
          velocity.y += ny * by;
          velocity.z += nz * by;
        }
      }
      Object.assign(next, free.at);
    }
    const low = air.floor(next.x, next.z) + BOUNDS.low;
    if (next.y < low) {
      next.y = low;
      velocity.y = Math.max(0, velocity.y);
    }
    if (next.y > BOUNDS.high) {
      next.y = BOUNDS.high;
      velocity.y = Math.min(0, velocity.y);
    }
    // Along the edge of the city and of the sea, and never over it.
    const [x, y] = backInside([next.x, -next.z], BOUNDS.edge);
    const far = Math.hypot(next.x - x, next.z + y);
    if (far > 0) {
      const [ox, oz] = [(next.x - x) / far, (next.z + y) / far];
      const out = Math.max(0, velocity.x * ox + velocity.z * oz);
      velocity.x -= ox * out;
      velocity.z -= oz * out;
      next.x = x;
      next.z = -y;
    }
    now.at = next;
  }

  return {
    begin() {
      before = copy(now);
    },
    /** Its propellers start or stop. */
    power(goal: number, perSecond = 3) {
      now.power = mix(now.power, goal, ease(perSecond, STEP));
      if (goal === 0 && now.power < 0.02) now.power = 0;
    },
    fly({ move, rise, gear, heading }: Wish) {
      const size = Math.min(1, Math.hypot(move.x, move.y));
      const pace = size < 0.05 ? 0 : size * FLIES.ahead[gear];
      const goal = direction(heading + Math.atan2(-move.x, move.y));
      const [wx, wz] = [goal.x * pace, goal.z * pace];
      const wy = rise * (rise > 0 ? FLIES.up : FLIES.down) * FLIES.quicker[gear];
      const grip = ease(pace > 0 ? GRIP.goes : GRIP.stops, STEP);
      const push = { x: wx - velocity.x, z: wz - velocity.z };
      velocity.x += push.x * grip;
      velocity.z += push.z * grip;
      velocity.y += (wy - velocity.y) * ease(GRIP.rises, STEP);

      bump = 0;
      const long = Math.hypot(velocity.x, velocity.y, velocity.z) * STEP;
      const pieces = Math.max(1, Math.ceil(long / PIECE));
      for (let i = 0; i < pieces; i++) goes(STEP / pieces);

      const turn = turnBetween(now.heading, heading);
      now.heading += turn * ease(9, STEP);
      const [ahead, side] = [direction(now.heading), direction(now.heading - Math.PI / 2)];
      const along = (v: { x: number; z: number }, to: Vec3) => v.x * to.x + v.z * to.z;
      lean(
        -(along(velocity, ahead) * LEANS.speed + along(push, ahead) * LEANS.push),
        -(along(velocity, side) * LEANS.speed + along(push, side) * LEANS.push) +
          clamp(turn, -0.6, 0.6) * 0.35,
      );
    },
    /** Moved along a way that somebody else knows, with a speed that is only seen. */
    glide(to: Vec3, heading: number) {
      velocity = {
        x: (to.x - now.at.x) / STEP,
        y: (to.y - now.at.y) / STEP,
        z: (to.z - now.at.z) / STEP,
      };
      now.at = { ...to };
      now.heading = mixAngle(now.heading, heading, ease(4, STEP));
      const ahead = direction(now.heading);
      lean(-(velocity.x * ahead.x + velocity.z * ahead.z) * LEANS.speed * 1.5, 0);
    },
    /** Back on its pad at once. */
    rest() {
      now = rests();
      before = copy(now);
      velocity = { x: 0, y: 0, z: 0 };
      bump = 0;
    },
    /** It hangs in the air: whoever takes it over begins from there. */
    stop() {
      velocity = { x: 0, y: 0, z: 0 };
      bump = 0;
    },
    /** Places at once, without a smooth line in between. */
    put(at: Vec3, heading: number) {
      now = { at: { ...at }, heading, pitch: 0, roll: 0, power: 1 };
      before = copy(now);
      velocity = { x: 0, y: 0, z: 0 };
    },
    view: (at = 1): Pose => ({
      at: mixVec(before.at, now.at, at),
      heading: mixAngle(before.heading, now.heading, at),
      pitch: mix(before.pitch, now.pitch, at),
      roll: mix(before.roll, now.roll, at),
      power: mix(before.power, now.power, at),
    }),
    get at() {
      return now.at;
    },
    /** Metres per second on the ground, and up. */
    get speed() {
      return Math.hypot(velocity.x, velocity.z);
    },
    get climbs() {
      return velocity.y;
    },
    /** How much of the turbo it has, from 0 at its fast speed to 1. */
    get rush() {
      const [, fast, turbo] = FLIES.ahead;
      return clamp((Math.hypot(velocity.x, velocity.z) - fast) / (turbo - fast), 0, 1);
    },
    get bump() {
      return bump;
    },
  };
}
