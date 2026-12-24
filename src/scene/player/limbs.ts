import { Quaternion, Vector3, type Object3D } from "three";
import { finder, reach, turnBy, type Memory } from "./bones";

const by = new Quaternion();
const other = new Quaternion();

/** Two bones and what is at their end: a foot or a hand. */
export type Limb = { upper: Object3D; lower: Object3D; end: Object3D };
export type Limbs = ReturnType<typeof createLimbs>;

/** The parts of a figure that something other than a clip leads, and how. All of it is forgotten before the next picture. */
export function createLimbs(figure: Object3D, memory: Memory) {
  const find = finder(figure);
  const limb = (upper: string, lower: string, end: string) => ({
    upper: find(upper),
    lower: find(lower),
    end: find(end),
  });
  const pair = (upper: string, lower: string, end: string) => ({
    L: limb(`${upper}L`, `${lower}L`, `${end}L`),
    R: limb(`${upper}R`, `${lower}R`, `${end}R`),
  });

  function turn(bone: Object3D, axis: Vector3, angle: number) {
    memory.keep(bone);
    turnBy(bone, by.setFromAxisAngle(axis, angle));
  }
  return {
    hips: find("hips"),
    spine: ["spine001", "spine002", "spine003"].map(find),
    neck: find("neck"),
    head: find("head"),
    legs: pair("thigh", "shin", "foot"),
    arms: pair("upper_arm", "forearm", "hand"),
    turn,
    /** Leads an arm or a leg to a place, with `part` of the way there. Its joint looks to `outward`. */
    lead({ upper, lower, end }: Limb, goal: Vector3, outward: Vector3, part: number) {
      for (const bone of [upper, lower, end]) memory.keep(bone);
      const from = end.getWorldPosition(new Vector3());
      reach(upper, lower, end, from.lerp(goal, part), outward);
    },
    /** Moves the hips, and everything on them, to a place in the world. */
    shift(bone: Object3D, to: Vector3) {
      memory.keep(bone);
      bone.position.copy(bone.parent!.worldToLocal(to));
      bone.updateWorldMatrix(false, true);
    },
    /** Turns a foot back to how it looked before the leg was led. */
    face(bone: Object3D, to: Quaternion) {
      bone.getWorldQuaternion(other).invert();
      turnBy(bone, by.copy(to).multiply(other));
    },
  };
}
