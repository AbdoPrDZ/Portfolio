import { vec } from "../../sim/space.ts";
import { ramp } from "../../sim/world.ts";
import { ELEVATOR, INNER, LANE, openingsOn, SLAB, STAIRS, STRIP, type Core } from "./core.ts";
import { block, wall } from "./shapes.ts";
import type { Climb, Part, Rect } from "./types.ts";

const RAIL = 1.1;
/** About as high as real steps. */
const RISER = 0.165;
export const ELEVATOR_DOOR = { width: 1.4, height: 2.4 };

/** The holes that the stairs and the elevators need in each floor above the ground. */
export const stairHole = (core: Core): Rect => core.area(0, STAIRS.landing, 0, STAIRS.depth);
export const shaftHoles = (core: Core, elevators: number): Rect[] =>
  Array.from({ length: elevators }, (_, i) => {
    const s = core.elevatorMiddle(i);
    return core.area(s - ELEVATOR.width / 2, s + ELEVATOR.width / 2, ELEVATOR.back, STAIRS.depth);
  });

/** The walls around the stairs and the elevators on one floor, and the flights up to the next one. */
export function buildCore(
  core: Core,
  floor: { level: number; bottom: number; next: number; last: boolean; elevators: number },
): { parts: Part[]; climb: Climb | null } {
  const { level, bottom, next, last, elevators } = floor;
  const top = next - SLAB;
  const inner = { material: "core", level } as const;
  const parts: Part[] = [];
  const build = (
    kind: "along" | "across",
    at: number,
    from: number,
    to: number,
    openings: Parameters<typeof openingsOn>[2] = [],
  ) =>
    parts.push(
      ...wall(
        { ...core.line(kind, at, from, to), thick: INNER, bottom, top },
        inner,
        openingsOn(core, kind, openings),
      ),
    );

  // Between the strip and the lobby: a way to the stairs, and a door for each elevator.
  build("along", STRIP - INNER / 2, 0, core.elevatorsEnd, [
    { from: STAIRS.landing + 0.1, to: STAIRS.end - 0.1, bottom: 0, top: 2.7 },
    ...Array.from({ length: elevators }, (_, i) => ({
      from: core.elevatorMiddle(i) - ELEVATOR_DOOR.width / 2,
      to: core.elevatorMiddle(i) + ELEVATOR_DOOR.width / 2,
      bottom: 0,
      top: ELEVATOR_DOOR.height,
    })),
  ]);
  build("across", STAIRS.end + INNER / 2, 0, STAIRS.depth);
  for (let i = 0; i < elevators; i++) {
    const s = core.elevatorMiddle(i);
    build("across", s + ELEVATOR.width / 2 + INNER / 2, 0, STAIRS.depth);
    build("along", ELEVATOR.back - INNER / 2, s - ELEVATOR.width / 2, s + ELEVATOR.width / 2);
  }

  // The pane between the two flights. On the last floor only a rail is left of it.
  const pane = core.area(STAIRS.half, STAIRS.landing, LANE, STAIRS.depth - LANE);
  parts.push(
    block(pane, bottom, last ? bottom + RAIL : next, {
      material: last ? "rail" : "glass",
      level,
      stops: last ? "barrier" : "wall",
    }),
  );
  if (level === 0) {
    // Nothing goes down from the ground floor, so the space under the second flight is closed.
    const front = core.area(
      STAIRS.landing - INNER,
      STAIRS.landing,
      STAIRS.depth - LANE,
      STAIRS.depth,
    );
    parts.push(block(front, bottom, top, inner));
  }
  if (last) {
    const edge = core.area(STAIRS.landing - 0.1, STAIRS.landing, 0, LANE);
    parts.push(block(edge, bottom, bottom + RAIL, { material: "rail", level, stops: "barrier" }));
    return { parts, climb: null };
  }

  const half = (bottom + next) / 2;
  const lanes = [LANE / 2, STAIRS.depth - LANE / 2] as const;
  parts.push(
    block(core.area(0, STAIRS.half, 0, STAIRS.depth), half - 0.25, half, {
      material: "step",
      level,
      stops: "ground",
    }),
  );
  const flights = [
    { t: lanes[0], from: STAIRS.landing, to: STAIRS.half, low: bottom, high: half },
    { t: lanes[1], from: STAIRS.half, to: STAIRS.landing, low: half, high: next },
  ];
  for (const { t, from, to, low, high } of flights) {
    const [a, b] = [core.point(from, t), core.point(to, t)];
    const plank = ramp(vec(a.x, low, a.z), vec(b.x, high, b.z), LANE);
    parts.push({
      material: "step",
      level,
      at: plank.at,
      size: plank.size,
      heading: plank.heading!,
      slope: plank.slope!,
      stops: "stairs",
      unseen: true,
    });
    // People walk on the plank; what they see are steps, half above it and half below.
    const count = Math.round((high - low) / RISER);
    const [run, rise] = [(to - from) / count, (high - low) / count];
    for (let i = 0; i < count; i++) {
      const step = core.area(from + i * run, from + (i + 1) * run, t - LANE / 2, t + LANE / 2);
      const surface = low + (i + 0.5) * rise;
      parts.push(
        block(step, surface - rise - 0.12, surface, { material: "step", level, stops: "none" }),
      );
    }
  }

  const at = (s: number, t: number, y: number) => {
    const { x, z } = core.point(s, t);
    return vec(x, y, z);
  };
  return {
    parts,
    climb: {
      level,
      points: [
        at(STAIRS.landing + 0.6, lanes[0], bottom),
        at(STAIRS.landing, lanes[0], bottom),
        at(STAIRS.half, lanes[0], half),
        at(STAIRS.half / 2, lanes[0], half),
        at(STAIRS.half / 2, lanes[1], half),
        at(STAIRS.half, lanes[1], half),
        at(STAIRS.landing, lanes[1], next),
        at(STAIRS.landing + 0.6, lanes[1], next),
      ],
    },
  };
}
