import { STEP } from "../loop.ts";
import { clamp } from "../space.ts";

/**
 * Seconds that a full store lasts, and that it needs to fill again: by itself, and while the car drifts. The owner wanted
 * it long: one store carries a car over the whole road to the sea.
 */
export const BOOST = { lasts: 8, fills: 12, drifting: 3.4 };
/** With less than this it does not start. */
const LEAST = 0.12;

/** Extra speed for a short time. Drifting fills it faster, so who drives well has more of it. */
export function createBoost() {
  let left = 1;
  let on = false;
  /** It ran empty. It starts again only after the key was let go, so it never flickers. */
  let spent = false;
  return {
    /** From 0, empty, to 1, full. */
    get left() {
      return left;
    },
    get on() {
      return on;
    },
    step(wants: boolean, drifts: boolean) {
      if (!wants) spent = false;
      on = wants && !spent && (on || left >= LEAST);
      const by = on ? -1 / BOOST.lasts : 1 / (drifts ? BOOST.drifting : BOOST.fills);
      left = clamp(left + by * STEP, 0, 1);
      if (left > 0) return;
      on = false;
      spent = true;
    },
    /** Off, and full again. */
    reset() {
      left = 1;
      on = spent = false;
    },
  };
}
