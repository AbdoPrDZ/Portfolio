import type { DistrictId } from "../schema.ts";
import type { Point } from "../plan.ts";

/** A hill in a field. Up to `top` metres from its middle it is flat, and it ends at `foot`. */
export type Hill = { at: Point; top: number; foot: number; high: number };

/** The shape of the ground: metres above the plaza, and places on the map with x to the east and y to the north. */
export const land = {
  /** Each district stands on its own plateau. */
  plateaus: { p: 0, a: 4, b: 3, c: 7, d: 2, e: -2, f: 5.5 } as Record<DistrictId, number>,
  /** So much of the way up is done where a street crosses the ring road. The rest follows behind it. */
  atRing: 0.8,
  /** Only in the fields: streets and buildings push them away. */
  hills: [
    { at: [182, 106], top: 9, foot: 46, high: 9 },
    { at: [-184, 100], top: 14, foot: 50, high: 10 },
    { at: [-178, -112], top: 0, foot: 46, high: 9 },
    { at: [184, -104], top: 12, foot: 48, high: 7 },
    { at: [6, -218], top: 0, foot: 44, high: 11 },
    { at: [-34, -196], top: 0, foot: 30, high: 5 },
    { at: [78, 46], top: 6, foot: 26, high: 4 },
    { at: [-80, 44], top: 0, foot: 26, high: 5 },
    { at: [-76, -46], top: 5, foot: 26, high: 4 },
    { at: [78, -44], top: 0, foot: 25, high: 4.5 },
  ] as Hill[],
  /** North of the plaza: the visitor sees it behind the fountain when they come out of the pavilion. */
  lake: {
    at: [0, 190] as Point,
    /** Half its width and half its length. */
    wide: 37,
    long: 21,
    level: 4,
    /** The deepest place, under the water. */
    deep: 2.6,
  },
  /** Behind the lake. The water comes out between its rocks and falls from `lip`. */
  mountain: { at: [0, 250] as Point, foot: 58, high: 33 },
  fall: {
    /** Where the water leaves the rock, and where it meets the lake. */
    lip: [0, 218] as Point,
    end: [0, 213.6] as Point,
    wide: 7,
    high: 14,
    /** The stream above the fall comes from here. */
    spring: [0, 231] as Point,
  },
  /** The place to look at the lake, and the path that leads to it from the ring road. */
  lookout: { at: [0, 160] as Point, radius: 7, high: 5, path: 4 },
  /** The mountains around the city, behind the hedge: how high they are at some angles on the map, in degrees. */
  range: [
    [0, 26],
    [30, 44],
    [62, 62],
    [90, 66],
    [122, 74],
    [155, 50],
    [185, 34],
    [215, 14],
    [240, 7],
    [270, 6],
    [300, 6],
    [325, 9],
  ] as [angle: number, high: number][],
};
