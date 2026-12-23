import { STEP } from "../loop.ts";
import { clamp, groundDistance, mixAngle, mixVec, soft, type Vec3 } from "../space.ts";
import type { Intent, Player } from "./player.ts";

/** A free place to sit, in the world. */
export type Chair = {
  /** Where the feet are while somebody sits, and where they stand before that. */
  at: Vec3;
  front: Vec3;
  heading: number;
  /** Nobody else sits down here until the visitor leaves. */
  take(): void;
  leave(): void;
};

/** From so near somebody can sit down, in metres from the place before the seat. */
export const CHAIR_REACH = 1.45;
/** Metres per second on the last steps to the seat, and the least seconds to turn around before it. */
const COMES = { pace: 2.6, least: 0.34 };
/** Seconds to sit down and to get up. Getting up is quick: nobody waits for their own legs. */
export const RESTS = { sitDown: 0.95, getUp: 0.62 };

type State = "comes" | "sitDown" | "sit" | "getUp";

/** The visitor on a chair, a sofa or a bench. Any wish to walk gets them up again. */
export function createRest(player: Player) {
  let chair: Chair | null = null;
  let state: State = "comes";
  let from = { at: { x: 0, y: 0, z: 0 }, heading: 0 };
  let [since, lasts] = [0, 0];
  /** How far they are on the seat, from 0 to 1. */
  let part = 0;

  function become(next: State, seconds = 0) {
    state = next;
    since = 0;
    lasts = seconds;
  }
  function leave() {
    chair?.leave();
    chair = null;
  }
  function up() {
    if (state === "sit" || state === "sitDown") become("getUp", RESTS.getUp);
  }

  return {
    get holds() {
      return chair !== null;
    },
    get state() {
      return chair && state;
    },
    down(next: Chair) {
      if (chair) return;
      chair = next;
      chair.take();
      const { at, heading } = player.view();
      from = { at, heading };
      part = 0;
      become("comes", Math.max(COMES.least, groundDistance(at, next.front) / COMES.pace));
    },
    up,
    /** Something else moves the visitor now. */
    drop: leave,

    step({ move, jump }: Intent) {
      if (!chair) return;
      since += STEP;
      const wants = jump || Math.hypot(move.x, move.y) > 0.3;
      if (state === "comes") {
        if (wants) {
          leave();
          return player.stand();
        }
        const over = soft(since / lasts);
        const at = mixVec(from.at, chair.front, over);
        const walks = groundDistance(from.at, chair.front) > 0.3 && since < lasts * 0.8;
        player.sit(
          { at, heading: mixAngle(from.heading, chair.heading, over) },
          walks ? "walk" : null,
        );
        if (since >= lasts) become("sitDown", RESTS.sitDown);
        return;
      }
      if (wants) up();
      const by = state === "getUp" ? -1 / RESTS.getUp : state === "sitDown" ? 1 / RESTS.sitDown : 0;
      part = clamp(part + by * STEP, 0, 1);
      if (state === "sitDown" && since >= lasts) become("sit");
      // They are on the seat before the movement ends, and leave it after it began.
      const at = mixVec(chair.front, chair.at, soft(part * 1.4));
      player.sit({ at, heading: chair.heading }, state);
      if (state === "getUp" && part === 0) {
        leave();
        player.stand();
      }
    },
  };
}
