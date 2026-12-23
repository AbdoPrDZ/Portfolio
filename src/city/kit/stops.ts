import { add, direction, headingTo, vec, type Vec3 } from "../../sim/space.ts";
import { grow, middle } from "./shapes.ts";
import type { Layout } from "./types.ts";

/** A place where the robot stops and explains a room. */
export type Stop = {
  /** The id of the room. */
  id: string;
  level: number;
  name: string;
  at: Vec3;
  heading: number;
  /** What the robot points at. Nothing in a room with a view: the whole view is the exhibit. */
  shows: Vec3 | null;
};

/**
 * One stop for each room, in the order of the floors. The robot stands beside the first exhibit. For the place in
 * the open it stands inside, by the door that leads there: robots never leave their building.
 */
export function stopsOf(layout: Layout): Stop[] {
  return layout.rooms.flatMap(({ id, level, name, area }): Stop[] => {
    const bay = layout.bays.find((bay) => bay.room === id);
    if (bay) {
      const shows = vec(bay.at.x, bay.at.y + bay.height * 0.55, bay.at.z);
      return [{ id, level, name, ...bay.guide, shows }];
    }
    const stand = layout.places.find((place) => place.id === `${id}.stand`)!.at;
    // Out of the middle, so nobody has to look past the robot.
    const inner = grow(area, -1.2);
    const at = [Math.PI / 2, -Math.PI / 2, 0, Math.PI]
      .map((heading) => add(stand, direction(heading), 1.8))
      .find(({ x, z }) => x > inner.x0 && x < inner.x1 && z > inner.z0 && z < inner.z1);
    const spot = at ?? middle(area, stand.y);
    return [{ id, level, name, at: spot, heading: headingTo(spot, stand), shows: null }];
  });
}
