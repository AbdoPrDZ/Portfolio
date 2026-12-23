import { ease } from "../space.ts";
import { ownSpot } from "./spot.ts";
import { sunAt, type Spot, type Sun } from "./sun.ts";

const HOUR = 3_600_000;

export type Clock = ReturnType<typeof createClock>;

/** The time in the city: that of the visitor, or one that they chose. */
export function createClock({
  now = Date.now,
  spot = ownSpot(),
}: { now?: () => number; spot?: Spot } = {}) {
  /** The hour of the day that the visitor chose, from 0 to 24. */
  let chosen: number | null = null;
  /** What is shown now: on the way from one time to another. */
  let shown: number | null = null;

  const midnight = () => new Date(now()).setHours(0, 0, 0, 0);
  const own = () => (now() - midnight()) / HOUR;

  return {
    spot,
    get chosen() {
      return chosen;
    },
    /** The visitor's own hour. */
    get own() {
      return own();
    },
    /** The hour at which the sun is highest today. It is seldom twelve. */
    get noon() {
      const start = midnight();
      let best = { hour: 12, height: -9 };
      for (let i = 0; i < 24 * 12; i++) {
        const { height } = sunAt(start + (i / 12) * HOUR, spot);
        if (height > best.height) best = { hour: i / 12, height };
      }
      return best.hour;
    },
    /** The hour that the city has now. */
    get hour() {
      return shown ?? own();
    },
    /** An hour of the day, or nothing for the visitor's own time. */
    choose(hour: number | null, atOnce = false) {
      const from = shown ?? own();
      chosen = hour === null ? null : ((hour % 24) + 24) % 24;
      shown = atOnce ? chosen : from;
    },
    /** Lets the sun travel to the chosen time. */
    frame(seconds: number) {
      if (shown === null) return;
      const goal = chosen ?? own();
      shown += (goal - shown) * ease(4, seconds);
      if (Math.abs(goal - shown) < 0.004) shown = chosen;
    },
    get sun(): Sun {
      return sunAt(shown === null ? now() : midnight() + shown * HOUR, spot);
    },
    /** The hours of today at which the sun is as high as this, before and after noon. None in a polar night. */
    hoursAt(height: number): [number, number] | null {
      const start = midnight();
      const heights = Array.from(
        { length: 24 * 12 + 1 },
        (_, i) => sunAt(start + (i / 12) * HOUR, spot).height,
      );
      const up = heights.findIndex((one, i) => one >= height && (heights[i - 1] ?? 9) < height);
      const down = heights.findLastIndex(
        (one, i) => one >= height && (heights[i + 1] ?? 9) < height,
      );
      return up < 0 || down < 0 ? null : [up / 12, down / 12];
    },
  };
}
