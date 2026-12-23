// The robots that live in the city: two bodies, each in two versions, and their movements as a table of numbers. The
// graphics card moves them by itself from this table, so many of them cost as little as one. The bodies are made in
// `src/scene/people/person.ts`.

import { readFileSync } from "node:fs";
import {
  AnimationMixer,
  LoopOnce,
  Matrix3,
  Matrix4,
  Quaternion,
  Vector3,
  type Bone,
  type BufferGeometry,
  type Object3D,
  type SkinnedMesh,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { soft } from "../../src/sim/space.ts";
import { atEase, isBone } from "./stand.ts";
import { CALM, KINDS, personBody, type Hold, type Tone } from "../../src/scene/people/person.ts";

/** What a point is made of. The scene gives each of them its colour. */
const TONES: Record<Tone, number> = { shell: 0, second: 1, dark: 2, metal: 2, face: 2, light: 3 };

/** Movements from the library, with their name in the city. */
const CLIPS = {
  Idle_Loop: "stand",
  Idle_Talking_Loop: "talk",
  Walk_Loop: "walk",
  Walk_Formal_Loop: "stroll",
  Jog_Fwd_Loop: "run",
  Sitting_Enter: "sitDown",
  Sitting_Exit: "getUp",
  Sitting_Idle_Loop: "sit",
  Sitting_Talking_Loop: "sitTalk",
} as const;
/** The seats of the city are higher than the chair of the library: so much higher, in metres, sit its hips. */
const SEAT = { lift: 0.14, stands: 0.88, sits: 0.54 };
/** These movements stand like a fighter in the library, and at ease in the city. Hands that talk or reach keep doing it. */
const STANDS: Record<string, { keepsArms: boolean }> = {
  Idle_Loop: { keepsArms: false },
  Idle_Talking_Loop: { keepsArms: true },
  Interact: { keepsArms: true },
};
/** Rows of the table for each second. Between two of them the graphics card finds the way by itself. */
const RATE = 20;

/** The bones that stay. Fingers move with their hand: from some metres away nobody sees one. */
const BONES = [
  ...["hips", "spine.001", "spine.002", "spine.003", "neck", "head"],
  ...["L", "R"].flatMap((side) =>
    ["shoulder", "upper_arm", "forearm", "hand", "thigh", "shin", "foot", "toe"].map(
      (part) => `${part}.${side}`,
    ),
  ),
].map((name) => `DEF-${name}`);

const plain = (name: string) => name.replaceAll(".", "").replaceAll(" ", "_");

async function open(file: string) {
  const data = readFileSync(file);
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  return new GLTFLoader().parseAsync(buffer as ArrayBuffer, "");
}

/** Turns a bone as if somebody took it in the space of the world. */
function turnBone(bone: Object3D, by: Quaternion) {
  const above = bone.parent!.getWorldQuaternion(new Quaternion());
  bone.quaternion.premultiply(above).premultiply(by).premultiply(above.invert());
  bone.updateMatrixWorld(true);
}

/**
 * A sitting movement of the library, made for the seats of the city: for each bone that has to change its keys, by
 * the name of the bone and what of it moves.
 */
export async function raised(file: string, name: string, lift = SEAT.lift) {
  const { scene, animations } = await open(file);
  const clip = animations.find((one) => one.name === name);
  if (!clip) throw new Error(`The library has no movement "${name}"`);
  const mixer = new AnimationMixer(scene);
  const part = (bone: string) => scene.getObjectByName(plain(`DEF-${bone}`))!;
  const hips = part("hips");
  const legs = ["L", "R"].map((side) =>
    ["thigh", "shin", "foot"].map((bone) => part(`${bone}.${side}`)),
  );
  const count = Math.ceil(clip.duration * RATE);
  const times = Array.from({ length: count + 1 }, (_, i) => (i / count) * clip.duration);
  const keys = new Map<string, { times: number[]; rows: number[][] }>();
  const keep = (bone: Object3D, path: string, row: number[]) => {
    const key = `${bone.name}.${path}`;
    if (!keys.has(key)) keys.set(key, { times, rows: [] });
    keys.get(key)!.rows.push(row);
  };
  for (const time of times) {
    // From the beginning each time: a mixer does not write again what did not change, and the hips would climb.
    mixer.stopAllAction();
    const action = mixer.clipAction(clip).play();
    action.setLoop(LoopOnce, 1);
    action.clampWhenFinished = true;
    action.time = time;
    mixer.update(0);
    scene.updateMatrixWorld(true);
    sitHigher(hips, legs, lift);
    keep(hips, "translation", hips.position.toArray());
    for (const bone of legs.flat()) keep(bone, "rotation", bone.quaternion.toArray());
  }
  return (bone: string, path: string) => keys.get(`${plain(bone)}.${path}`) ?? null;
}

/** Somebody of the library who stands, as they stand in the city: other keys for all their bones. */
export async function standing(file: string, name: string) {
  const { scene, animations } = await open(file);
  const clip = animations.find((one) => one.name === name);
  if (!clip) throw new Error(`The library has no movement "${name}"`);
  const bones: Object3D[] = [];
  scene.traverse((part) => void (isBone(part) && bones.push(part)));
  const stand = atEase(scene, animations, bones);
  const mixer = new AnimationMixer(scene);
  const action = mixer.clipAction(clip).play();
  action.setLoop(LoopOnce, 1);
  action.clampWhenFinished = true;
  const count = Math.ceil(clip.duration * RATE);
  const times = Array.from({ length: count + 1 }, (_, i) => (i / count) * clip.duration);
  const keys = new Map<string, { times: number[]; rows: number[][] }>(
    bones.flatMap(({ name }) =>
      ["translation", "rotation"].map((path) => [`${name}.${path}`, { times, rows: [] }] as const),
    ),
  );
  const rest = bones.map((bone) => [bone, bone.position.clone(), bone.quaternion.clone()] as const);
  for (const time of times) {
    mixer.stopAllAction();
    for (const [bone, at, turn] of rest) {
      bone.position.copy(at);
      bone.quaternion.copy(turn);
    }
    action.reset().play();
    action.time = time;
    mixer.update(0);
    scene.updateMatrixWorld(true);
    stand(STANDS[name]);
    for (const bone of bones) {
      keys.get(`${bone.name}.translation`)!.rows.push(bone.position.toArray());
      keys.get(`${bone.name}.rotation`)!.rows.push(bone.quaternion.toArray());
    }
  }
  return (bone: string, path: string) => keys.get(`${plain(bone)}.${path}`) ?? null;
}

/** Lifts the hips and keeps the feet where they are: the knees find their way in between. */
function sitHigher(hips: Object3D, legs: Object3D[][], lift = SEAT.lift) {
  const where = (part: Object3D) => part.getWorldPosition(new Vector3());
  const now = where(hips);
  const part = Math.min(1, Math.max(0, (SEAT.stands - now.y) / (SEAT.stands - SEAT.sits)));
  const feet = legs.map(([, , foot]) => ({
    at: where(foot!),
    turn: foot!.getWorldQuaternion(new Quaternion()),
  }));
  hips.position.copy(hips.parent!.worldToLocal(now.setY(now.y + lift * part)));
  hips.updateMatrixWorld(true);
  for (const [i, [thigh, shin, foot]] of legs.entries()) {
    const { at, turn } = feet[i]!;
    const [hip, knee, ankle] = [where(thigh!), where(shin!), where(foot!)];
    const [long, low] = [hip.distanceTo(knee), knee.distanceTo(ankle)];
    const far = Math.min(hip.distanceTo(at), (long + low) * 0.999);
    const [up, down] = [hip.clone().sub(knee), ankle.clone().sub(knee)];
    const wanted = Math.acos((long * long + low * low - far * far) / (2 * long * low));
    const axis = new Vector3().crossVectors(up, down).normalize();
    turnBone(shin!, new Quaternion().setFromAxisAngle(axis, wanted - up.angleTo(down)));
    const [from, to] = [where(foot!).sub(hip).normalize(), at.clone().sub(hip).normalize()];
    turnBone(thigh!, new Quaternion().setFromUnitVectors(from, to));
    turnBone(foot!, turn.multiply(foot!.getWorldQuaternion(new Quaternion()).invert()));
  }
}

export async function peopleFile(file: string): Promise<Buffer> {
  const { scene, animations } = await open(file);
  const all: Object3D[] = [];
  scene.traverse((part) => void (isBone(part) && all.push(part)));
  const stand = atEase(scene, animations, all);
  const rest = all.map((part) => [part, part.position.clone(), part.quaternion.clone()] as const);
  const mixer = new AnimationMixer(scene);
  const skins: SkinnedMesh[] = [];
  scene.traverse((part: Object3D) => {
    if ((part as SkinnedMesh).isSkinnedMesh) skins.push(part as SkinnedMesh);
  });
  const { skeleton } = skins[0]!;
  const names = skeleton.bones.map(({ name }) => name);
  const kept = BONES.map((name) => {
    const i = names.indexOf(plain(name));
    if (i < 0) throw new Error(`The mannequin has no bone "${name}"`);
    return i;
  });
  /** For each bone of the file the bone that stays: its own, or the next one above it. */
  const goes = skeleton.bones.map((bone) => {
    for (let one: Object3D | null = bone; one; one = one.parent) {
      const known = kept.indexOf(names.indexOf(one.name));
      if (known >= 0) return known;
    }
    return 0;
  });
  const bone = (name: string) => skeleton.bones[names.indexOf(plain(`DEF-${name}`))]!;
  const hips = bone("hips");
  const legs = ["L", "R"].map((side) =>
    ["thigh", "shin", "foot"].map((part) => bone(`${part}.${side}`)),
  );
  const moves = (bone: Bone, inverse: Matrix4) =>
    new Matrix4().multiplyMatrices(bone.matrixWorld, inverse);
  /** Everybody sits down from the way they stand, and gets up into it. */
  const relaxed = new Map<Object3D, { at: Vector3; turn: Quaternion }>();
  const show = (name: string, time: number) => {
    mixer.stopAllAction();
    for (const [part, at, turn] of rest) {
      part.position.copy(at);
      part.quaternion.copy(turn);
    }
    const clip = animations.find((one) => one.name === name);
    if (!clip) throw new Error(`The library has no movement "${name}"`);
    mixer.clipAction(clip).play();
    mixer.setTime(time);
    scene.updateMatrixWorld(true);
    if (name.startsWith("Sitting")) sitHigher(hips, legs);
    if (STANDS[name]) stand(STANDS[name]);
    const part = time / clip.duration;
    const upright = name === "Sitting_Enter" ? 1 - part / 0.4 : (part - 0.55) / 0.42;
    if (relaxed.size && /^Sitting_E/.test(name) && upright > 0) {
      const share = soft(upright);
      for (const [one, { at, turn }] of relaxed) {
        one.position.lerp(at, share);
        one.quaternion.slerp(turn, share);
      }
      scene.updateMatrixWorld(true);
    }
    return clip;
  };

  // The fingers keep the loose fist that they have while the figure stands.
  show("Idle_Loop", 0);
  for (const one of all)
    relaxed.set(one, { at: one.position.clone(), turn: one.quaternion.clone() });
  const loose = skeleton.bones.map((bone, i) => moves(bone, skeleton.boneInverses[i]!));

  // The body is made around the figure as it stands in the file.
  const own = new Map(names.map((name, i) => [name.replace("DEF-", ""), i]));
  const numberOf = (name: string) => {
    const i = own.get(name);
    if (i === undefined) throw new Error(`The mannequin has no bone "${name}"`);
    return i;
  };
  const rig = (name: string) =>
    new Vector3().setFromMatrixPosition(skeleton.boneInverses[numberOf(name)]!.clone().invert());
  /** From where a finger is in the file to where it is in the fist, seen from the hand that will carry it. */
  const folds = skeleton.bones.map((_, i) => {
    const palm = kept[goes[i]!]!;
    return palm === i ? null : loose[palm]!.clone().invert().multiply(loose[i]!);
  });
  const shapes = KINDS.flatMap((kind) =>
    (["near", "far"] as const).map((version) => {
      const out = {
        name: `${kind} ${version}`,
        places: [] as number[],
        lights: [] as number[],
        bones: [] as number[],
        shares: [] as number[],
        tones: [] as number[],
        order: [] as number[],
      };
      const [at, light] = [new Vector3(), new Vector3()];
      const add = (hold: Hold, tone: Tone, piece: BufferGeometry, place: Matrix4 | null = null) => {
        const { position, normal } = piece.attributes;
        const first = out.places.length / 3;
        const fold = typeof hold === "string" ? folds[numberOf(hold)]! : null;
        const turns = [place, fold].filter((one) => one !== null && one !== undefined);
        const upright = turns.map((one) => new Matrix3().getNormalMatrix(one));
        for (let i = 0; i < position!.count; i++) {
          at.fromBufferAttribute(position!, i);
          if (place) at.applyMatrix4(place);
          const [one, other, share] = typeof hold === "string" ? [hold, hold, 1] : hold(at);
          out.bones.push(goes[numberOf(one)]!, goes[numberOf(other)]!);
          out.shares.push(share);
          if (fold) at.applyMatrix4(fold);
          light.fromBufferAttribute(normal!, i);
          for (const turn of upright) light.applyMatrix3(turn).normalize();
          out.places.push(at.x, at.y, at.z);
          out.lights.push(light.x, light.y, light.z);
          out.tones.push(TONES[tone]);
        }
        const count = piece.index?.count ?? position!.count;
        for (let i = 0; i < count; i++) out.order.push(first + (piece.index?.getX(i) ?? i));
      };
      personBody(kind, rig, version, add);
      return out;
    }),
  );

  // The table: a row for each moment, and for each bone the first three rows of its matrix.
  const rows: number[] = [];
  const clips: Record<string, { start: number; rows: number; seconds: number; ends: boolean }> = {};
  for (const [from, to] of Object.entries(CLIPS)) {
    const { duration } = show(from, 0);
    // What goes round begins again after its last row. What ends has a row for its end.
    const ends = !from.endsWith("Loop");
    const count = Math.round(duration * RATE) + (ends ? 1 : 0);
    const seconds = from === "Idle_Loop" ? duration * CALM : duration;
    clips[to] = { start: rows.length / (BONES.length * 12), rows: count, seconds, ends };
    for (let i = 0; i < count; i++) {
      show(from, (i / (ends ? count - 1 : count)) * duration * 0.9999);
      for (const bone of kept) {
        const { elements: e } = moves(skeleton.bones[bone]!, skeleton.boneInverses[bone]!);
        for (let row = 0; row < 3; row++)
          rows.push(e[row]!, e[row + 4]!, e[row + 8]!, e[row + 12]!);
      }
    }
  }
  return packed(shapes, { bones: BONES.length, clips }, rows);
}

/** How far a point can be from the middle between the feet, in metres. */
const REACH = 2;

/** One file: the length of a text, the text that says what is where, and all numbers behind it. */
function packed(
  shapes: {
    name: string;
    places: number[];
    lights: number[];
    bones: number[];
    shares: number[];
    tones: number[];
    order: number[];
  }[],
  about: object,
  rows: number[],
): Buffer {
  const chunks: Buffer[] = [];
  let length = 0;
  const store = (values: Float32Array | Int16Array | Int8Array | Uint8Array | Uint16Array) => {
    const at = length;
    const data = Buffer.from(values.buffer, values.byteOffset, values.byteLength);
    const rest = (4 - (data.length % 4)) % 4;
    chunks.push(data, Buffer.alloc(rest));
    length += data.length + rest;
    return { at, count: values.length };
  };
  const largest = rows.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
  const json = {
    ...about,
    reach: REACH,
    shapes: shapes.map(({ name, places, lights, bones, shares, tones, order }) => ({
      name,
      // Nobody is larger than 2 metres, so these small numbers are finer than a tenth of a millimetre.
      places: store(new Int16Array(places.map((v) => Math.round((v / REACH) * 32767)))),
      lights: store(new Int8Array(lights.map((v) => Math.round(v * 127)))),
      // Two bones, how much belongs to the first one, and what it is made of.
      bones: store(
        new Uint8Array(
          shares.flatMap((share, i) => [
            bones[i * 2]!,
            bones[i * 2 + 1]!,
            Math.round(share * 255),
            tones[i]!,
          ]),
        ),
      ),
      order: store(new Uint16Array(order)),
    })),
    table: {
      ...store(new Int16Array(rows.map((v) => Math.round((v / largest) * 32767)))),
      largest,
    },
  };
  const text = Buffer.from(JSON.stringify(json));
  const head = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, " ")]);
  const size = Buffer.alloc(4);
  size.writeUInt32LE(head.length);
  return Buffer.concat([size, head, ...chunks]);
}
