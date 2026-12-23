import { floorId } from "../../city/places.ts";
import type { Elevator } from "../elevator/elevator.ts";
import { groundDistance, inside, type Vec3 } from "../space.ts";

/** Something that is only there while the visitor could look at it. */
export type Loadable = {
  id: string;
  at: Vec3;
  /** It lies in the open: walls hide nothing of it, and it belongs to no floor. */
  open?: boolean;
};
/** A building, as a box on the ground, with the height of each floor. */
export type LoadableBuilding = {
  id: string;
  ground: { at: Vec3; heading: number };
  width: number;
  depth: number;
  floors: number[];
};

/** Where the visitor is: the place, the building around it, and the elevator they stand in. */
export type Visit = {
  at: Vec3;
  building: string | null;
  cabin: Elevator | null;
  /** They see the city through a drone, which never comes in. */
  flies?: boolean;
};

/** From further away nobody can read a board. */
export const REACH = 42;
/** What lies in the open is larger, and somebody on the way sees it from further away. */
export const REACH_OPEN = 60;
/**
 * Things this much higher or lower belong to the same floor, or to the one that the visitor climbs to now. It is
 * more than half a floor, so a floor is there before its stairs end.
 */
export const HEIGHT = 3.4;
/** From this near, in metres from its walls, somebody sees through the windows of the ground floor. */
export const NEAR = 50;
/** From this near, somebody is about to come in, and sees through the hall up to the top. */
export const AT_DOOR = 16;
/** A drone that is so high over the door of a building sees nothing of its rooms, in metres. */
export const TOO_HIGH = 24;
/** What is loaded once stays until the visitor is this much further away than it needs to be. */
const SLACK = 14;
/** What was left behind stays for some seconds: many people turn around once more. */
const KEEP = 4;

/**
 * Decides what has to be loaded, from where the visitor is and where they are going:
 *
 *   - the ground floor of every building that is near
 *   - all floors of one building: the one they are in, or whose door they are at
 *   - the exhibits of that building near them on the same floor. In an elevator that is the floor where it stops,
 *     and never the floors on the way. Nobody can read a board through the windows of another building
 *   - what lies in the open and is near, for everybody
 *
 * At most one thing is added for each picture, the nearest one first, so no picture has to wait for many of them.
 */
export function createStreaming({
  exhibits,
  buildings = [],
}: {
  exhibits: Loadable[];
  buildings?: LoadableBuilding[];
}) {
  /** What is loaded, with the seconds since it was last needed. */
  const kept = new Map<string, number>();
  let shown: readonly string[] = [];
  let whole: string | null = null;
  const near = new Set<string>();

  const distanceTo = ({ ground, width, depth }: LoadableBuilding, at: Vec3) => {
    const { x, z } = inside(at, ground.at, ground.heading);
    return Math.hypot(Math.max(0, Math.abs(x) - width / 2), Math.max(0, Math.abs(z) - depth / 2));
  };

  function floorsFor({ at, building, flies }: Visit): string[] {
    const isOver = (one: LoadableBuilding) => flies && at.y - one.ground.at.y > TOO_HIGH;
    const all = buildings
      .map((one) => ({ ...one, far: isOver(one) ? Infinity : distanceTo(one, at) }))
      .sort((a, b) => a.far - b.far);
    for (const { id, far } of all) {
      if (far < NEAR) near.add(id);
      else if (far > NEAR + SLACK) near.delete(id);
    }
    const last = all.find(({ id }) => id === whole);
    const [next] = all;
    if (building) whole = building;
    else if (flies) whole = null;
    else if (next && next.far < AT_DOOR && !(last && last.far < next.far + 3)) whole = next.id;
    else if (!last || last.far > AT_DOOR + SLACK) whole = null;

    return all.flatMap(({ id, floors }) => {
      if (id !== whole) return near.has(id) ? [floorId(id, 0)] : [];
      return floors
        .map((y, level) => ({ level, away: Math.abs(y - at.y) }))
        .sort((a, b) => a.away - b.away)
        .map(({ level }) => floorId(id, level));
    });
  }

  /** Asked after `floorsFor`, which finds out what `whole` is now. */
  function exhibitsFor({ at, building, cabin }: Visit): string[] {
    const own = building ?? whole;
    const isRiding = cabin?.state === "moving";
    const height = isRiding ? cabin.spot.floors[cabin.view(1).floor]!.y : at.y;
    return (
      exhibits
        // All buildings have their floors at the same heights, and walls are between them.
        .filter(({ id, open }) => open || (own ? id.startsWith(`${own}.`) : !buildings.length))
        .filter((thing) => thing.open || Math.abs(thing.at.y - height) < HEIGHT)
        .map(({ id, at: place, open }) => ({ id, open, far: groundDistance(place, at) }))
        .filter(({ far, open }) => far < (open ? REACH_OPEN : REACH))
        .sort((a, b) => a.far - b.far)
        .map(({ id }) => id)
    );
  }

  return {
    /** The names of all floors and exhibits that are loaded. The list is a new one whenever it changes. */
    get shown() {
      return shown;
    },
    /** Once for each picture. */
    frame(seconds: number, visit: Visit) {
      const wanted = [...floorsFor(visit), ...exhibitsFor(visit)];
      const before = kept.size;
      for (const [id, time] of kept) {
        if (wanted.includes(id)) kept.set(id, 0);
        else if (time + seconds > KEEP) kept.delete(id);
        else kept.set(id, time + seconds);
      }
      const next = wanted.find((id) => !kept.has(id));
      if (next) kept.set(next, 0);
      if (next || kept.size !== before) shown = [...kept.keys()];
    },
  };
}
