import { STEP } from "../loop.ts";

/** How fast somebody goes on foot: they walk, they run, or they rush. */
export type Gear = 0 | 1 | 2;

/** A shorter press of Shift is a tap: what it chose stays. After a longer one they walk again. In seconds. */
const TAP = 0.3;
/** So soon after a longer press the next one is the second click, and not the first one again. */
const AGAIN = 0.4;
/** Who stands still for so long begins with a walk again. */
const RESTS = 0.3;

/**
 * Shift as the visitor knows it: held down, they run. Clicked once they run without holding it, clicked again they rush,
 * and the third click lets them walk. A finger that pushes the stick far runs too, and never changes what was clicked.
 */
export function createGear() {
  let chosen: Gear = 0;
  /** Seconds since Shift went down, or null while it is up. */
  let down: number | null = null;
  let sinceHeld = Infinity;
  let still = 0;
  /** A finger, and not Shift, let them run a moment ago. */
  let pushed = false;

  return {
    /** `pressed` is true once for each press, and `runs` for as long as somebody asks for a run. */
    step({ pressed, runs, moves }: { pressed: boolean; runs: boolean; moves: boolean }): Gear {
      sinceHeld += STEP;
      if (pressed) {
        // Who runs already, by whatever they did, gets faster.
        const now = chosen === 0 && pushed ? 1 : chosen;
        chosen = sinceHeld < AGAIN ? 2 : (((now + 1) % 3) as Gear);
        sinceHeld = Infinity;
        // A very short press, or a button on the screen, is up again already.
        down = runs && !pushed ? 0 : null;
      } else if (down !== null && runs) down += STEP;
      else if (down !== null) {
        if (down >= TAP) [chosen, sinceHeld] = [0, 0];
        down = null;
      }
      pushed = runs && down === null;
      still = moves ? 0 : still + STEP;
      // Who holds Shift before they set off wants to run at once.
      if (still > RESTS && down === null) chosen = 0;
      return runs && down === null && chosen === 0 ? 1 : chosen;
    },
    reset() {
      [chosen, down, sinceHeld, still, pushed] = [0, null, Infinity, 0, false];
    },
  };
}
