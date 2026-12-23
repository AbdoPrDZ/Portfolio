import type { Ground } from "../../city/kit/collision.ts";
import type { Place } from "../../city/kit/land.ts";
import type { Layout } from "../../city/kit/types.ts";
import type { ElevatorPlace } from "../elevator/elevator.ts";
import type { ExhibitPlace } from "../interaction/exhibits.ts";
import type { Traffic } from "../car/cars.ts";
import type { AirTraffic } from "../drone/drones.ts";
import type { Streets } from "../crowd/walks.ts";
import type { DoorPlace } from "../doors/doors.ts";
import type { GuidePlace } from "../robot/guide.ts";
import type { Vec3 } from "../space.ts";
import type { Land, Solid } from "../world.ts";

export type PlacedBuilding = { layout: Layout; ground: Ground };

/** Everything the game needs to know about a place. */
export type Level = {
  /** What people bump into. */
  solids: Solid[];
  /** Plain boxes that are drawn. */
  draw: Solid[];
  /** The ground of the city: streets, squares, trees. */
  land?: Place[];
  /** How high the ground is. Without it there are only solids. */
  ground?: Land;
  start: { at: Vec3; heading: number };
  buildings?: PlacedBuilding[];
  /** Buildings that nobody can enter yet. They have only an outside. */
  closed?: PlacedBuilding[];
  doors?: DoorPlace[];
  elevators?: ElevatorPlace[];
  exhibits?: ExhibitPlace[];
  guides?: GuidePlace[];
  /** Cars, and where they can drive. */
  traffic?: Traffic;
  /** Drones, and what stands in their way. */
  air?: AirTraffic;
  /** Where the inhabitants walk and sit outside. In the buildings they find their places by themselves. */
  streets?: Streets;
};

/** Whether a door, an elevator or an exhibit is part of a building. Their names start with its code. */
export const partOf = (building: string) => (thing: { id: string }) =>
  thing.id.startsWith(`${building}.`);
