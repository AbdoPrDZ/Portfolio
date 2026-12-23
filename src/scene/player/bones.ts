import { Quaternion, Vector3, type Object3D } from "three";

// What the clips cannot show, the scene adds to them: it leads bones to other places after a clip was played.

const [above, whole, turn] = [new Quaternion(), new Quaternion(), new Quaternion()];
const [from, hip, knee, ankle, along, bend] = Array.from({ length: 6 }, () => new Vector3()) as [
  Vector3,
  Vector3,
  Vector3,
  Vector3,
  Vector3,
  Vector3,
];

/** A clip writes only what changes. So before it goes on, every bone gets back what the clip said last. */
export type Memory = ReturnType<typeof createMemory>;
export function createMemory() {
  const known = new Map<Object3D, { turn: Quaternion; at: Vector3; isLed: boolean }>();
  return {
    /** Before a bone is led somewhere else. */
    keep(bone: Object3D) {
      let was = known.get(bone);
      if (!was)
        known.set(bone, (was = { turn: new Quaternion(), at: new Vector3(), isLed: false }));
      if (was.isLed) return;
      was.turn.copy(bone.quaternion);
      was.at.copy(bone.position);
      was.isLed = true;
    },
    undo() {
      for (const [bone, was] of known) {
        if (!was.isLed) continue;
        bone.quaternion.copy(was.turn);
        bone.position.copy(was.at);
        was.isLed = false;
      }
    },
  };
}

/** The bones of a figure by their names in the library. Three.js leaves out the dots. */
export const finder = (figure: Object3D) => (name: string) => {
  const bone =
    figure.getObjectByName(`DEF-${name}`) ??
    figure.getObjectByName(`DEF-${name.replace(/([LR])$/, ".$1")}`);
  if (!bone) throw new Error(`The figure has no bone "${name}"`);
  return bone;
};

/** Turns a bone as if somebody took it in the space of the world. */
export function turnBy(bone: Object3D, by: Quaternion) {
  bone.parent!.getWorldQuaternion(above);
  bone.quaternion.premultiply(above).premultiply(by).premultiply(above.invert());
  bone.updateWorldMatrix(false, true);
}

/** Turns a bone so that its end comes to a place. */
export function aim(bone: Object3D, end: Vector3, goal: Vector3) {
  bone.getWorldPosition(from);
  turn.setFromUnitVectors(end.sub(from).normalize(), goal.clone().sub(from).normalize());
  bone.getWorldQuaternion(whole).premultiply(turn);
  bone.quaternion.copy(bone.parent!.getWorldQuaternion(above).invert().multiply(whole));
  bone.updateWorldMatrix(false, true);
}

/**
 * Leads the end of an arm or a leg to a place. The joint in the middle stays on the side to which `outward` looks. It
 * never gets quite straight.
 */
export function reach(
  upper: Object3D,
  lower: Object3D,
  end: Object3D,
  goal: Vector3,
  outward: Vector3,
) {
  upper.getWorldPosition(hip);
  lower.getWorldPosition(knee);
  end.getWorldPosition(ankle);
  const [a, b] = [hip.distanceTo(knee), knee.distanceTo(ankle)];
  along.copy(goal).sub(hip);
  const far = Math.min(Math.max(along.length(), 0.08), (a + b) * 0.995);
  along.normalize();
  const share = Math.min(1, Math.max(-1, (a * a + far * far - b * b) / (2 * a * far)));
  bend.copy(outward).addScaledVector(along, -outward.dot(along)).normalize();
  const middle = hip
    .clone()
    .addScaledVector(along, a * share)
    .addScaledVector(bend, a * Math.sqrt(1 - share * share));
  const last = hip.clone().addScaledVector(along, far);
  aim(upper, knee, middle);
  aim(lower, end.getWorldPosition(ankle), last);
}
