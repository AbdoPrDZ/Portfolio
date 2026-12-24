import { STEP } from "../loop.ts";

/** How fast somebody goes: on foot they walk, run, rush, or go even faster. */
export type Gear = 0 | 1 | 2 | 3;
/** A car and a drone go as usual, fast, or as fast as they can. */
export type Stage = Exclude<Gear, 3>;

/** A shorter press of Shift is a tap: what it chose stays. After a longer one they are slow again. In seconds. */
const TAP = 0.3;
/** So soon after a longer press the next one is the second click, and not the first one again. */
const AGAIN = 0.4;
/** Who stands still for so long begins slowly again. */
const RESTS = 0.3;

const least = (a: Gear, b: Gear): Gear => (a < b ? a : b);

/**
 * Shift as the visitor knows it, on foot, in a car and with a drone: held down, they are faster. Clicked once they stay
 * faster without holding it, each further click is one speed more, and after the last one they are slow again. A finger
 * that pushes the stick far is faster too, and never changes what was clicked.
 */
export function createGear() {
  let chosen: Gear = 0;
  /** Seconds since Shift went down, or null while it is up. */
  let down: number | null = null;
  let sinceHeld = Infinity;
  let still = 0;
  /** A finger, and not Shift, made them faster a moment ago. */
  let pushed = false;

  return {
    /**
     * `pressed` is true once for each press, and `runs` for as long as somebody asks to be faster. `most` is the last
     * speed at this place.
     */
    step(
      { pressed, runs, moves }: { pressed: boolean; runs: boolean; moves: boolean },
      most: Gear,
    ): Gear {
      sinceHeld += STEP;
      if (pressed) {
        // Who is faster already, by whatever they did, gets faster still.
        const now = least(chosen === 0 && pushed ? 1 : chosen, most);
        chosen = sinceHeld < AGAIN ? least(2, most) : now === most ? 0 : ((now + 1) as Gear);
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
      // Who holds Shift before they set off wants to be fast at once.
      if (still > RESTS && down === null) chosen = 0;
      return least(runs && down === null && chosen === 0 ? 1 : chosen, most);
    },
    reset() {
      [chosen, down, sinceHeld, still, pushed] = [0, null, Infinity, 0, false];
    },
  };
}
