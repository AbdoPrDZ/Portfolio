import type { Vec3 } from "../../sim/space.ts";
import type { Solid } from "../../sim/world.ts";
import type { Point } from "../plan.ts";
import type { Sign } from "./types.ts";

// The ground of the city and what stands on it. Like the parts of a building: names of roles, never of looks.

/** What people walk on. `bed` and everything that is not in this list is green. */
export const PAVED = ["stone", "light", "dark", "line", "road", "mark"] as const;
export type Paved = (typeof PAVED)[number];

/** Flat ground of one kind. Its pieces have no hollow corners and never lie on each other. */
export type Paving = {
  of: Paved | "bed";
  /** Seen from above, in metres to the east and to the north. */
  pieces: Point[][];
  /** Its stones are laid in circles around the middle of the plaza. */
  round?: boolean;
};

export const STREET_ROLES = [
  "tree",
  "bush",
  "grass",
  "planter",
  "bench",
  "lamp",
  "bin",
  "post",
  "basin",
  "hedge",
  "rock",
] as const;
export type StreetRole = (typeof STREET_ROLES)[number];

/**
 * What an object needs, in metres, and what stops people. The model of a skin has to fit in it. Of a tree only
 * the trunk stops them.
 */
export const STREET_SIZES: Record<
  StreetRole,
  {
    width: number;
    depth: number;
    height: number;
    stops?: { width: number; height: number } | false;
  }
> = {
  tree: { width: 5.8, depth: 5.8, height: 7.8, stops: { width: 0.6, height: 3 } },
  bush: { width: 1.7, depth: 1.7, height: 1.25, stops: { width: 0.9, height: 0.8 } },
  /** Tall grass, which gives way to everybody. */
  grass: { width: 1, depth: 1, height: 0.95, stops: false },
  planter: { width: 1.9, depth: 1.9, height: 0.5 },
  bench: { width: 2.6, depth: 0.9, height: 1.25 },
  lamp: { width: 1.3, depth: 1.3, height: 4.8, stops: { width: 0.3, height: 4 } },
  bin: { width: 0.72, depth: 0.72, height: 1.06 },
  post: { width: 2.6, depth: 0.2, height: 2.5 },
  /** Its water stops people too, so it is described in `streets.ts`. */
  basin: { width: 17.24, depth: 17.24, height: 12, stops: false },
  hedge: { width: 1, depth: 1.8, height: 1.7, stops: false },
  /** A stone lies deeper in the ground than it seems. */
  rock: { width: 2, depth: 2, height: 1.5, stops: { width: 1.3, height: 0.7 } },
};

export type StreetObject = {
  role: StreetRole;
  at: Vec3;
  heading: number;
  /** 1 is the size of the model. Of a hedge: its length in metres. */
  size?: number;
  /** Which of several shapes it has. Trees 0 and 1 have round crowns, and 2 is slim and pointed. */
  kind?: number;
  /** The direction of its upper side, on a slope. Trees and lamps stand upright everywhere. */
  lean?: Vec3;
};

/** A plain building far away. `at` is the middle of its foot. */
export type Block = { at: Vec3; size: Vec3; heading: number; tone: number };

/** A part of the ground that is drawn together, such as a street or a square. */
export type Place = {
  id: string;
  paving: Paving[];
  objects: StreetObject[];
  signs: Sign[];
  /** Where nobody goes further, although nothing is seen there: in the water. */
  walls?: Solid[];
  blocks?: Block[];
};
