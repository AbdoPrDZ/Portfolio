import type { Paved } from "../kit/land.ts";

/**
 * The plaza, from the inside to the outside, in metres from its middle. The last ring ends where the streets
 * begin. Between two streets the ring `beds` is planted, except before a building of the plaza itself.
 */
export const plaza = {
  /**
   * The fountain in the middle, with the landmark of the city on it. Its wall ends at `radius`. The water stands
   * at `level`, and falls into it from a bowl on a foot. Jets fly from the wall to the bowl and back. A step on
   * each side of the wall, `step` wide, lets people walk in and out.
   */
  fountain: {
    radius: 8.2,
    step: 0.42,
    wall: 0.55,
    rim: 0.52,
    level: 0.42,
    bowl: { radius: 3.6, foot: 1.7, rim: 1.74, level: 1.75 },
    jets: { outer: 18, inner: 9 },
  },
  rings: [
    { to: 11, of: "light" },
    { to: 11.5, of: "dark" },
    { to: 19.5, of: "stone" },
    { to: 20, of: "dark" },
    { to: 27, of: "light" },
    { to: 34, of: "beds" },
    { to: 34.5, of: "dark" },
    { to: 45, of: "stone" },
  ] as { to: number; of: Paved | "beds" }[],
  /** From here on a line on the ground leads to each street. */
  guides: 20,
  /** Free of plants on both sides of the way to a street. */
  gap: 8,
  trees: 30.6,
  bushes: 28.4,
  benches: 25.4,
  signs: 40,
};
