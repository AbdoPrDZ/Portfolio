/** Length of one simulation step, in seconds. */
export const STEP = 1 / 60;

/** After a pause, for example in a hidden browser tab, at most this much time is caught up. */
const LONGEST_FRAME = 0.1;

export type Loop = {
  /**
   * Runs the steps that fit in the time that has passed. The answer says how far the picture is between
   * the last two steps, from 0 to 1.
   */
  advance(seconds: number): number;
  paused: boolean;
};

/** Calls `step` at a fixed rate, whatever the frame rate, so the simulation always gives the same result. */
export function createLoop(step: () => void): Loop {
  let waiting = 0;
  return {
    paused: false,
    advance(seconds) {
      if (!this.paused) waiting += Math.min(Math.max(seconds, 0), LONGEST_FRAME);
      // A little less than a step counts as one: 1/120 twice must not leave a rounding error behind.
      while (waiting >= STEP - 1e-9) {
        step();
        waiting = Math.max(0, waiting - STEP);
      }
      return waiting / STEP;
    },
  };
}

/** A value of the last two steps, to draw something smoothly between them. */
export type Moving<T> = { before: T; now: T };
