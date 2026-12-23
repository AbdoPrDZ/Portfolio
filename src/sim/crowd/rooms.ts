import type { Layout } from "../../city/kit/types.ts";
import { standingIn } from "../nav/standing.ts";
import { wayTo } from "../nav/way.ts";
import { add, direction, groundDistance, headingTo, vec, type Vec3 } from "../space.ts";
import { seatsOf, type Area, type Stand } from "./area.ts";

/** From somebody who looks at an exhibit, and from the place of the robot that explains it. */
const POLITE = 1.25;

/** The floors of a building for the inhabitants. They stay on their floor, and leave the good places to the visitor. */
export function roomsOf(layout: Layout) {
  const { paths, mayStand: isFree } = standingIn(layout);
  const bays = layout.bays.filter(({ open }) => !open);
  const kept = layout.levels.map((_, level) => [
    ...layout.bays
      .filter((bay) => bay.level === level)
      .flatMap(({ stand, guide }) => [stand.at, guide.at]),
    ...layout.places.filter((place) => place.level === level).map(({ at }) => at),
    ...(level === 0 ? [layout.desk.at, layout.greeting.at] : []),
  ]);
  /** Not only free, but with a way to it: between a sofa and its chairs there are places without one. */
  const isReached = (level: number, at: Vec3) =>
    paths.isFree(level, at) &&
    paths.nodes.some((node) => node.level === level && paths.clear(level, at, node.at));
  const mayStand = (level: number, at: Vec3) =>
    isFree(level, at) && kept[level]!.every((other) => groundDistance(other, at) > POLITE);

  /** Beside each exhibit, looking at it, and at some places in the rooms. */
  const stands = layout.levels.flatMap((y, level): Stand[] => [
    ...bays
      .filter((bay) => bay.level === level)
      .flatMap(({ at, stand }) =>
        [1.6, -1.6, 2.1, -2.1].flatMap((side) => {
          const beside = add(stand.at, direction(stand.heading + Math.PI / 2), side);
          return [beside, add(beside, direction(stand.heading), 0.7)].map((spot) => ({
            level,
            at: vec(spot.x, y, spot.z),
            heading: headingTo(spot, at),
          }));
        }),
      ),
    ...layout.rooms
      .filter((room) => room.level === level && room.type !== "outdoor")
      .flatMap(({ area: { x0, x1, z0, z1 } }) =>
        [0.25, 0.5, 0.75].flatMap((across) =>
          [0.3, 0.7].map((along): Stand => {
            const at = vec(x0 + (x1 - x0) * across, y, z0 + (z1 - z0) * along);
            // Toward the nearest outer wall: there are the windows.
            const heading =
              Math.abs(at.x) > Math.abs(at.z)
                ? Math.sign(at.x) * (Math.PI / 2)
                : at.z > 0
                  ? 0
                  : Math.PI;
            return { level, at, heading };
          }),
        ),
      ),
  ]);
  const free = stands.filter(({ level, at }) => mayStand(level, at) && isReached(level, at));

  const area: Area = {
    paths,
    mayStand,
    way(from, to) {
      const way = wayTo(paths, from, to);
      return way && !way.flights.length ? way : null;
    },
    somewhere(from, random) {
      const near = free.filter(
        ({ level, at }) => level === from.level && groundDistance(at, from.at) > 2.5,
      );
      return near[Math.floor(random() * near.length)] ?? null;
    },
    seats: seatsOf(layout.furniture, isReached),
  };
  return { area, stands: free };
}
