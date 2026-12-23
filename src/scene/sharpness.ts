/**
 * Points of the picture for each point of the screen, as parts of the sharpest one. There are only a few steps,
 * because every change stops the picture for a moment. Less than the last one would look like fog.
 */
const LEVELS = [1, 0.8, 0.64];
/** With fewer pictures than this for each second the movement is not smooth. */
const SMOOTH = 50;
/** Seconds: how long it must be slow, how long it waits before a sharper try, and the longest wait after failures. */
const TIMES = { slow: 1.4, tries: 25, longest: 400 };
/** If a coarser picture is not faster by this part, the graphics card is not the reason. */
const HELPS = 0.08;
/** A picture that took longer is a pause: something was loaded, or the window was hidden. */
const PAUSE = 0.12;

/**
 * Keeps the movement smooth. If the graphics card is too slow for the size of the screen, the picture gets fewer
 * points, and more again when there is time. The words on top of it always stay sharp.
 */
export function createSharpness(most: number) {
  let level = 0;
  let times: number[] = [];
  let looked = 0;
  /** Seconds since the last change, and how long it waits until it tries a sharper picture. */
  let [since, patience] = [0, TIMES.tries];
  /** How long a picture took when it was still sharp. */
  let before: number | null = null;
  let isTry = false;

  function change(to: number) {
    level = to;
    since = 0;
  }

  /** `took` is the usual time of a picture. */
  function decide(took: number) {
    if (took <= 1 / SMOOTH) {
      before = null;
      if (isTry && since > TIMES.slow) isTry = false;
      if (level === 0 || since < patience) return;
      isTry = true;
      change(level - 1);
      return;
    }
    if (isTry) {
      // It was too much. The next try comes later.
      isTry = false;
      patience = Math.min(TIMES.longest, patience * 2);
      change(level + 1);
      return;
    }
    if (since < 0) return;
    if (level < LEVELS.length - 1) {
      // A screen shows a picture only at fixed times: one step can change nothing, and the next one all.
      before ??= took;
      change(level + 1);
    } else if (before && took > before * (1 - HELPS)) {
      // Something else is slow. Then at least the picture is sharp.
      before = null;
      patience = Math.min(TIMES.longest, patience * 2);
      change(0);
      since = -patience;
    }
  }

  return {
    get now() {
      return most * LEVELS[level]!;
    },
    /** After every picture. The answer is how sharp the next one is. */
    frame(seconds: number) {
      if (seconds <= PAUSE) {
        times.push(seconds);
        looked += seconds;
        since += seconds;
      }
      if (looked >= TIMES.slow) {
        // Without the few that took longest: they belong to what was loaded.
        const usual = times.sort((a, b) => a - b).slice(0, Math.ceil(times.length * 0.85));
        decide(usual.reduce((sum, time) => sum + time, 0) / usual.length);
        times = [];
        looked = 0;
      }
      return most * LEVELS[level]!;
    },
  };
}
