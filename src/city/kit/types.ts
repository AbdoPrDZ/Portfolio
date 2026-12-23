import type { Vec3 } from "../../sim/space.ts";
import type { Building, ExhibitType, Room } from "../schema.ts";

// The parts of a building in its own space: metres, x to the right for somebody who arrives, y up, and z
// toward the street. The middle of the ground floor is the zero point.

/** What something is made of. A skin decides how that looks; the layout never does. */
export const MATERIALS = [
  "facade",
  "trim",
  "glass",
  "inner",
  "core",
  "floor",
  "ceiling",
  "roof",
  "step",
  "rail",
  "metal",
  "wood",
  /** The heavy foot of a building, and what is as solid as that. */
  "stone",
  /** Strips of wood that stand side by side, on a wall or under a ceiling. */
  "slats",
  /** Wood over the heads of people in the open. At night it is lit from below. */
  "soffit",
  "carpet",
  /** What gives light in a room: a strip in a ceiling, or a line in a wall. */
  "lamp",
  /** A thin line of cool light: the only technical sign that a building wears. */
  "signal",
  /** The colour that a building and its robot have in common. */
  "accent",
] as const;
export type Material = (typeof MATERIALS)[number];

/** A box. Everything that is built, and everything that people bump into, is made of these. */
export type Part = {
  material: Material;
  /** The floor it belongs to, or `shell` for what can be seen from the street. */
  level: number | "shell";
  at: Vec3;
  size: Vec3;
  heading?: number;
  slope?: number;
  /** What it is for people: `none` when they can walk through it. */
  stops: "ground" | "wall" | "stairs" | "barrier" | "none";
  /** Not drawn. */
  unseen?: boolean;
};

/** A rectangle on a floor. */
export type Rect = { x0: number; x1: number; z0: number; z1: number };

/** A place on a floor and a direction to look in. */
export type Spot = { at: Vec3; heading: number };

export type DoorKind = "entrance" | "side" | "room" | "elevator";
export type Door = Spot & {
  id: string;
  kind: DoorKind;
  level: number;
  width: number;
  height: number;
};

/** The place for one exhibit. `at` is the middle of its footprint and it faces `heading`. */
export type Bay = Spot & {
  id: string;
  type: ExhibitType;
  level: number;
  room: string;
  width: number;
  depth: number;
  height: number;
  /** Where a visitor stands to look at it, and where the robot stands beside them. */
  stand: Spot;
  guide: Spot;
  /** It lies in the open, and people walk on it. The robot stays inside, and speaks through a loudspeaker. */
  open?: true;
};

export type RoomPlan = {
  id: string;
  level: number;
  type: Room["type"];
  name: string;
  area: Rect;
  /** A room without a door is open to the lobby. */
  door: Door | null;
};

export const OBJECTS = ["couch", "armchair", "table", "plant", "rug", "bench"] as const;
export type ObjectRole = (typeof OBJECTS)[number];
export type Placed = Spot & { role: ObjectRole; level: number };

/** The lines of a `project` are the id of the project and what the panel tells about it. */
export type SignKind = "building" | "directory" | "floor" | "room" | "street" | "project";
export type Sign = Spot & {
  kind: SignKind;
  level: number | "shell";
  width: number;
  height: number;
  lines: string[];
};

/** One flight up from a floor to the next: the places to walk through, from landing to landing. */
export type Climb = { level: number; points: Vec3[] };

/** One shaft. The cabin has its middle at `at` on every floor, and opens toward `heading`. */
export type Shaft = Spot & { index: number; width: number; depth: number };

export type Layout = {
  building: Building;
  /** The height of each floor, and of the roof. */
  levels: number[];
  roof: number;
  parts: Part[];
  rooms: RoomPlan[];
  bays: Bay[];
  doors: Door[];
  climbs: Climb[];
  shafts: Shaft[];
  furniture: Placed[];
  signs: Sign[];
  /** Where the robot waits for visitors, and where it stands to say goodbye. */
  desk: Spot;
  greeting: Spot;
  /** Named places on each floor that paths lead to. */
  places: { id: string; level: number; at: Vec3 }[];
};
