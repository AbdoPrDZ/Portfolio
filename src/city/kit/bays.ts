import { add, direction, type Vec3 } from "../../sim/space.ts";
import { exhibitId, roomId } from "../places.ts";
import type { Building, Exhibit, ExhibitType } from "../schema.ts";
import { middle } from "./shapes.ts";
import type { Bay, RoomPlan, Spot } from "./types.ts";

/** The ground that each type of exhibit takes, and its height, in metres. */
const FOOTPRINTS: Record<ExhibitType, { width: number; depth: number; height: number }> = {
  "story-wall": { width: 5, depth: 0.5, height: 2.8 },
  screen: { width: 5, depth: 0.5, height: 2.8 },
  "object-with-callouts": { width: 3.6, depth: 3.2, height: 2.6 },
  "layer-model": { width: 3.4, depth: 3, height: 2.8 },
  "flow-line": { width: 7, depth: 1.6, height: 2.6 },
  switchboard: { width: 5, depth: 1.2, height: 2.8 },
  checkpoint: { width: 6, depth: 1.6, height: 2.8 },
  comparison: { width: 6, depth: 1.2, height: 2.8 },
  timeline: { width: 7, depth: 0.6, height: 2.8 },
  "decision-wall": { width: 4.6, depth: 0.5, height: 2.8 },
  "code-wall": { width: 5, depth: 0.5, height: 2.8 },
  "module-install": { width: 7, depth: 2, height: 2.8 },
  "update-wall": { width: 7, depth: 1.2, height: 2.8 },
  "request-walk": { width: 7, depth: 2, height: 2.8 },
  "autonomous-car": { width: 20, depth: 17.5, height: 1 },
};
const LARGE: Partial<typeof FOOTPRINTS> = {
  "object-with-callouts": { width: 6.4, depth: 4.4, height: 2.6 },
  "flow-line": { width: 9, depth: 2.8, height: 2.6 },
};
export const footprint = (type: ExhibitType, widest: number, isLarge = false) => {
  const { width, depth, height } = (isLarge && LARGE[type]) || FOOTPRINTS[type];
  return { width: Math.min(width, widest), depth, height };
};

/** A person looks at an exhibit from this far. */
const VIEW = 2.7;
/** From the console of a track: that is what they use. */
const CONSOLE = 2.6;

/**
 * Puts an exhibit against something: `back` is the middle of its rear side, and it faces `heading`.
 */
export function bay(
  building: Building,
  place: { level: number; room: string },
  exhibit: Exhibit,
  back: Vec3,
  heading: number,
  widest: number,
): Bay {
  const size = footprint(exhibit.type, widest, "large" in exhibit && exhibit.large);
  const ahead = direction(heading);
  const beside = direction(heading + Math.PI / 2);
  const at = add(back, ahead, size.depth / 2);
  const stand = add(at, ahead, size.depth / 2 + VIEW);
  return {
    id: exhibitId(building.id, place.level, place.room, exhibit.id),
    room: roomId(building.id, place.level, place.room),
    level: place.level,
    type: exhibit.type,
    at,
    heading,
    ...size,
    stand: { at: stand, heading: heading + Math.PI },
    // The robot stands beside the visitor and half turned to them, so it never hides the exhibit.
    guide: { at: add(add(stand, beside, 1.5), ahead, 0.7), heading: heading - Math.PI / 2 },
  };
}

/** An exhibit in the open takes the middle of its ground, and looks at the building. `guide` is inside. */
export function openBay(building: Building, plan: RoomPlan, exhibit: Exhibit, guide: Spot): Bay {
  const at = middle(plan.area, 0);
  const heading = at.x < 0 ? Math.PI / 2 : -Math.PI / 2;
  const size = footprint(exhibit.type, Infinity);
  const stand = add(at, direction(heading), size.depth / 2 + CONSOLE);
  return {
    id: exhibitId(building.id, 0, plan.id.split(".").at(-1)!, exhibit.id),
    room: plan.id,
    level: 0,
    type: exhibit.type,
    at,
    heading,
    ...size,
    stand: { at: stand, heading: heading + Math.PI },
    guide,
    open: true,
  };
}
