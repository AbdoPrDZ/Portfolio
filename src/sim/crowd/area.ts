import type { Paths } from "../../city/kit/paths.ts";
import type { Way } from "../nav/way.ts";
import { add, direction, vec, type Vec3 } from "../space.ts";

// Where the inhabitants of the city live: the streets, or the floors of one building. Both give the same answers, so
// an inhabitant does not know where it is.

export type Stand = { level: number; at: Vec3; heading: number };
/** A place to sit. `at` is where the feet are. */
export type Seat = Stand & {
  /** Where somebody stands before they sit down. */
  front: Vec3;
  /** From here on there is room to walk. */
  gate: Vec3;
  /** The other seat on the same bench. */
  beside: Seat | null;
};

export type Area = {
  paths: Pick<Paths, "isFree" | "clear">;
  /** A place where nobody is in the way: not in a door, on a lane or before an exhibit. */
  mayStand: (level: number, at: Vec3) => boolean;
  /** On foot, on the same floor. */
  way: (from: Stand, to: { level: number; at: Vec3 }) => Way | null;
  /** Somewhere to go from here, with something to look at. */
  somewhere: (from: Stand, random: () => number) => Stand | null;
  seats: Seat[];
  /** The ground under somebody. The points of a way lie on it, but the line between them does not. */
  height?: (at: Vec3) => number;
  /** Whether cars drive at this place. */
  isLane?: (at: Vec3) => boolean;
};

/** Where people sit on each thing: across, from its middle to the front, and how high above the usual seat. */
const SEATS: Record<string, { across: number[]; out: number; up: number }> = {
  couch: { across: [-0.62, 0.62], out: 0.66, up: 0 },
  armchair: { across: [0], out: 0.66, up: 0 },
  bench: { across: [-0.58, 0.58], out: 0.41, up: -0.03 },
};
/** Before they sit down they stand so far before it. */
const BEFORE = 0.3;
/** Where the way to a seat can begin, across from it and before it. If a table stands there, they come from the side. */
const GATES = [
  [0, 0.56],
  [0.93, 0.56],
  [0.35, 0.62],
  [-0.35, 0.62],
  [0.55, 0.62],
  [-0.55, 0.62],
] as const;

export type SeatedThing = { role: string; at: Vec3; heading: number; level?: number };

/** The seats that somebody can reach. */
export function seatsOf(
  things: readonly SeatedThing[],
  isFree: (level: number, at: Vec3) => boolean,
): Seat[] {
  return things.flatMap(({ role, at, heading, level = 0 }) => {
    const kind = SEATS[role];
    if (!kind) return [];
    const [ahead, side] = [direction(heading), direction(heading + Math.PI / 2)];
    const seats = kind.across.flatMap((across): Seat[] => {
      const place = add(add(at, ahead, kind.out), side, across);
      // Outward from the middle of the thing.
      const outward = across < 0 ? -1 : 1;
      const gate = GATES.map(([by, out]) => add(add(place, ahead, out), side, by * outward)).find(
        (spot) => isFree(level, spot),
      );
      if (!gate) return [];
      const front = add(place, ahead, BEFORE);
      return [{ level, at: add(place, vec(0, kind.up)), heading, front, gate, beside: null }];
    });
    const [one, two] = seats;
    if (one && two) [one.beside, two.beside] = [two, one];
    return seats;
  });
}
