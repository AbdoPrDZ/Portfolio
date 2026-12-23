import { coreOf, STAIRS } from "../../city/kit/core.ts";
import type { Layout, Rect } from "../../city/kit/types.ts";
import type { Elevator } from "../elevator/elevator.ts";
import { STEP } from "../loop.ts";
import { ease, groundDistance, mix, type Vec3 } from "../space.ts";

/** What a robot knows about the visitor, in the space of its building. */
export type Seen = {
  at: Vec3;
  heading: number;
  speed: number;
  /**
   * In the building, or at the place in the open that belongs to it. Somebody in the doorway is neither coming nor
   * leaving yet.
   */
  inside: boolean;
  /** At that place in the open, or on the way there. */
  outdoors: boolean;
  /** The floor where they are, or where their elevator goes. On the stairs, the floor below them. */
  level: number;
  /** On the stairs, and then whether they go up. */
  flight: { up: boolean } | null;
  cabin: Elevator | null;
  /** The id of the room, and the seconds since they came in. */
  room: string | null;
  since: number;
  /** How fast they walk toward the street. */
  outward: number;
};

/** How deep inside somebody counts as a visitor, and how far away they have left. */
const EDGE = { inside: 1, outside: 2.5 };

const holds = ({ x0, x1, z0, z1 }: Rect, { x, z }: Vec3) => x > x0 && x < x1 && z > z0 && z < z1;

export function createSight(layout: Layout) {
  const { width, depth } = layout.building.size;
  const core = coreOf(layout.building);
  const yard = layout.rooms.find(({ type }) => type === "outdoor")?.area;
  /** Between the side door and the yard. */
  const way = yard && {
    ...yard,
    ...(yard.x1 < 0 ? { x1: -width / 2 } : { x0: width / 2 }),
  };
  const stairs = core.area(0, STAIRS.landing, 0, STAIRS.depth);
  let rise = 0;
  let seen: Seen | null = null;

  return {
    /** Looks at the visitor once in every step. */
    look(now: { at: Vec3; heading: number; speed: number; cabin: Elevator | null }): Seen {
      const { at, cabin } = now;
      const { x, y, z } = at;
      const out = Math.max(Math.abs(x) - width / 2, Math.abs(z) - depth / 2);
      const inYard = yard !== undefined && holds(yard, at);
      const onWay = way !== undefined && holds(way, at);
      const inside = inYard || (seen?.inside ? out < EDGE.outside || onWay : out < -EDGE.inside);
      const below = Math.max(
        0,
        layout.levels.findLastIndex((height) => y > height - 0.3),
      );
      const last = seen ?? { at, room: null, since: 0 };
      const higher = y - layout.levels[below]! > 0.4;
      const onStairs = x > stairs.x0 && x < stairs.x1 && z > stairs.z0 && z < stairs.z1;
      rise = mix(rise, (y - last.at.y) / STEP, ease(6, STEP));
      const level = cabin ? cabin.goal : below;
      const room =
        inside && !cabin
          ? (layout.rooms.find(({ level: floor, area }) => floor === level && holds(area, at))
              ?.id ?? null)
          : null;
      seen = {
        ...now,
        inside,
        outdoors: inside && onWay,
        level,
        flight: !cabin && higher && onStairs ? { up: rise > -0.05 } : null,
        room,
        since: room === last.room ? last.since + STEP : 0,
        outward: groundDistance(at, last.at) < 1 ? (z - last.at.z) / STEP : 0,
      };
      return seen;
    },
  };
}
