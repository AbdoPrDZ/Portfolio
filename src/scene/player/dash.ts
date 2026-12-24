import { Quaternion, Vector3, type Object3D } from "three";
import { PEOPLE } from "@/sim/people";
import { clamp, direction, ease, mix, type Vec3 } from "@/sim/space";
import type { Limbs } from "./limbs";

// What the visitor does at speeds that no clip knows. At the third speed their arms fly behind them. In a bend at speed
// they drift: they lean far into it, slide on the outer foot, and their inner hand nearly touches the ground. It only
// looks different: how they go around a bend is a matter of the simulation.

/** At the third speed: where the hands are, in metres of the figure to the side, up and ahead, and how far they lean. */
const ARROW = { hand: [0.36, 0.98, -0.66], lean: 0.2, head: 0.75, soft: 5 } as const;
/**
 * In a drift: how far the body leans into the bend and over the knees, in radians, and how far the hips go down and to
 * the inner side, in metres.
 */
const DRIFT = { lean: 0.5, back: 0.3, over: 0.34, down: 0.3, inside: 0.06, looks: 0.5 };
/** The feet and the hands in a drift: to the outer side, up over where they stand, and ahead. */
const SPOTS = {
  outer: [0.72, 0, 0.16],
  inner: [-0.06, 0, -0.2],
  low: [-0.66, 0.17, 0.2],
  high: [0.56, 1.26, -0.42],
} as const;
/** How quickly they go into it and come out of it. */
const SOFT = { down: 13, up: 7 };

const UP = new Vector3(0, 1, 0);

export function createDash(
  figure: Object3D,
  { hips, spine, neck, head, legs, arms, ...limbs }: Limbs,
) {
  const { turn, shift, lead, face } = limbs;
  let arrow = 0;
  /** From -1, deep in a bend to the right, to 1 in one to the left. */
  let bend = 0;

  /** The back, and against it the head, which stays level. */
  function bows(axis: Vector3, angle: number, level: number) {
    for (const bone of spine) turn(bone, axis, angle / spine.length);
    for (const bone of [neck, head]) turn(bone, axis, (-angle * level) / 2);
  }

  return {
    /** How deep they are in a drift, from 0 to 1. */
    get deep() {
      return Math.abs(bend);
    },
    /**
     * After the clip and what the body feels. `flash` is how much of the third speed they have, and `drift` how hard
     * they go around a bend: more than 0 is to the left.
     */
    frame(
      place: Object3D,
      doing: { flash: number; drift: number; heading: number; ground: Vec3 | null },
      seconds: number,
    ) {
      const { flash, drift, heading, ground } = doing;
      arrow = mix(arrow, flash, ease(ARROW.soft, seconds));
      const deeper = Math.abs(drift) > Math.abs(bend) && drift * bend >= 0;
      bend = mix(bend, drift, ease(deeper ? SOFT.down : SOFT.up, seconds));
      if (arrow < 0.004) arrow = 0;
      if (Math.abs(bend) < 0.004) bend = 0;
      if (arrow === 0 && bend === 0) return;

      const deep = Math.abs(bend);
      const inner = bend > 0 ? 1 : -1;
      const [front, side] = [direction(heading), direction(heading + Math.PI / 2)];
      const ahead = new Vector3(front.x, 0, front.z);
      const left = new Vector3(side.x, 0, side.z);
      // They lean from their feet: the top goes to the inner side.
      figure.rotation.z -= bend * DRIFT.lean;
      figure.rotation.x += arrow * (1 - deep) * ARROW.lean;
      figure.updateWorldMatrix(true, true);
      const base = place.getWorldPosition(new Vector3());
      const rise = (x: number, z: number) =>
        ground && ground.y > 0.6 ? -(ground.x * x + ground.z * z) / ground.y : 0;
      /** A place in metres of the figure: to the left, up and ahead. */
      const spot = (aside: number, high: number, along: number) => {
        const at = left.clone().multiplyScalar(aside * PEOPLE);
        at.addScaledVector(ahead, along * PEOPLE);
        return at.set(base.x + at.x, base.y + high * PEOPLE + rise(at.x, at.z), base.z + at.z);
      };

      const straight = arrow * (1 - deep);
      if (straight > 0.01) {
        const [out, high, along] = ARROW.hand;
        // The head looks ahead, however far they lean.
        for (const bone of [neck, head])
          turn(bone, left, (-ARROW.lean * ARROW.head * straight) / 2);
        const back = ahead.clone().negate();
        for (const [arm, to] of [
          [arms.L, 1],
          [arms.R, -1],
        ] as const)
          lead(
            arm,
            spot(out * to, high, along),
            back.clone().addScaledVector(left, to * 0.6),
            straight,
          );
      }
      if (deep === 0) return;

      const [near, far] = inner > 0 ? [legs.L, legs.R] : [legs.R, legs.L];
      const [low, high] = inner > 0 ? [arms.L, arms.R] : [arms.R, arms.L];
      const soles = [far, near].map(({ end }) => end.getWorldQuaternion(new Quaternion()));
      const middle = hips.getWorldPosition(new Vector3());
      middle.y -= DRIFT.down * PEOPLE * deep;
      middle.addScaledVector(left, inner * DRIFT.inside * PEOPLE * deep);
      shift(hips, middle);
      bows(ahead, -bend * DRIFT.back, 1.5);
      bows(left, deep * DRIFT.over, 0.8);
      // Their eyes are already where the bend ends.
      for (const bone of [neck, head]) turn(bone, UP, (bend * DRIFT.looks) / 2);

      const outward = left.clone().multiplyScalar(-inner);
      const at = ([out, up, along]: readonly [number, number, number], ankle = 0) =>
        spot(-inner * out, up + ankle, along);
      const knees = ahead.clone().addScaledVector(outward, 0.35);
      lead(far, at(SPOTS.outer, 0.1), knees, deep);
      lead(near, at(SPOTS.inner, 0.12), ahead.clone().addScaledVector(outward, -0.7), deep);
      // The outer sole is flat on the ground and slides.
      const flat = clamp(deep * 1.4, 0, 1);
      const level = new Quaternion().setFromAxisAngle(ahead, bend * DRIFT.lean * flat);
      face(far.end, soles[0]!.premultiply(level));
      face(near.end, soles[1]!);
      const back = ahead.clone().negate();
      lead(low, at(SPOTS.low), back.clone().addScaledVector(outward, -0.5), deep);
      lead(high, at(SPOTS.high), back.clone().addScaledVector(UP, -0.5), deep);
    },
  };
}
