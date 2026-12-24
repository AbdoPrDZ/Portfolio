import { Vector3, type Object3D } from "three";
import { clamp, direction, mix, soft } from "@/sim/space";
import { PEOPLE } from "@/sim/people";
import type { Limbs } from "./limbs";

// The third jump is a somersault. They roll up in the air, turn once around their hips, and open again before they land.

/** Seconds for the whole turn, and how much faster it ends when the ground comes earlier. */
const TURNS = { lasts: 0.66, hurries: 3 };
/** Parts of that time in which they roll up, and in which they open again. */
const ROLLS = { up: 0.24, open: 0.3 };
/** The height of the hips over the feet, in metres of the figure. */
const HIPS = 1;
/** How far the back bends, in radians, and where the feet and the hands are: to the side, up and ahead of the hips. */
const BALL = { back: 1.15, foot: [0.1, -0.34, 0.2], hand: [0.17, -0.12, 0.42] } as const;

export function createFlip(
  figure: Object3D,
  { spine, neck, head, legs, arms, hips, ...limbs }: Limbs,
) {
  const { turn, lead } = limbs;
  /** Seconds since it began, or null. */
  let since: number | null = null;
  let was = false;

  return {
    /** How much of the turn is done, from 0 to 1. Null when they do not turn. */
    get part() {
      return since === null ? null : clamp(since / TURNS.lasts, 0, 1);
    },
    /** After everything else. */
    frame(
      place: Object3D,
      { flips, heading, isCalm }: { flips: boolean; heading: number; isCalm: boolean },
      seconds: number,
    ) {
      if (flips && !was) since = 0;
      else if (since !== null) since += seconds * (flips ? 1 : TURNS.hurries);
      was = flips;
      if (since !== null && since >= TURNS.lasts) since = null;
      if (since === null || isCalm) {
        figure.position.set(0, 0, 0);
        return;
      }
      const part = since / TURNS.lasts;
      const angle = mix(part, soft(part), 0.6) * Math.PI * 2;
      const ball = soft(part / ROLLS.up) * soft((1 - part) / ROLLS.open);
      // Around the hips, and not around the feet.
      figure.rotation.x += angle;
      figure.position.set(0, HIPS * (1 - Math.cos(angle)), -HIPS * Math.sin(angle));
      place.updateWorldMatrix(true, true);

      const [front, side] = [direction(heading), direction(heading + Math.PI / 2)];
      const left = new Vector3(side.x, 0, side.z);
      const ahead = new Vector3(front.x, 0, front.z).applyAxisAngle(left, angle);
      const up = new Vector3().crossVectors(ahead, left);
      const middle = hips.getWorldPosition(new Vector3());
      const spot = ([out, high, along]: readonly [number, number, number], to: number) =>
        middle
          .clone()
          .addScaledVector(left, out * to * PEOPLE)
          .addScaledVector(up, high * PEOPLE)
          .addScaledVector(ahead, along * PEOPLE);
      for (const bone of spine) turn(bone, left, (BALL.back / spine.length) * ball);
      for (const bone of [neck, head]) turn(bone, left, 0.32 * ball);
      const knees = ahead.clone().addScaledVector(up, 0.8);
      for (const [to, leg, arm] of [
        [1, legs.L, arms.L],
        [-1, legs.R, arms.R],
      ] as const) {
        lead(leg, spot(BALL.foot, to), knees, ball);
        const elbows = left.clone().multiplyScalar(to).addScaledVector(ahead, -0.3);
        lead(arm, spot(BALL.hand, to), elbows, ball);
      }
    },
  };
}
