import { Matrix4, Quaternion, Vector3, type Object3D } from "three";
import { PEOPLE } from "@/sim/people";
import { ease, soft } from "@/sim/space";
import { finder, reach, type Memory } from "./bones";

// What the arms of the visitor do while they fly a drone. No clip shows that, so the hands are led to their places, and
// the elbows follow. It comes after the clip of somebody who stands.

/** Where the goggles and the remote are in the world, for whoever draws them. */
export const worn = {
  goggles: new Matrix4(),
  remote: new Matrix4(),
  hasGoggles: false,
  hasRemote: false,
};

/** Seconds after the beginning: the hands come up, the goggles go to the eyes, one hand takes the remote. */
const TIMES = {
  lift: 0.42,
  has: 0.2,
  face: 0.3,
  faceLasts: 0.42,
  lets: 0.8,
  remote: 0.85,
  lasts: 0.5,
};

/** In the space of the figure, which looks along +z. It is as large as in its file. */
const HELD = new Vector3(0, 1.36, 0.34);
/** From the bone of the head to the place between the eyes. */
const EYES = new Vector3(0, 0.136, 0.1);
const REMOTE = { wrist: new Vector3(-0.2, 1.1, 0.28), ahead: new Vector3(0.24, 0.12, 0.95) };
/** The fist closes around this place of the hand. */
const FIST = new Vector3(-0.036, 0.088, 0.006);
/** How far the fingers close: around the case of the goggles, and around the remote. */
const CLOSE = { goggles: 0.3, remote: 1.05 };

const names = {
  left: { upper: "upper_armL", fore: "forearmL", hand: "handL", side: 1 },
  right: { upper: "upper_armR", fore: "forearmR", hand: "handR", side: -1 },
};

const [turn, whole, above, spot, basis, held] = [
  new Quaternion(),
  new Quaternion(),
  new Quaternion(),
  new Quaternion(),
  new Matrix4(),
  new Matrix4(),
];
const [x, y, z, size] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];

type Arm = {
  upper: Object3D;
  fore: Object3D;
  hand: Object3D;
  fingers: { bone: Object3D; by: number }[];
  side: number;
};

/** The hand comes to a place and turns there, and the elbow stays on the side to which `outward` looks. */
function hold({ upper, fore, hand }: Arm, goal: Vector3, faces: Quaternion, outward: Vector3) {
  reach(upper, fore, hand, goal, outward);
  hand.quaternion.copy(hand.parent!.getWorldQuaternion(above).invert().multiply(faces));
  hand.updateWorldMatrix(false, true);
}

/** The turn of a hand: where its fingers point, and where its thumb is. */
function handTo(fingers: Vector3, thumb: Vector3, body: Quaternion) {
  y.copy(fingers).normalize();
  x.crossVectors(y, thumb).normalize();
  z.crossVectors(x, y);
  return spot
    .setFromRotationMatrix(basis.makeBasis(x, y, z))
    .premultiply(body)
    .clone();
}

export function createPilot(figure: Object3D, memory: Memory) {
  const find = finder(figure);
  const arms = Object.values(names).map(({ upper, fore, hand, side }): Arm => {
    const own = find(hand);
    const fingers: Arm["fingers"] = [];
    own.traverse((bone) => {
      const name = /f_(index|middle|ring|pinky)\.?0(\d)/.exec(bone.name);
      if (!name) return;
      const joint = [1, 1.15, 0.75][Number(name[2]) - 1] ?? 1;
      fingers.push({ bone, by: name[1] === "index" ? joint * 0.72 : joint });
    });
    return { upper: find(upper), fore: find(fore), hand: own, fingers, side };
  }) as [Arm, Arm];
  const head = find("head");
  const all = arms.flatMap(({ upper, fore, hand, fingers }) => [
    upper,
    fore,
    hand,
    ...fingers.map(({ bone }) => bone),
  ]);
  /** How much of each arm is led, from 0 to 1. */
  const led = [0, 0];

  return {
    /** After the clip. `since` counts the seconds since they took the goggles, and is null when they do not fly. */
    frame(place: Object3D, since: number | null, seconds: number) {
      worn.hasGoggles = since !== null && since > TIMES.has;
      worn.hasRemote = since !== null && since > TIMES.remote + 0.12;
      const lift = since === null ? 0 : soft(since / TIMES.lift);
      const lets = since === null ? 0 : soft((since - TIMES.lets) / TIMES.lasts);
      const takes = since === null ? 0 : soft((since - TIMES.remote) / TIMES.lasts);
      if (since === null) for (const i of [0, 1]) led[i]! *= 1 - ease(12, seconds);
      else [led[0], led[1]] = [lift * (1 - lets), lift];
      if (led[0]! < 0.004 && led[1]! < 0.004) return;

      for (const bone of all) memory.keep(bone);
      place.updateWorldMatrix(true, true);
      const body = place.getWorldQuaternion(new Quaternion());
      const inWorld = (at: Vector3) => at.clone().applyMatrix4(place.matrixWorld);

      // From before the chest to the eyes.
      const up = since === null ? 0 : soft((since - TIMES.face) / TIMES.faceLasts);
      const eyes = EYES.clone().applyMatrix4(head.matrixWorld);
      const at = inWorld(HELD).lerp(eyes, up);
      const looks = body.clone().slerp(head.getWorldQuaternion(whole), up);
      worn.goggles.compose(at, looks, size.setScalar(PEOPLE));

      for (const [i, arm] of arms.entries()) {
        const strength = led[i]!;
        if (strength < 0.004) continue;
        const { side } = arm;
        const base = [arm.upper, arm.fore, arm.hand].map((bone) => bone.quaternion.clone());
        // At the side of the goggles, with the fingers up.
        const goal = new Vector3(side * 0.128, -0.08, -0.035).applyMatrix4(worn.goggles);
        const faces = handTo(new Vector3(-side * 0.1, 0.86, 0.5), new Vector3(0, 0.5, -0.86), body);
        const out = new Vector3(side * 0.62, -0.75, -0.2);
        if (side < 0 && takes > 0) {
          goal.lerp(inWorld(REMOTE.wrist), takes);
          faces.slerp(handTo(REMOTE.ahead, new Vector3(-0.12, 1, 0.16), body), takes);
          out.lerp(new Vector3(-0.5, -0.7, -0.5), takes);
        }
        hold(arm, goal, faces, out.applyQuaternion(body).normalize());
        for (const [k, bone] of [arm.upper, arm.fore, arm.hand].entries())
          bone.quaternion.copy(base[k]!.slerp(bone.quaternion, strength));
        const close =
          (side < 0 ? CLOSE.goggles + (CLOSE.remote - CLOSE.goggles) * takes : CLOSE.goggles) *
          strength;
        for (const { bone, by } of arm.fingers)
          bone.quaternion.multiply(turn.setFromAxisAngle(X, close * by));
        arm.upper.updateWorldMatrix(false, true);
      }
      const [, right] = arms;
      // In the fist: the head of the stick at the thumb, and its trigger before the first finger.
      held
        .makeBasis(new Vector3(-1, 0, 0), new Vector3(0, 0.12, 1), new Vector3(0, 1, -0.12))
        .setPosition(FIST);
      worn.remote.multiplyMatrices(right.hand.matrixWorld, held);
    },
  };
}
const X = new Vector3(1, 0, 0);
