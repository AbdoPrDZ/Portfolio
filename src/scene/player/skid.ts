import { Quaternion, Vector3, type Object3D } from "three";
import { PEOPLE } from "@/sim/people";
import { ease, mix, type Vec3 } from "@/sim/space";
import { finder, reach, turnBy, type Memory } from "./bones";

// How the visitor stops from the second speed. They turn to the side, go down deep with one leg far ahead and a hand near
// the ground, look where they slide, and come up again while they get slower. It only looks different: how far they slide
// is a matter of the simulation.

/** How far the body turns away from where it goes, in radians: its right side goes first. */
const TURN = 1.12;
/** In metres of the figure: how far the hips go down and stay behind, and where the feet stand before and behind them. */
const HIPS = { down: 0.37, behind: 0.16 };
const FEET = { ahead: 0.56, behind: 0.3, out: 0.1 };
/** The back leans away from where they go, and over the knees. In radians, shared by three parts of it. */
const BACK = { away: 0.34, over: 0.52 };
/** How quickly they go down and come up again. */
const SOFT = { down: 17, up: 6.5 };

const UP = new Vector3(0, 1, 0);
const [by, other] = [new Quaternion(), new Quaternion()];

export function createSkid(figure: Object3D, memory: Memory) {
  const find = finder(figure);
  const hips = find("hips");
  const spine = ["spine001", "spine002", "spine003"].map(find);
  const [neck, head] = [find("neck"), find("head")];
  const leg = (side: "L" | "R") => ({
    upper: find(`thigh${side}`),
    lower: find(`shin${side}`),
    end: find(`foot${side}`),
  });
  const arm = (side: "L" | "R") => ({
    upper: find(`upper_arm${side}`),
    lower: find(`forearm${side}`),
    end: find(`hand${side}`),
  });
  const [first, last] = [leg("R"), leg("L")];
  const [front, rear] = [arm("R"), arm("L")];
  const goes = new Vector3(0, 0, 1);
  let deep = 0;

  function turn(bone: Object3D, axis: Vector3, angle: number) {
    memory.keep(bone);
    turnBy(bone, by.setFromAxisAngle(axis, angle));
  }
  /** Leads an arm or a leg to a place, as far as they are down. */
  function lead(limb: ReturnType<typeof leg>, goal: Vector3, outward: Vector3) {
    for (const bone of Object.values(limb)) memory.keep(bone);
    const from = limb.end.getWorldPosition(new Vector3());
    reach(limb.upper, limb.lower, limb.end, from.lerp(goal, deep), outward);
  }

  return {
    /** How deep they are in the slide, from 0 to 1. */
    get deep() {
      return deep;
    },
    /** After everything else that moves the body. `ground` is the direction in which the ground looks. */
    frame(
      place: Object3D,
      { slides, velocity, ground }: { slides: boolean; velocity: Vec3; ground: Vec3 | null },
      seconds: number,
    ) {
      deep = mix(deep, Number(slides), ease(slides ? SOFT.down : SOFT.up, seconds));
      if (!slides && deep < 0.004) deep = 0;
      if (deep === 0) return;
      if (slides && Math.hypot(velocity.x, velocity.z) > 0.5)
        goes.set(velocity.x, 0, velocity.z).normalize();

      figure.rotation.y += TURN * deep;
      figure.updateWorldMatrix(true, true);
      const base = place.getWorldPosition(new Vector3());
      const [ankles, soles] = [first, last].reduce(
        ([heights, turns], { end }) => [
          [...heights, end.getWorldPosition(new Vector3()).y - base.y],
          [...turns, end.getWorldQuaternion(new Quaternion())],
        ],
        [[], []] as [number[], Quaternion[]],
      );
      // Where the chest looks now, and how high the ground is at a place beside the middle.
      const faces = goes.clone().applyAxisAngle(UP, TURN * deep);
      const rise = (x: number, z: number) =>
        ground && ground.y > 0.6 ? -(ground.x * x + ground.z * z) / ground.y : 0;
      const spot = (ahead: number, out: number, high: number) => {
        const at = goes.clone().multiplyScalar(ahead * PEOPLE);
        at.addScaledVector(faces, out * PEOPLE);
        return at.set(base.x + at.x, base.y + high + rise(at.x, at.z), base.z + at.z);
      };

      memory.keep(hips);
      const low = hips.getWorldPosition(new Vector3());
      low.y -= HIPS.down * PEOPLE * deep;
      low.addScaledVector(goes, -HIPS.behind * PEOPLE * deep);
      hips.position.copy(hips.parent!.worldToLocal(low));
      hips.updateWorldMatrix(false, true);

      const away = new Vector3().crossVectors(UP, goes).negate();
      const over = new Vector3().crossVectors(UP, faces);
      for (const bone of spine) {
        turn(bone, away, (BACK.away / spine.length) * deep);
        turn(bone, over, (BACK.over / spine.length) * deep);
      }
      // The head stays upright and looks where they slide.
      for (const [bone, part] of [
        [neck, 0.42],
        [head, 0.42],
      ] as const) {
        turn(bone, over, -BACK.over * part * deep);
        turn(bone, away, -BACK.away * part * deep);
        turn(bone, UP, -TURN * part * deep);
      }

      const knees = faces.clone().addScaledVector(goes, 0.25);
      lead(first, spot(FEET.ahead, FEET.out, ankles[0]!), knees);
      lead(last, spot(-FEET.behind, FEET.out, ankles[1]!), faces);
      // The soles stay on the ground.
      for (const [i, { end }] of [first, last].entries()) {
        end.getWorldQuaternion(other).invert();
        turnBy(end, by.copy(soles[i]!).multiply(other));
      }
      const elbows = faces.clone().negate();
      lead(rear, spot(-0.52, 0.42, 0.16), elbows);
      lead(front, spot(0.46, 0.34, 0.86), elbows.clone().addScaledVector(UP, -0.4));
    },
  };
}
