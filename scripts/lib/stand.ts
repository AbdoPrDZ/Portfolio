// The library shows everybody who stands as a fighter: feet wide apart, one shoulder ahead, knees bent. In the city people
// stand at ease: feet under the hips, legs almost straight, arms that hang. Their breath still comes from the library.

import {
  AnimationMixer,
  Quaternion,
  Vector3,
  type AnimationClip,
  type Bone,
  type Object3D,
} from "three";

/** Who walks at ease carries the back and the arms as somebody who stands at ease: this is taken on average. */
const EASE = "Walk_Formal_Loop";
const FIGHTS = "Idle_Loop";
/** Where the feet stand, in metres from the middle, and how far each of them points outward. */
const FEET = {
  L: { at: new Vector3(0.108, 0, 0.045), turn: 0.17 },
  R: { at: new Vector3(-0.1, 0, -0.035), turn: -0.2 },
};
/** The weight rests more on the right leg. The knees keep a little of their bend. */
const HIPS = { x: -0.014, z: -0.022, straight: 0.992, lean: 0.02 };
/** How much stronger the breath is than in the library, where nobody has time for it. */
const BREATH = 1.35;
const FREE = /shoulder|upper_arm|forearm|hand|f_|thumb/;
const LEG = /hips|thigh|shin|foot|toe/;

const place = (part: Object3D) => part.getWorldPosition(new Vector3());
const turnOf = (part: Object3D) => part.getWorldQuaternion(new Quaternion());

function average(turns: Quaternion[]) {
  const sum = [0, 0, 0, 0];
  for (const one of turns) {
    const sign = one.dot(turns[0]!) < 0 ? -1 : 1;
    one.toArray().forEach((value, i) => (sum[i] = sum[i]! + value * sign));
  }
  return new Quaternion().fromArray(sum).normalize();
}

/** Turns a bone in the space of the world. */
function turnBy(bone: Object3D, by: Quaternion) {
  const above = turnOf(bone.parent!);
  bone.quaternion.premultiply(above).premultiply(by).premultiply(above.invert());
  bone.updateWorldMatrix(false, true);
}

/** Leads a foot to its place: the knee bends towards the front. */
export function lead(thigh: Object3D, shin: Object3D, foot: Object3D, goal: Vector3) {
  const [hip, knee, ankle] = [place(thigh), place(shin), place(foot)];
  const [long, low] = [hip.distanceTo(knee), knee.distanceTo(ankle)];
  const far = Math.min(hip.distanceTo(goal), (long + low) * 0.9995);
  const along = goal.clone().sub(hip).normalize();
  const ahead = new Vector3(0, 0, 1);
  ahead.addScaledVector(along, -ahead.dot(along)).normalize();
  const share = (long * long + far * far - low * low) / (2 * long * far);
  const bends = hip
    .clone()
    .addScaledVector(along, long * share)
    .addScaledVector(ahead, long * Math.sqrt(Math.max(0, 1 - share * share)));
  const aim = (bone: Object3D, end: Vector3, to: Vector3) => {
    const from = place(bone);
    const [was, wanted] = [end.clone().sub(from).normalize(), to.clone().sub(from).normalize()];
    turnBy(bone, new Quaternion().setFromUnitVectors(was, wanted));
  };
  aim(thigh, knee, bends);
  aim(shin, place(foot), hip.clone().addScaledVector(along, far));
}

/** What changes the pose of a scene after one of its clips was put on it. */
export function atEase(scene: Object3D, clips: AnimationClip[], bones: readonly Object3D[]) {
  const mixer = new AnimationMixer(scene);
  const rest = new Map(bones.map((bone) => [bone, bone.quaternion.clone()]));
  const bone = (name: string) => {
    const found = bones.find((one) => one.name === `DEF-${name}`);
    if (!found) throw new Error(`The figure has no bone "${name}"`);
    return found;
  };
  scene.updateMatrixWorld(true);
  const sole = { L: place(bone("footL")).y, R: place(bone("footR")).y };
  const flat = { L: turnOf(bone("footL")), R: turnOf(bone("footR")) };
  const hips = bone("hips");
  const upright = turnOf(hips);

  /** The average turn of each bone in a clip. */
  function usual(name: string) {
    const clip = clips.find((one) => one.name === name);
    if (!clip) throw new Error(`The library has no movement "${name}"`);
    const seen = new Map(bones.map((one) => [one, [] as Quaternion[]]));
    mixer.clipAction(clip).play();
    for (let i = 0; i < 24; i++) {
      mixer.setTime((i / 24) * clip.duration);
      for (const [one, turns] of seen) turns.push(one.quaternion.clone());
    }
    mixer.stopAllAction();
    return new Map([...seen].map(([one, turns]) => [one, average(turns)]));
  }
  const [calm, fights] = [usual(EASE), usual(FIGHTS)];
  for (const [one, turn] of rest) one.quaternion.copy(turn);

  return function stand({ keepsArms = false } = {}) {
    const still = new Quaternion();
    for (const one of bones) {
      if (LEG.test(one.name) || (keepsArms && FREE.test(one.name))) continue;
      const breath = fights.get(one)!.clone().invert().multiply(one.quaternion);
      if (!keepsArms) breath.copy(still.identity().slerp(breath, BREATH));
      one.quaternion.copy(calm.get(one)!).multiply(breath);
    }
    const legs = (["L", "R"] as const).map((side) => {
      const { at, turn } = FEET[side];
      return {
        parts: [bone(`thigh${side}`), bone(`shin${side}`), bone(`foot${side}`)] as const,
        toe: bone(`toe${side}`),
        goal: at.clone().setY(sole[side]),
        turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn).multiply(flat[side]),
      };
    });
    // The hips stand upright, and as high as the straighter leg lets them.
    const above = turnOf(hips.parent!).invert();
    const leans = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), HIPS.lean);
    hips.quaternion.copy(above.multiply(leans.multiply(upright)));
    const [thigh, shin, foot] = legs[1]!.parts;
    const leg = place(thigh).distanceTo(place(shin)) + place(shin).distanceTo(place(foot));
    const at = place(hips).set(HIPS.x, place(hips).y, HIPS.z);
    hips.position.copy(hips.parent!.worldToLocal(at.clone()));
    hips.updateWorldMatrix(true, true);
    const high = Math.min(
      ...legs.map(({ parts, goal }) => {
        const from = place(parts[0]);
        const wide = Math.hypot(from.x - goal.x, from.z - goal.z);
        return goal.y + Math.sqrt((leg * HIPS.straight) ** 2 - wide ** 2) - from.y;
      }),
    );
    hips.position.copy(hips.parent!.worldToLocal(at.setY(at.y + high)));
    hips.updateWorldMatrix(true, true);
    for (const { parts, toe, goal, turn } of legs) {
      for (const one of [...parts, toe]) one.quaternion.copy(rest.get(one)!);
      hips.updateWorldMatrix(false, true);
      lead(...parts, goal);
      const foot = parts[2];
      turnBy(foot, turn.clone().multiply(turnOf(foot).invert()));
    }
  };
}
export type Stand = ReturnType<typeof atEase>;
export const isBone = (part: Object3D): part is Bone => part.name.startsWith("DEF-");
