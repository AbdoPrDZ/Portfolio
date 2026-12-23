import { z } from "zod";

// The shape of the city: what stands where, and which record each exhibit shows. No project text here.
// Written text is in `src/content/exhibits/`, spoken text in `src/content/lines/`.
// Checked by `npm run check:content` before each build, so this file never reaches a visitor's browser.

const text = z.string().trim().min(1);
/** Part of a permanent line id: recorded sound will be attached to it. Never rename one. */
const word = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use lower case words joined by -");
const metres = z.number().min(1).max(100);

export const DISTRICT_IDS = ["p", "a", "b", "c", "d", "e", "f"] as const;

/** The first letter is the district. */
export const BUILDING_IDS = [
  "p1",
  ...(["a1", "a2", "a3", "a4", "a5"] as const),
  ...(["b1", "b2", "b3", "b4"] as const),
  ...(["c1", "c2", "c3", "c4"] as const),
  ...(["d1", "d2", "d3", "d4"] as const),
  ...(["e1", "e2", "e3", "e4"] as const),
  ...(["f1", "f2"] as const),
] as const;

const buildingId = z.enum(BUILDING_IDS);

/** Eleven types that are built once and filled by data. */
export const EXHIBIT_TYPES = [
  "story-wall",
  "screen",
  "object-with-callouts",
  "layer-model",
  "flow-line",
  "switchboard",
  "checkpoint",
  "comparison",
  "timeline",
  "decision-wall",
  "code-wall",
] as const;

/** The only four exhibits with code of their own. */
export const SIGNATURE_TYPES = [
  "module-install",
  "update-wall",
  "request-walk",
  "autonomous-car",
] as const;

export const BASES = ["real data", "recorded", "simulation", "concept"] as const;

/** Record lists that an exhibit can be about, besides projects. */
export const RECORD_LISTS = ["profile", "career", "skills"] as const;

const everyExhibit = {
  id: word,
  /** Ids of projects, or names of record lists. Empty when it explains a subject in general. */
  about: z.array(text),
};

export const exhibitSchema = z.discriminatedUnion("type", [
  z.strictObject({
    ...everyExhibit,
    type: z.literal("screen"),
    /** What a screen is based on follows from its files: see `basisOf`. */
    media: z.array(text).min(1),
  }),
  z.strictObject({
    ...everyExhibit,
    type: z.enum([...EXHIBIT_TYPES, ...SIGNATURE_TYPES]).exclude(["screen"]),
    basis: z.enum(BASES),
    media: z.array(text).min(1).optional(),
    /** Takes more ground than others of its type. */
    large: z.boolean().optional(),
  }),
]);

/**
 * A place inside a district, for somebody who arrives from the plaza: metres to the right of the
 * centre, and metres further on.
 */
const spot = z.strictObject({ across: z.number(), along: z.number() });
const size = z.strictObject({ width: metres, depth: metres });

const inside = { id: word, name: text, exhibits: z.array(exhibitSchema) };

export const roomSchema = z.discriminatedUnion("type", [
  z.strictObject({
    ...inside,
    type: z.enum(["reception", "exhibition"]),
    exhibits: inside.exhibits.min(1, "a room needs an exhibit"),
  }),
  /** A room for looking out. It needs no exhibit. */
  z.strictObject({ ...inside, type: z.literal("view") }),
  /** In the open, beside the building, and reached from the ground floor. */
  z.strictObject({
    ...inside,
    type: z.literal("outdoor"),
    exhibits: inside.exhibits.min(1, "a room needs an exhibit"),
    position: spot,
    size,
  }),
]);

/** Its number is its place in the list: the first one is the ground floor, 0. */
export const floorSchema = z.strictObject({ title: text, rooms: z.array(roomSchema).min(1) });

export const robotSchema = z.strictObject({
  name: text,
  /** The colour of its parts that glow and of its name in the subtitles. */
  accent: z.string().regex(/^#[0-9a-f]{6}$/, "write a colour like #2864f5"),
  /** For the voice of the browser. 1 is normal: a higher pitch sounds smaller, a higher rate faster. */
  voice: z.strictObject({
    pitch: z.number().min(0.6).max(1.5),
    rate: z.number().min(0.9).max(1.15),
  }),
});

export const buildingSchema = z.strictObject({
  id: buildingId,
  name: text,
  position: spot,
  /** Where the entrance looks. `back` is toward the plaza, `onward` is away from it. */
  faces: z.enum(["back", "onward", "left", "right"]),
  /** `width` is the side with the entrance. */
  size,
  /** Where the stairs and elevators are, for somebody who comes in. It decides the plan of every floor. */
  core: z.enum(["back-left", "back-right", "left", "right"]),
  stairs: z.int().min(1),
  elevators: z.int().min(1),
  /** How it looks from outside. It changes no wall and no way. */
  facade: z.strictObject({
    style: z.enum(["plain", "fins", "shades", "modules"]),
    /** Only for the skyline: nobody can go there. */
    crown: z.enum(["ring", "blades", "steps", "terrace"]).optional(),
  }),
  /**
   * A building with windows from the floor to the ceiling, a portal, wood, stone and lamps in its rooms, and planting
   * around it. Its plan and all its ways are the same as without it.
   */
  finish: z.literal("crafted").optional(),
  robot: robotSchema,
  floors: z.array(floorSchema).min(2, "a building needs an upper floor"),
  /** The projects whose main exhibition is here. */
  home: z.array(text),
  /** Where the robot sends visitors for what is explained elsewhere. */
  seeAlso: z.array(buildingId),
  /** What the robot suggests at the exit. */
  next: z.array(buildingId).min(1),
  /** Visitors can go in. Only when it is filled and all its lines are written. */
  open: z.boolean(),
});

export const districtSchema = z.strictObject({
  id: z.enum(DISTRICT_IDS),
  name: text,
  /** Metres from the middle of the plaza: x to the east, y to the north. */
  position: z.tuple([z.number(), z.number()]),
  landmark: buildingId,
  /** The square in its middle. The plaza has none: it is one. */
  square: size.optional(),
});

export const citySchema = z.strictObject({
  /** The visitor cannot go further than this. */
  radius: z.number().positive(),
  plaza: z.strictObject({ radius: metres }),
  /** A round street that joins the districts. `radius` is to its middle. */
  ring: z.strictObject({ radius: z.number().positive(), width: metres }),
  /** The streets from the plaza to the squares. */
  avenue: z.strictObject({ width: metres }),
  floorHeight: z.strictObject({ ground: metres, upper: metres }),
});

export type DistrictId = (typeof DISTRICT_IDS)[number];
export type BuildingId = (typeof BUILDING_IDS)[number];
export type Basis = (typeof BASES)[number];
export type Exhibit = z.infer<typeof exhibitSchema>;
export type ExhibitType = Exhibit["type"];
export type Room = z.infer<typeof roomSchema>;
export type Floor = z.infer<typeof floorSchema>;
export type Building = z.infer<typeof buildingSchema>;
export type District = z.infer<typeof districtSchema>;
export type City = z.infer<typeof citySchema>;
