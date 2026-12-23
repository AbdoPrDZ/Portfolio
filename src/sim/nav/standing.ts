import { coreOf, STAIRS, STRIP } from "../../city/kit/core.ts";
import { pathsOf } from "../../city/kit/paths.ts";
import { rect } from "../../city/kit/shapes.ts";
import type { Layout, Rect } from "../../city/kit/types.ts";
import { add, direction, groundDistance, type Vec3 } from "../space.ts";

const holds = ({ x0, x1, z0, z1 }: Rect, { x, z }: Vec3) => x > x0 && x < x1 && z > z0 && z < z1;

/** A rectangle in front of and behind a door. */
function around({ at, heading }: { at: Vec3; heading: number }, half: number, out: number) {
  const [ahead, beside] = [direction(heading), direction(heading + Math.PI / 2)];
  const points = [
    add(add(at, ahead, out), beside, half),
    add(add(at, ahead, -out), beside, -half),
  ] as const;
  return rect(points[0].x, points[1].x, points[0].z, points[1].z);
}

export type Standing = ReturnType<typeof standingIn>;

/** Where a robot may stop. Walking is allowed in more places, but only in order to pass. */
export function standingIn(layout: Layout) {
  const paths = pathsOf(layout);
  const core = coreOf(layout.building);
  const { width, depth } = layout.building.size;
  // The flights, their landings, and the way to them.
  const stairs = [
    core.area(0, STAIRS.end, 0, STRIP),
    core.area(STAIRS.landing - 0.2, STAIRS.end + 0.2, STRIP - 0.5, STRIP + 1),
  ];
  const doorways = layout.levels.map((_, level) =>
    layout.doors
      .filter((door) => door.level === level)
      .map((door) => around(door, door.width / 2 + 0.3, door.kind === "elevator" ? 1.4 : 1.6)),
  );

  /** Not in a doorway, not in front of an elevator, not on the stairs, and with room around it. */
  const mayStand = (level: number, at: Vec3) =>
    Math.abs(at.x) < width / 2 &&
    Math.abs(at.z) < depth / 2 &&
    paths.isFree(level, at) &&
    ![...stairs, ...doorways[level]!].some((area) => holds(area, at));

  /** Angles from the direction in which the visitor looks: beside them first, behind them last. */
  const SIDES = [1.75, -1.75, 1.35, -1.35, 2.2, -2.2, 0.9, -0.9, 2.7, -2.7, Math.PI];

  // Where a robot waits for somebody on the stairs: near the landing, on every floor.
  const lobbies = layout.levels.map((_, level) => {
    const { at } = paths.nodes[paths.find("lobby", level)]!;
    const around = [0, 1, 2, 3, 4].flatMap((far) =>
      SIDES.map((side) => add(at, direction(side), far * 0.8)),
    );
    return around.find((place) => mayStand(level, place) && paths.clear(level, at, place)) ?? at;
  });

  return {
    paths,
    mayStand,
    lobbies,
    /**
     * A good place near somebody: beside them, where they see the robot and the robot hides nothing. If
     * they stand in a narrow place it is the nearest place where the robot is not in the way.
     */
    beside(level: number, person: { at: Vec3; heading: number }, from: Vec3): Vec3 | null {
      for (const far of [2.1, 1.6, 2.8]) {
        const places = SIDES.map((side, i) => ({
          // On the floor, also beside somebody who jumps.
          at: {
            ...add(person.at, direction(person.heading + side), far),
            y: layout.levels[level]!,
          },
          // The robot changes its side only if that is worth the walk.
          cost: Math.floor(i / 2) * 1.2,
        }))
          .filter(({ at }) => mayStand(level, at) && reaches(level, person.at, at))
          .map(({ at, cost }) => ({ at, cost: cost + groundDistance(at, from) }));
        const best = places.sort((a, b) => a.cost - b.cost)[0];
        if (best) return best.at;
      }
      const nearest = paths.nodes
        .filter((node) => node.level === level && mayStand(level, node.at))
        .map(({ at }) => ({ at, cost: groundDistance(at, person.at) }))
        .filter(({ cost }) => cost > 1.2)
        .sort((a, b) => a.cost - b.cost)[0];
      return nearest?.at ?? null;
    },
  };

  /** People stand nearer to walls than a robot does, so the last bit of the line does not count. */
  function reaches(level: number, person: Vec3, at: Vec3) {
    const length = groundDistance(person, at);
    return [0.5, 0.9].some((part) =>
      paths.clear(level, add(person, away(person, at), part * Math.min(1, length)), at),
    );
  }
}

function away(from: Vec3, to: Vec3): Vec3 {
  const length = groundDistance(from, to) || 1;
  return { x: (to.x - from.x) / length, y: 0, z: (to.z - from.z) / length };
}
