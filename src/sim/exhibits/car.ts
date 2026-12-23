import { STEP } from "../loop.ts";
import { clamp, turnBetween } from "../space.ts";

// The car from 2019, with the logic of its guide: see `.agents/knowledge/projects/autonomous-car.md`. The track is
// a floor of its own: x to the right for somebody who stands before it, z towards them, and 0 in the middle.

/** The model is five times as large as the car: this many metres for each of its centimetres. */
export const CM = 0.05;
/** Walls stand on the lines of a grid. */
export const TRACK = { cell: 2.5, across: 8, along: 7 };
export const FIELD = { x: (TRACK.cell * TRACK.across) / 2, z: (TRACK.cell * TRACK.along) / 2 };
export const WALL = { thick: 0.22, high: 0.55 };
/**
 * A round body is enough for the walls. The sensor sits before it, on an arm that turns around a pin. All are the
 * sizes of the real car.
 */
export const CAR = { radius: 0.62, pin: 0.34, arm: 0.28 };

/** Metres and angles for each second, and the seconds that things take. */
const PACE = { drive: 1.7, turn: 1.7, servo: 3.4 };
const TIME = { stop: 0.35, listen: 0.45, back: 2, start: 0.4 };
/** The sensor hears nothing from further away. It hears all that is within a narrow cone. */
export const HEARS = { most: 400, cone: 0.24 };
const SIDE = Math.PI / 4;
/** So often, in seconds, somebody can read a new distance while it drives. */
const TELL = 0.3;

/** The knob is read as a number from 0 to 1023. The rest is one line of the guide, in centimetres. */
export const KNOB = 1023;
/** It turns in steps, from 0 to its end. A value between two steps would jump on the slider of the panel. */
export const KNOB_STEP = 11;
export const stopDistance = (knob: number) => ((knob + 115) * 50) / 1023;

type Spot = { x: number; z: number };
type Box = { x0: number; x1: number; z0: number; z1: number };
/** A wall between two places of the grid. `along` is the direction in which it runs. */
export type Wall = Spot & { along: "x" | "z" };

/** Every place where a wall can stand: first those that run from left to right. */
export const PLACES: readonly Wall[] = [
  ...rows(TRACK.along - 1).flatMap((row) =>
    rows(TRACK.across).map((column): Wall => ({
      along: "x",
      x: (column + 0.5) * TRACK.cell - FIELD.x,
      z: (row + 1) * TRACK.cell - FIELD.z,
    })),
  ),
  ...rows(TRACK.along).flatMap((row) =>
    rows(TRACK.across - 1).map((column): Wall => ({
      along: "z",
      x: (column + 1) * TRACK.cell - FIELD.x,
      z: (row + 0.5) * TRACK.cell - FIELD.z,
    })),
  ),
];
function rows(count: number) {
  return Array.from({ length: count }, (_, i) => i);
}

const boxOf = ({ x, z, along }: Wall): Box => {
  const [long, thin] = [(TRACK.cell + WALL.thick) / 2, WALL.thick / 2];
  const [w, d] = along === "x" ? [long, thin] : [thin, long];
  return { x0: x - w, x1: x + w, z0: z - d, z1: z + d };
};
const BOXES = PLACES.map(boxOf);

/** The number of the place with this column and row, counted from the left and from the far side. */
const across = (row: number, ...columns: number[]) =>
  columns.map((column) => (row - 1) * TRACK.across + column);
const upright = (column: number, ...from: number[]) =>
  from.map((row) => (TRACK.along - 1) * TRACK.across + row * (TRACK.across - 1) + column - 1);

/** The ways to set up the track. */
export const SITUATIONS = ["open", "wall", "corner", "dead-end", "maze"] as const;
export type Situation = (typeof SITUATIONS)[number];
/** Where the car starts, and the walls. It looks away from the visitor. */
const PLANS: Record<Situation, { at: Spot; walls: number[] }> = {
  open: { at: { x: -1.25, z: 5 }, walls: [] },
  wall: { at: { x: -1.25, z: 6.2 }, walls: across(3, 2, 3, 4) },
  // Ahead and to the right there is no way on.
  corner: { at: { x: -1.25, z: 6.2 }, walls: [...across(2, 2, 3), ...upright(4, 2, 3, 4)] },
  "dead-end": {
    at: { x: -1.25, z: 7.2 },
    walls: [...across(2, 3), ...upright(3, 2, 3, 4), ...upright(4, 2, 3, 4)],
  },
  // Found by trying: at every setting of the knob the car comes far, with turns to both sides.
  maze: {
    at: { x: -1.25, z: 5 },
    walls: [
      ...across(2, 2),
      ...across(3, 4, 7),
      ...across(4, 2, 4, 7),
      ...across(5, 4, 5),
      ...across(6, 1, 2),
      ...upright(4, 0, 1),
      ...upright(5, 0),
      ...upright(2, 3),
      ...upright(4, 3),
      ...upright(1, 5),
    ],
  },
};

/** What the car does now. Its program is a loop: look ahead, then drive, or stop and look to both sides. */
export type Doing =
  | "off"
  | "start"
  | "drive"
  | "stop"
  | "look-right"
  | "look-left"
  | "look-ahead"
  | "turn-right"
  | "turn-left"
  | "back";
/** The last answers of the sensor, in centimetres. The sides belong to the last time that it looked there. */
export type Heard = { ahead: number | null; right: number | null; left: number | null };

/** How far it is from a place to a box in a direction, or Infinity. */
function toBox(from: Spot, dx: number, dz: number, { x0, x1, z0, z1 }: Box) {
  const [ax, bx] = [(x0 - from.x) / dx, (x1 - from.x) / dx];
  const [az, bz] = [(z0 - from.z) / dz, (z1 - from.z) / dz];
  const near = Math.max(Math.min(ax, bx), Math.min(az, bz));
  const far = Math.min(Math.max(ax, bx), Math.max(az, bz));
  return near <= far && far > 0 ? Math.max(0, near) : Infinity;
}
function toCircle(from: Spot, dx: number, dz: number, at: Spot, radius: number) {
  const [x, z] = [at.x - from.x, at.z - from.z];
  const along = x * dx + z * dz;
  const aside = x * x + z * z - along * along;
  if (along < 0 || aside > radius * radius) return Infinity;
  return Math.max(0, along - Math.sqrt(radius * radius - aside));
}

export type AutonomousCar = ReturnType<typeof createAutonomousCar>;

export function createAutonomousCar(changed: () => void) {
  let situation: Situation | null = "maze";
  let walls = PLACES.map((_, i) => PLANS.maze.walls.includes(i));
  let knob = 64 * KNOB_STEP;
  let doing: Doing = "off";
  let time = 0;
  let heard: Heard = { ahead: null, right: null, left: null };
  /** Where it is going to look when it has turned. */
  let goal = 0;
  /** The servo: 0 is ahead, and growing numbers are to the left. */
  let servo = 0;
  let spin = { left: 0, right: 0 };
  /** The last sound that went out: in which direction, and when, in seconds since the start. */
  let sound = { heading: Math.PI, far: 0, at: -Infinity };
  let clock = 0;
  let told = 0;
  /** A visitor on the track. The car sees them, and they push it. */
  let person: (Spot & { radius: number }) | null = null;
  const home = PLANS.maze.at;
  let now = { ...home, heading: Math.PI, servo: 0 };
  let before = now;

  const isInField = ({ x, z }: Spot) =>
    Math.abs(x) <= FIELD.x + 0.001 && Math.abs(z) <= FIELD.z + 0.001;

  /** One sound and its echo: the answer is in centimetres, as in the guide. */
  function listen(aside: number) {
    const heading = now.heading + aside;
    const from = {
      x: now.x + Math.sin(now.heading) * CAR.pin + Math.sin(heading) * CAR.arm,
      z: now.z + Math.cos(now.heading) * CAR.pin + Math.cos(heading) * CAR.arm,
    };
    let near = Infinity;
    for (const part of [-1, -0.5, 0, 0.5, 1]) {
      const [dx, dz] = [
        Math.sin(heading + part * HEARS.cone) || 1e-9,
        Math.cos(heading + part * HEARS.cone) || 1e-9,
      ];
      const edge = Math.min(
        ((dx > 0 ? FIELD.x : -FIELD.x) - from.x) / dx,
        ((dz > 0 ? FIELD.z : -FIELD.z) - from.z) / dz,
      );
      near = Math.min(near, Math.max(0, edge));
      BOXES.forEach((box, i) => {
        if (walls[i]) near = Math.min(near, toBox(from, dx, dz, box));
      });
      if (person) near = Math.min(near, toCircle(from, dx, dz, person, person.radius));
    }
    // The time of a sound that goes there and back at 340 metres for each second, in millionths of a second.
    const duration = Math.round(((near / CM) * 2) / 0.034);
    const distance = Math.min(HEARS.most, (duration * 0.034) / 2);
    sound = { heading, far: distance * CM, at: clock };
    return distance;
  }

  function go(next: Doing) {
    if (next !== doing) changed();
    doing = next;
    time = 0;
  }
  function turn(side: -1 | 1) {
    goal = now.heading + side * SIDE;
    go(side < 0 ? "turn-right" : "turn-left");
  }

  /** What the program does. The names of its steps are those of the guide. */
  function think(seconds: number) {
    time += seconds;
    switch (doing) {
      case "off":
        return;
      case "start":
        if (time >= TIME.start) go("drive");
        return;
      case "drive": {
        const ahead = listen(0);
        heard = { ...heard, ahead };
        if (clock - told > TELL) {
          told = clock;
          changed();
        }
        if (ahead <= stopDistance(knob)) go("stop");
        return;
      }
      case "stop":
        if (time >= TIME.stop) go("look-right");
        return;
      case "look-right":
      case "look-left": {
        const isRight = doing === "look-right";
        const wanted = isRight ? -SIDE : SIDE;
        if (Math.abs(servo - wanted) > 0.001) time = 0;
        if (time < TIME.listen) return;
        const free = listen(wanted);
        heard = { ...heard, [isRight ? "right" : "left"]: free };
        changed();
        go(isRight ? "look-left" : "look-ahead");
        return;
      }
      case "look-ahead": {
        if (Math.abs(servo) > 0.001) return;
        const [right, left] = [heard.right!, heard.left!];
        // This is what the guide wants to say with "Right > Left > distancestop".
        if (Math.max(right, left) <= stopDistance(knob)) return go("back");
        return turn(right > left ? -1 : 1);
      }
      case "turn-right":
      case "turn-left":
        if (Math.abs(turnBetween(now.heading, goal)) < 0.001) go("drive");
        return;
      case "back":
        if (time >= TIME.back) go("drive");
    }
  }

  /** Nothing gets through a wall, and nobody who pushes the car pushes it out of the field. */
  function keepOut(at: Spot) {
    const { radius } = CAR;
    if (person) {
      const [x, z] = [at.x - person.x, at.z - person.z];
      const far = Math.hypot(x, z);
      const wanted = radius + person.radius;
      if (far < wanted) {
        const [dx, dz] = far > 0.01 ? [x / far, z / far] : [0, 1];
        at.x = person.x + dx * wanted;
        at.z = person.z + dz * wanted;
      }
    }
    for (let round = 0; round < 3; round++) {
      at.x = clamp(at.x, radius - FIELD.x, FIELD.x - radius);
      at.z = clamp(at.z, radius - FIELD.z, FIELD.z - radius);
      BOXES.forEach(({ x0, x1, z0, z1 }, i) => {
        if (!walls[i]) return;
        const [nx, nz] = [clamp(at.x, x0, x1), clamp(at.z, z0, z1)];
        const [x, z] = [at.x - nx, at.z - nz];
        const far = Math.hypot(x, z);
        if (far >= radius) return;
        if (far > 0.001) {
          at.x = nx + (x / far) * radius;
          at.z = nz + (z / far) * radius;
        } else if (x1 - x0 > z1 - z0) {
          at.z = at.z > (z0 + z1) / 2 ? z1 + radius : z0 - radius;
        } else at.x = at.x > (x0 + x1) / 2 ? x1 + radius : x0 - radius;
      });
    }
    return at;
  }

  function move(seconds: number) {
    const wanted = doing === "look-right" ? -SIDE : doing === "look-left" ? SIDE : 0;
    servo += clamp(wanted - servo, -PACE.servo * seconds, PACE.servo * seconds);
    const speed = doing === "drive" ? PACE.drive : doing === "back" ? -PACE.drive : 0;
    const turns = doing === "turn-left" || doing === "turn-right";
    const by = turns
      ? clamp(turnBetween(now.heading, goal), -PACE.turn * seconds, PACE.turn * seconds)
      : 0;
    const heading = now.heading + by;
    const at = keepOut({
      x: now.x + Math.sin(heading) * speed * seconds,
      z: now.z + Math.cos(heading) * speed * seconds,
    });
    now = { ...at, heading, servo };
    // The wheels turn in place in opposite directions: 40 cm from the middle, with a radius of 16 cm.
    const [roll, twist] = [(speed * seconds) / 0.165, (by * 0.4) / 0.165];
    spin = { left: spin.left + roll - twist, right: spin.right + roll + twist };
  }

  const holds = (i: number, { x, z }: Spot, room: number) => {
    const { x0, x1, z0, z1 } = BOXES[i]!;
    return x > x0 - room && x < x1 + room && z > z0 - room && z < z1 + room;
  };
  /** Whether somebody stands where this wall would be. */
  const isOn = (i: number) => person !== null && holds(i, person, person.radius + 0.08);
  function set(i: number, on: boolean) {
    if (walls[i] === on) return;
    walls = walls.map((was, k) => (k === i ? on : was));
    situation = null;
    changed();
  }

  return {
    step(seconds = STEP) {
      before = now;
      clock += seconds;
      if (doing !== "off" || person) {
        think(seconds);
        move(seconds);
      }
    },
    start() {
      if (doing !== "off") return;
      heard = { ahead: null, right: null, left: null };
      go("start");
    },
    stop() {
      if (doing !== "off") go("off");
    },
    /** Turns the knob, from 0 to 1023. */
    turn(to: number) {
      knob = clamp(Math.round(to / KNOB_STEP) * KNOB_STEP, 0, KNOB);
      changed();
    },
    /** Puts the walls of a situation on the track, and the car before them. It goes on driving. */
    choose(next: Situation) {
      const { at, walls: on } = PLANS[next];
      situation = next;
      walls = PLACES.map((_, i) => on.includes(i) && !isOn(i));
      now = { ...at, heading: Math.PI, servo: 0 };
      before = now;
      servo = 0;
      heard = { ahead: null, right: null, left: null };
      if (doing !== "off") go("start");
      changed();
    },
    clear() {
      walls = PLACES.map(() => false);
      situation = "open";
      changed();
    },
    /** Whether a wall can be put here now: never on the car, and never on somebody. */
    canStand: (i: number) => !walls[i] && !holds(i, now, CAR.radius) && !isOn(i),
    put(i: number) {
      if (!this.canStand(i)) return false;
      set(i, true);
      return true;
    },
    take: (i: number) => set(i, false),
    /** The place for a wall in front of somebody: the nearest one that they look at. */
    placeBefore({ x, z }: Spot, heading: number): number | null {
      const spot = { x: x + Math.sin(heading) * 1.5, z: z + Math.cos(heading) * 1.5 };
      if (!isInField(spot)) return null;
      const looksAlong = Math.abs(Math.cos(heading)) > Math.abs(Math.sin(heading)) ? "x" : "z";
      let best: number | null = null;
      let near = 1.6;
      PLACES.forEach((place, i) => {
        if (place.along !== looksAlong) return;
        const far = Math.hypot(place.x - spot.x, place.z - spot.z);
        if (far < near) [best, near] = [i, far];
      });
      return best;
    },
    /** A wall in the way of the car, far enough away that it has to see it. */
    putAhead() {
      for (const far of [3.2, 4.4, 5.6, 2.4]) {
        const spot = {
          x: now.x + Math.sin(now.heading) * far,
          z: now.z + Math.cos(now.heading) * far,
        };
        if (!isInField(spot)) continue;
        const i = this.placeBefore(
          { x: spot.x - Math.sin(now.heading) * 1.5, z: spot.z - Math.cos(now.heading) * 1.5 },
          now.heading,
        );
        if (i !== null && this.put(i)) return true;
      }
      return false;
    },
    /** Where the visitor is on the track, or null. */
    meet(at: (Spot & { radius: number }) | null) {
      person = at && Math.abs(at.x) < FIELD.x + 1 && Math.abs(at.z) < FIELD.z + 1 ? at : null;
    },

    get doing() {
      return doing;
    },
    get heard() {
      return heard;
    },
    get knob() {
      return knob;
    },
    /** In centimetres. */
    get stopsAt() {
      return stopDistance(knob);
    },
    get walls(): readonly boolean[] {
      return walls;
    },
    get situation() {
      return situation;
    },
    get at(): Spot & { heading: number } {
      return now;
    },
    /** The last sound, for its picture. `age` is in seconds. */
    get sound() {
      return { ...sound, age: clock - sound.at };
    },
    view(between = 1) {
      const mixed = (a: number, b: number) => a + (b - a) * between;
      return {
        x: mixed(before.x, now.x),
        z: mixed(before.z, now.z),
        heading: before.heading + turnBetween(before.heading, now.heading) * between,
        servo: mixed(before.servo, now.servo),
        wheels: spin,
      };
    },
  };
}
