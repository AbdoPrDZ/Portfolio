import type { Building } from "../schema.ts";
import { rect } from "./shapes.ts";
import type { Rect } from "./types.ts";

// The stairs and elevators form a strip along one wall. The whole plan is described from that strip, so
// one description serves all four places it can have:
//
//   s  along the strip, from the far end of the stairs
//   t  from the outer wall into the building: strip, lobby, rooms

export const OUTER = 0.3;
export const INNER = 0.2;
export const SLAB = 0.3;

/** Two flights side by side with a pane between them. */
export const LANE = 1.7;
const PANE = 0.2;
export const STAIRS = {
  /** The half-way landing is before this, the flights are up to `landing`, and the landing up to `end`. */
  half: 1.7,
  landing: 7.1,
  end: 8.9,
  depth: LANE * 2 + PANE,
};
export const ELEVATOR = { width: 2.6, back: 1.1, step: 2.8 };
/** From the outer wall to the lobby. */
export const STRIP = STAIRS.depth + INNER;
/** From the outer wall to the wall of the rooms. */
export const LOBBY = STRIP + 2.8;

/** Large buildings have an open hall behind the entrance, up to the roof. */
export const HALL = { halfWidth: 6, depth: 9.2 };
export const hasHall = ({ size }: Building) => size.width >= 28 && size.depth >= 28;

export type Core = ReturnType<typeof coreOf>;

export function coreOf(building: Building) {
  const { width, depth } = building.size;
  const [halfX, halfZ] = [width / 2 - OUTER, depth / 2 - OUTER];
  const side = building.core === "left" || building.core === "right";
  const mirrored = building.core === "back-right" || building.core === "right";

  /** The length of the strip, and the distance from its outer wall to the opposite one. */
  const length = side ? halfZ * 2 : halfX * 2;
  const across = side ? halfX * 2 : halfZ * 2;
  const flip = mirrored ? -1 : 1;

  const point = (s: number, t: number) =>
    side ? { x: flip * (t - halfX), z: s - halfZ } : { x: flip * (s - halfX), z: t - halfZ };

  return {
    side,
    mirrored,
    length,
    across,
    point,
    /** A rectangle, from its limits along and across the strip. */
    area(s0: number, s1: number, t0: number, t1: number): Rect {
      const [a, b] = [point(s0, t0), point(s1, t1)];
      return rect(a.x, b.x, a.z, b.z);
    },
    /** A wall that runs along the strip, or across it. */
    line(kind: "along" | "across", at: number, from: number, to: number) {
      const along = (kind === "along") === side ? ("z" as const) : ("x" as const);
      const [a, b] =
        kind === "along" ? [point(from, at), point(to, at)] : [point(at, from), point(at, to)];
      return along === "x"
        ? { along, at: a.z, from: a.x, to: b.x, reversed: a.x > b.x }
        : { along, at: a.x, from: a.z, to: b.z, reversed: a.z > b.z };
    },
    /** The heading of somebody who looks away from the strip, and along it. */
    heading: {
      away: side ? (flip * Math.PI) / 2 : 0,
      back: side ? (-flip * Math.PI) / 2 : Math.PI,
      onward: side ? 0 : (flip * Math.PI) / 2,
      backward: side ? Math.PI : (-flip * Math.PI) / 2,
    },
    /** Where the elevators end, and the open corner of the lobby starts. */
    elevatorsEnd: STAIRS.end + INNER + building.elevators * ELEVATOR.step,
    elevatorMiddle: (index: number) =>
      STAIRS.end + INNER + index * ELEVATOR.step + ELEVATOR.width / 2,
  };
}

/** The openings of a wall, from distances along the strip to positions of that wall. */
export function openingsOn(
  core: Core,
  kind: "along" | "across",
  openings: { from: number; to: number; bottom: number; top: number; pane?: "glass" }[],
) {
  return openings.map(({ from, to, ...rest }) => {
    const { from: a, to: b } = core.line(kind, 0, from, to);
    return { ...rest, from: Math.min(a, b), to: Math.max(a, b) };
  });
}
