import { STEP } from "../loop.ts";
import type { Held } from "../player/player.ts";
import { clamp, groundDistance, mix, mixVec, soft, vec, type Vec3 } from "../space.ts";
import { CAR } from "./body.ts";

// How somebody gets into a car and out of it: to the door, the door opens, they sit down with their back to the seat,
// swing their legs in, and the door closes. All places are in the space of the car: x to its left, z to its front.

export type Side = 1 | -1;
/** A door goes from closed, 0, to open, 1. */
export type Door = { before: number; now: number; goal: 0 | 1 };

/** Seconds that a door needs. */
const DOOR = 0.34;
export function moveDoor(door: Door) {
  door.now = clamp(door.now + (door.goal ? 1 : -1) * (STEP / DOOR), 0, 1);
}

/** The places beside the left door: out of its way, before the seat, and on the seat with the back or the side to it. */
const STANDS = vec(1.95, 0, -0.72);
export const BEFORE = vec(1.5, 0, -0.1);
const OUT = Math.PI / 2;
/** The hips stay here while somebody turns on the seat, and their feet are so far before them. */
const HIPS = { x: 0.44, z: -0.2, feet: 0.37 };
/** The height of the feet while they are out of the car, and on its floor. */
const FEET = { street: 0.05, floor: 0.215 };

/** Where the feet of somebody are who sits there and looks to the side by `turn`. */
export const onSeat = (side: Side, turn = 0) =>
  vec(
    HIPS.x * side + Math.sin(turn) * HIPS.feet,
    mix(FEET.street, FEET.floor, soft((1 - Math.abs(turn) / OUT) * 2.2)),
    HIPS.z + Math.cos(turn) * HIPS.feet,
  );

/** `turn` is the heading from the front of the car, and `inside` how much the car carries them, from 0 to 1. */
export type Pose = { at: Vec3; turn: number; inside: number; doing: Held | null };
type Leg = {
  seconds: number;
  doing: Held | null;
  /** Seconds after its start at which the door is told to move. */
  door?: { after: number; goal: 0 | 1 };
  pose: (part: number) => Omit<Pose, "doing">;
};

/** Metres per second on the way to the door. */
const COMES = 5.2;

const walk = (from: Vec3, to: Vec3, turns: [number, number], pace = COMES): Leg => {
  const far = groundDistance(from, to);
  return {
    seconds: Math.max(0.12, far / pace),
    doing: far > 0.15 ? "walk" : null,
    pose: (part) => ({
      at: mixVec(from, to, part),
      turn: mix(turns[0], turns[1], soft(part * 1.6)),
      inside: 0,
    }),
  };
};
/** From one angle to the nearest one that means the same as another. */
const near = (from: number, to: number) =>
  from + Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** From a place beside, before or behind the car. `room` says whether there is a place out of the way of the door. */
export function waysIn(start: { at: Vec3; turn: number }, side: Side, room: boolean): Leg[] {
  const mirror = (at: Vec3) => vec(at.x * side, 0, at.z);
  const door = mirror(room ? STANDS : BEFORE);
  const stops: Vec3[] = [];
  // Around the corner of the car, and not through it.
  if (start.at.z > CAR.front - 0.4) stops.push(vec(door.x, 0, CAR.front - 0.2));
  else if (start.at.z < CAR.rear + 0.4) stops.push(vec(door.x, 0, CAR.rear + 0.2));
  stops.push(door);
  const legs: Leg[] = [];
  let [at, turn] = [vec(start.at.x, 0, start.at.z), start.turn];
  for (const [i, stop] of stops.entries()) {
    const isLast = i === stops.length - 1;
    const goes = isLast ? -OUT * side : Math.atan2(stop.x - at.x, stop.z - at.z);
    const to = near(turn, goes);
    legs.push(walk(at, stop, [turn, to]));
    [at, turn] = [stop, to];
  }
  const before = mirror(BEFORE);
  const back = near(-OUT * side, turn) - turn;
  const seat = onSeat(side, OUT * side);
  return [
    ...legs,
    {
      seconds: 0.36,
      doing: "interact",
      door: { after: 0.1, goal: 1 },
      pose: () => ({ at, turn, inside: 0 }),
    },
    // They turn around over the front of the car, so their back is to the seat.
    walk(at, before, [-OUT * side + back, OUT * side], 3),
    {
      seconds: 0.66,
      doing: "getIn",
      pose: (part) => ({
        at: mixVec(before, seat, soft(part * 1.15)),
        turn: OUT * side,
        inside: soft(part * 1.15),
      }),
    },
    {
      seconds: 0.34,
      doing: "drive",
      door: { after: 0.12, goal: 0 },
      pose: (part) => {
        const turn = OUT * side * (1 - soft(part));
        return { at: onSeat(side, turn), turn, inside: 1 };
      },
    },
  ];
}

/** The way out ends beside the car. The last steps are only for somebody who does not walk away by themselves. */
export function waysOut(side: Side, room: boolean): Leg[] {
  const mirror = (at: Vec3) => vec(at.x * side, 0, at.z);
  const [before, stands] = [mirror(BEFORE), mirror(STANDS)];
  const seat = onSeat(side, OUT * side);
  return [
    {
      seconds: 0.5,
      doing: "drive",
      door: { after: 0, goal: 1 },
      pose: (part) => {
        const turn = OUT * side * soft((part - 0.35) / 0.65);
        // The view of a driver is in the middle of the car, and from there it follows them.
        return { at: mixVec(vec(), onSeat(side, turn), soft(part * 2)), turn, inside: 1 };
      },
    },
    {
      seconds: 0.62,
      doing: "getOut",
      pose: (part) => ({
        at: mixVec(seat, before, soft((part - 0.12) / 0.88)),
        turn: OUT * side,
        inside: 1 - soft((part - 0.12) / 0.88),
      }),
    },
    ...(room
      ? [
          {
            // They end beside the car and not with their back to it, so that they can get in again at once.
            ...walk(before, stands, [OUT * side, (OUT + 1.25) * side], 2.6),
            door: { after: 0.12, goal: 0 as const },
          },
        ]
      : []),
  ];
}

/** Goes along such a way, one step after another. */
export function createBoarding(legs: Leg[], door: Door) {
  let [i, since] = [0, 0];
  return {
    get isOver() {
      return i >= legs.length;
    },
    /** Out of the car and on their own feet: from here on they can walk away. */
    get isOut() {
      return i > 0 && legs[i - 1]!.doing === "getOut";
    },
    step(faster: number): Pose {
      const leg = legs[Math.min(i, legs.length - 1)]!;
      since += STEP * faster;
      if (leg.door && since >= leg.door.after) door.goal = leg.door.goal;
      const pose = { ...leg.pose(clamp(since / leg.seconds, 0, 1)), doing: leg.doing };
      if (since >= leg.seconds) [i, since] = [i + 1, 0];
      return pose;
    },
  };
}
export type Boarding = ReturnType<typeof createBoarding>;
