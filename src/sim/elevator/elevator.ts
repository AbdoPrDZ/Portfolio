import { STEP } from "../loop.ts";
import { clamp, inside, place, vec, type Vec3 } from "../space.ts";
import type { Collider, World } from "../world.ts";

export type ElevatorState = "idle" | "opening" | "open" | "closing" | "moving";

export type ElevatorPlace = {
  id: string;
  /** The middle of the cabin on the ground floor. It opens toward `heading`. */
  at: Vec3;
  heading: number;
  width: number;
  depth: number;
  /** From the lowest to the highest. `y` is its height in the city. */
  floors: { level: number; title: string; y: number }[];
  door: { width: number; height: number };
};

/** Somebody who can be in a cabin. */
export type Rider = {
  /** Where their feet are now, also just after they were carried. */
  readonly at: Vec3;
  /** Moves them together with the cabin. */
  carry(by: Vec3): void;
  /** Puts them somewhere safe. */
  rescue(to: { at: Vec3; heading: number }): void;
};

const SPEED = 4.5;
const PUSH = 3;
/** Seconds for the doors from closed to open. */
const SLIDE = 0.7;
/** Seconds that the doors stay open: for somebody who comes, and after they chose a floor. */
const STAY = 4;
const SHORT_STAY = 0.7;
/** Somebody inside who does nothing is never left behind closed doors for longer than this. */
const PATIENCE = 6;
/** No ride takes this long. After it something is wrong, and the cabin goes to the nearest floor. */
export const LONGEST_RIDE = 20;
export const CABIN = { height: 2.6 };

/** The button beside the door on each floor, from the middle of the cabin. */
export const callButton = ({ door, depth }: ElevatorPlace) =>
  vec(door.width / 2 + 0.3, 1.15, depth / 2 + 0.2);

export type Elevator = ReturnType<typeof createElevator>;

/**
 * An elevator. It moves only while its doors are fully closed, and opens them only when it stands at a
 * floor. The doors stop people only when they are closed, so they can never push or catch anybody.
 */
export function createElevator(world: World, spot: ElevatorPlace) {
  const { floors, heading, width, depth } = spot;
  let state: ElevatorState = "idle";
  /** The index of the floor where it stands, or where it goes to. */
  let floor = 0;
  let y = floors[0]!.y;
  let before = { y, open: 0 };
  let speed = 0;
  let open = 0;
  let waiting = 0;
  let time = 0;
  let up = true;
  let jammed = false;
  let blocked = false;
  let rescues = 0;
  let placed = "";
  const wanted = new Set<number>();

  const at = (local: Vec3) => place(local, vec(spot.at.x, 0, spot.at.z), heading);
  const front = depth / 2;
  const box = (kind: "wall" | "ground", local: Vec3, size: Vec3): Collider =>
    world.addMoving({ kind, at: at(local), size, heading });
  const parts = {
    floor: box("ground", vec(0, y - 0.1, 0), vec(width, 0.2, depth)),
    roof: box("wall", vec(0, y + CABIN.height + 0.05, 0), vec(width, 0.1, depth)),
    door: box("wall", vec(0, y + 1.3, front - 0.06), vec(width, 2.6, 0.08)),
  };
  // The door of each floor is in the wall of the shaft, which is as thick as a hand is wide.
  const landings = floors.map((level) =>
    box(
      "wall",
      vec(0, level.y + spot.door.height / 2, front + 0.1),
      vec(spot.door.width, spot.door.height, 0.1),
    ),
  );

  function put() {
    // In a whole city most elevators stand still.
    const now = `${y} ${open} ${state}`;
    if (now === placed) return;
    placed = now;
    const move = (part: Collider, local: Vec3) => world.move(part, at(local));
    move(parts.floor, vec(0, y - 0.1, 0));
    move(parts.roof, vec(0, y + CABIN.height + 0.05, 0));
    move(parts.door, vec(0, y + 1.3, front - 0.06));
    const closed = open === 0;
    world.enable(parts.door, closed);
    landings.forEach((landing, i) =>
      world.enable(landing, closed || i !== floor || state === "moving"),
    );
  }

  const local = (person: Vec3) => inside(person, vec(spot.at.x, y, spot.at.z), heading);
  const inShaft = ({ x, z }: Vec3, margin = 0) =>
    Math.abs(x) < width / 2 + margin && Math.abs(z) < depth / 2 + margin;
  const inCabin = (person: Vec3) => {
    const place = local(person);
    return inShaft(place) && place.y > -0.3 && place.y < CABIN.height;
  };
  /** Somebody stands so near to the door that it may not close. */
  const inDoorway = (person: Vec3) => {
    const { x, y: height, z } = local(person);
    const room = Math.abs(x) < spot.door.width / 2 + 0.35 && Math.abs(height) < 2.4;
    return room && z > front - 0.4 && z < front + 0.55;
  };

  const become = (next: ElevatorState) => {
    state = next;
    time = 0;
  };
  const nearestFloor = () =>
    floors.reduce(
      (best, { y: height }, i) => (Math.abs(height - y) < Math.abs(floors[best]!.y - y) ? i : best),
      0,
    );

  /** The next floor in the same direction, and only then back. Nobody waits for ever. */
  function nextFloor() {
    const [above, below] = [
      [...wanted].filter((i) => i > floor).sort((a, b) => a - b)[0],
      [...wanted].filter((i) => i < floor).sort((a, b) => b - a)[0],
    ];
    const next = up ? (above ?? below) : (below ?? above);
    if (next !== undefined) up = next > floor;
    return next;
  }

  return {
    spot,

    /** Asks the elevator to come, or to go: the same for a button outside and inside. */
    call(level: number) {
      const index = floors.findIndex((other) => other.level === level);
      if (index < 0) return false;
      if (index === floor && state !== "moving") {
        if (state === "idle" || state === "closing") become("opening");
        else waiting = STAY;
        return true;
      }
      wanted.add(index);
      // Somebody chose, so there is no reason to wait longer.
      if (state === "open") waiting = Math.min(waiting, SHORT_STAY);
      return true;
    },
    /** The button that opens the doors again. */
    hold() {
      if (state === "closing" || state === "idle") become("opening");
      if (state === "open") waiting = STAY;
    },

    step(riders: Rider[]) {
      before = { y, open };
      time += STEP;
      blocked = riders.some((rider) => inDoorway(rider.at));
      const inside = riders.filter((rider) => inCabin(rider.at));

      if (state === "idle") {
        const next = nextFloor();
        if (next !== undefined) {
          floor = next;
          speed = 0;
          become("moving");
        } else if (inside.length && time > PATIENCE) become("opening");
      } else if (state === "opening") {
        wanted.delete(floor);
        open = clamp(open + STEP / SLIDE, 0, 1);
        if (open === 1) {
          become("open");
          waiting = STAY;
        }
      } else if (state === "open") {
        waiting = blocked ? Math.max(waiting, SHORT_STAY) : waiting - STEP;
        // Somebody who came in may take their time to choose.
        const thinking = inside.length > 0 && wanted.size === 0 && time < PATIENCE * 2;
        if (waiting <= 0 && !thinking) become("closing");
      } else if (state === "closing") {
        if (blocked) become("opening");
        else {
          open = clamp(open - STEP / SLIDE, 0, 1);
          if (open === 0) become("idle");
        }
      } else {
        // Somebody on the way who called in time is taken along.
        const way = Math.sign(floors[floor]!.y - y);
        const brake = (speed * speed) / (2 * PUSH) + 0.3;
        for (const i of [...wanted]) {
          const [to, end] = [(floors[i]!.y - y) * way, (floors[floor]!.y - y) * way];
          if (to < brake || to >= end) continue;
          wanted.add(floor);
          wanted.delete(i);
          floor = i;
        }
        const goal = floors[floor]!.y;
        const left = goal - y;
        if (jammed) speed = 0;
        else
          speed = Math.min(SPEED, speed + PUSH * STEP, Math.sqrt(2 * PUSH * Math.abs(left)) + 0.02);
        const by = Math.sign(left) * Math.min(Math.abs(left), speed * STEP);
        y += by;
        for (const rider of inside) rider.carry(vec(0, by, 0));
        if (Math.abs(goal - y) < 1e-6) {
          y = goal;
          become("opening");
        } else if (time > LONGEST_RIDE) {
          // Something is wrong. To the nearest floor, slowly from the start, where everybody can get out.
          jammed = false;
          wanted.clear();
          floor = nearestFloor();
          speed = 0;
          time = 0;
        }
      }

      // Nobody can come under or over the cabin by walking. If it happens all the same, they are put in
      // front of the nearest door.
      for (const rider of riders) {
        const place = local(rider.at);
        if (!inShaft(place, -0.05) || inCabin(rider.at)) continue;
        const height = floors.reduce(
          (best, { y: other }) =>
            Math.abs(other - rider.at.y) < Math.abs(best - rider.at.y) ? other : best,
          floors[0]!.y,
        );
        const roof = floors.at(-1)!.y + 4;
        if (rider.at.y > roof || rider.at.y < floors[0]!.y - 3) continue;
        rescues++;
        rider.rescue({ at: at(vec(0, height, front + 1.4)), heading });
      }
      put();
    },

    /** How it looks between the last two steps. */
    view: (between: number) => ({
      y: before.y + (y - before.y) * between,
      open: before.open + (open - before.open) * between,
      /** Whose doors are open: only those of the floor where the cabin stands. */
      floor,
    }),
    holds: inCabin,
    /** Somebody stands so near to the door that it cannot close. */
    get blocked() {
      return blocked;
    },
    /** How often somebody had to be taken out of the shaft. It should always be 0. */
    get rescues() {
      return rescues;
    },
    /** The floor that the cabin is at, or passes. */
    get level() {
      return floors[nearestFloor()]!.level;
    },
    /** The floor where it stands, or where it goes to now. */
    get goal() {
      return floors[floor]!.level;
    },
    get state() {
      return state;
    },
    /** The floors it still has to go to. */
    get going() {
      const goals = new Set(wanted);
      if (state === "moving") goals.add(floor);
      return [...goals].map((i) => floors[i]!.level);
    },
    /** Only for tests: the motor stops where the cabin is now. */
    jam() {
      jammed = true;
    },
    dispose() {
      for (const part of [...Object.values(parts), ...landings]) world.remove(part);
    },
  };
}
