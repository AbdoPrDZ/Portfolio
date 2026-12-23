// The robots that live in the city: one figure in two versions, and its movements as a table of numbers. The graphics
// card moves them by itself from this table, so many of them cost as little as one.

import { readFileSync } from "node:fs";
import {
  AnimationMixer,
  Matrix4,
  Quaternion,
  Vector3,
  type Bone,
  type Object3D,
  type SkinnedMesh,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { simplify, type Shape } from "./simplify.ts";
import { facing } from "./turned.ts";

/** What a point is made of. The scene gives each of them its colour. */
export const TONES = ["shell", "second", "dark", "light"] as const;
type Tone = (typeof TONES)[number];
const toneOf = (tone: Tone) => TONES.indexOf(tone);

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

/** Triangles of the two versions. Without their own share the many joints of the fingers would take all of them. */
const WANTED = {
  near: { main: 2100, joints: 1500, hands: 560 },
  far: { main: 430, joints: 330, hands: 90 },
};

/** The triangles of a shape that belong together, with only their own points. */
function share(shape: Shape, belongs: (corners: number[]) => boolean): Shape {
  const out: Shape = { places: [], lights: [], pictures: [], order: [] };
  const known = new Map<number, number>();
  for (let i = 0; i < shape.order.length; i += 3) {
    const corners = shape.order.slice(i, i + 3);
    if (!belongs(corners)) continue;
    for (const corner of corners) {
      let point = known.get(corner);
      if (point === undefined) {
        point = out.places.length / 3;
        known.set(corner, point);
        out.places.push(...shape.places.slice(corner * 3, corner * 3 + 3));
        out.lights.push(...shape.lights.slice(corner * 3, corner * 3 + 3));
        out.pictures.push(...shape.pictures.slice(corner * 2, corner * 2 + 2));
      }
      out.order.push(point);
    }
  }
  return out;
}

const plain = (name: string) => name.replaceAll(".", "").replaceAll(" ", "_");

async function open(file: string) {
  const data = readFileSync(file);
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  return new GLTFLoader().parseAsync(buffer as ArrayBuffer, "");
}

type Weights = { bones: [number, number]; share: number };

/** Something of the head that the mannequin does not have, in its place in the model. */
type Extra = { shape: Shape; tone: Tone };

/** A band around the front of the head: the face of this robot. Angles from the front, in radians. */
function visor(
  middle: Vector3,
  [wide, deep]: [number, number],
  half: number,
  reach: number,
): Shape {
  const shape: Shape = { places: [], lights: [], pictures: [], order: [] };
  const [columns, rows] = [14, 4];
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const angle = ((column / columns) * 2 - 1) * reach;
      const up = (row / rows) * 2 - 1;
      // Its edges go into the head, so it looks as if it was let into it.
      const edge = Math.max(Math.abs(up), Math.abs(angle / reach));
      const out = 1 - 0.09 * Math.max(0, edge - 0.6) ** 2 * 6;
      const [x, z] = [Math.sin(angle), Math.cos(angle)];
      const narrow = half * (1 - 0.35 * Math.abs(angle / reach) ** 2);
      shape.places.push(
        middle.x + x * wide * out,
        middle.y + up * narrow,
        middle.z + z * deep * out,
      );
      const light = new Vector3(x / wide, up * 1.4, z / deep).normalize();
      shape.lights.push(light.x, light.y, light.z);
      shape.pictures.push(0, 0);
    }
  }
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = row * (columns + 1) + column;
      const b = a + columns + 1;
      shape.order.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return facing(shape);
}

/** A flat round thing, or a stick, along an axis. */
function disc(at: Vector3, along: Vector3, radius: number, thick: number, parts = 12): Shape {
  const shape: Shape = { places: [], lights: [], pictures: [], order: [] };
  const side = new Vector3(0, 1, 0);
  if (Math.abs(along.y) > 0.9) side.set(0, 0, 1);
  const across = new Vector3().crossVectors(along, side).normalize();
  const up = new Vector3().crossVectors(across, along).normalize();
  const point = new Vector3();
  const ring = (out: number, r: number, light: (round: Vector3) => Vector3) => {
    const first = shape.places.length / 3;
    for (let i = 0; i < parts; i++) {
      const angle = (i / parts) * Math.PI * 2;
      const round = across
        .clone()
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(up, Math.sin(angle));
      point.copy(at).addScaledVector(along, out).addScaledVector(round, r);
      shape.places.push(point.x, point.y, point.z);
      const lit = light(round);
      shape.lights.push(lit.x, lit.y, lit.z);
      shape.pictures.push(0, 0);
    }
    return first;
  };
  const [low, high] = [
    ring(0, radius, (round) => round),
    ring(thick, radius * 0.94, (round) => round),
  ];
  const cap = ring(thick, radius * 0.94, () => along);
  for (let i = 0; i < parts; i++) {
    const j = (i + 1) % parts;
    shape.order.push(low + i, low + j, high + i, high + i, low + j, high + j);
    if (i > 0 && i < parts - 1) shape.order.push(cap, cap + i, cap + i + 1);
  }
  return facing(shape);
}

/** Turns a bone as if somebody took it in the space of the world. */
function turnBone(bone: Object3D, by: Quaternion) {
  const above = bone.parent!.getWorldQuaternion(new Quaternion());
  bone.quaternion.premultiply(above).premultiply(by).premultiply(above.invert());
  bone.updateMatrixWorld(true);
}

/** Lifts the hips and keeps the feet where they are: the knees find their way in between. */
function sitHigher(hips: Object3D, legs: Object3D[][]) {
  const where = (part: Object3D) => part.getWorldPosition(new Vector3());
  const now = where(hips);
  const part = Math.min(1, Math.max(0, (SEAT.stands - now.y) / (SEAT.stands - SEAT.sits)));
  const feet = legs.map(([, , foot]) => ({
    at: where(foot!),
    turn: foot!.getWorldQuaternion(new Quaternion()),
  }));
  hips.position.copy(hips.parent!.worldToLocal(now.setY(now.y + SEAT.lift * part)));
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
  const isHand = (i: number) => BONES[goes[i]!]!.includes("hand");

  const moves = (bone: Bone, inverse: Matrix4) =>
    new Matrix4().multiplyMatrices(bone.matrixWorld, inverse);
  const show = (name: string, time: number) => {
    mixer.stopAllAction();
    const clip = animations.find((one) => one.name === name);
    if (!clip) throw new Error(`The library has no movement "${name}"`);
    mixer.clipAction(clip).play();
    mixer.setTime(time);
    scene.updateMatrixWorld(true);
    if (name.startsWith("Sitting")) sitHigher(hips, legs);
    return clip;
  };

  // The fingers keep the loose fist that they have while the figure stands.
  show("Idle_Loop", 0);
  const standing = skeleton.bones.map((bone, i) => moves(bone, skeleton.boneInverses[i]!));

  const sources = skins.map((skin) => {
    const { position, normal, skinIndex, skinWeight } = skin.geometry.attributes;
    const shape: Shape = {
      places: [],
      lights: [],
      pictures: [],
      order: [...skin.geometry.index!.array],
    };
    const weights: Weights[] = [];
    const [at, light, sum, tip] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    const known = new Map<string, number>();
    for (let i = 0; i < position!.count; i++) {
      at.fromBufferAttribute(position!, i);
      light.fromBufferAttribute(normal!, i);
      const all = [0, 1, 2, 3].map((k) => ({
        bone: skinIndex!.getComponent(i, k),
        weight: skinWeight!.getComponent(i, k),
      }));
      const hand = all.filter(({ bone, weight }) => weight > 0 && isHand(bone));
      const share = hand.reduce((total, { weight }) => total + weight, 0);
      if (share > 0) {
        // Where the fingers are in the fist, seen from the hand that will carry them.
        const own = hand[0]!.bone;
        const palm = kept[goes[own]!]!;
        const back = standing[palm]!.clone().invert();
        const move = (from: Vector3) => {
          sum.set(0, 0, 0);
          for (const { bone, weight } of hand)
            sum.addScaledVector(tip.copy(from).applyMatrix4(standing[bone]!), weight / share);
          return sum.clone().applyMatrix4(back);
        };
        const end = move(at.clone().addScaledVector(light, 0.001));
        const from = move(at);
        light.copy(end.sub(from).normalize());
        at.copy(from);
      }
      const joined = new Map<number, number>();
      for (const { bone, weight } of all)
        joined.set(goes[bone]!, (joined.get(goes[bone]!) ?? 0) + weight);
      const [one, two] = [...joined].sort((a, b) => b[1] - a[1]);
      weights.push({
        bones: [one![0], two?.[0] ?? one![0]],
        share: one![1] / (one![1] + (two?.[1] ?? 0)),
      });
      // Points at the same place with the same light are one: then nothing tears when it gets lighter.
      const key = [...at.toArray(), ...light.toArray()].map((n) => n.toFixed(4)).join();
      if (!known.has(key)) known.set(key, i);
      shape.places.push(at.x, at.y, at.z);
      shape.lights.push(light.x, light.y, light.z);
      // The number of the point, so its weights are found again when many others are gone.
      shape.pictures.push(known.get(key)!, 0);
    }
    const isJoints = (skin.material as { name: string }).name === "M_Joints";
    return { shape, weights, part: isJoints ? ("joints" as const) : ("main" as const) };
  });

  // The head of the mannequin, to put a face on it.
  const head = BONES.indexOf("DEF-head");
  const [low, high] = [new Vector3(9, 9, 9), new Vector3(-9, -9, -9)];
  const chest = new Vector3(0, 0, -9);
  for (const { shape, weights } of sources) {
    for (const [i, { bones, share }] of weights.entries()) {
      const at = new Vector3().fromArray(shape.places, i * 3);
      if (bones[0] === head && share > 0.95) {
        low.min(at);
        high.max(at);
      }
      if (bones[0] === BONES.indexOf("DEF-spine.003") && Math.abs(at.x) < 0.03 && at.z > chest.z)
        chest.copy(at);
    }
  }
  const middle = low.clone().add(high).multiplyScalar(0.5);
  const size = high.clone().sub(low);
  const eyes = new Vector3(0, low.y + size.y * 0.56, middle.z - size.z * 0.02);
  const round: [number, number] = [size.x * 0.5, size.z * 0.52];
  const side = (x: number) => new Vector3(x, 0, 0);
  const extras: (Extra & { bone: number; isFar: boolean })[] = [
    {
      shape: visor(eyes, [round[0] * 1.02, round[1] * 1.03], size.y * 0.17, 1.25),
      tone: "dark",
      bone: head,
      isFar: true,
    },
    {
      shape: visor(eyes, [round[0] * 1.045, round[1] * 1.055], size.y * 0.045, 0.95),
      tone: "light",
      bone: head,
      isFar: true,
    },
    ...[1, -1].flatMap((to) => {
      const ear = new Vector3(to * size.x * 0.44, eyes.y - size.y * 0.03, middle.z - size.z * 0.06);
      return [
        {
          shape: disc(ear, side(to), size.y * 0.17, size.x * 0.12, 14),
          tone: "second" as const,
          bone: head,
          isFar: false,
        },
        {
          shape: disc(
            ear.clone().add(side(to * size.x * 0.12)),
            side(to),
            size.y * 0.09,
            size.x * 0.03,
          ),
          tone: "light" as const,
          bone: head,
          isFar: false,
        },
      ];
    }),
    {
      shape: disc(
        chest.clone().add(new Vector3(0, 0, -0.012)),
        new Vector3(0, 0, 1),
        0.034,
        0.018,
        14,
      ),
      tone: "dark",
      bone: BONES.indexOf("DEF-spine.003"),
      isFar: false,
    },
    {
      shape: disc(chest.clone().add(new Vector3(0, 0, 0.004)), new Vector3(0, 0, 1), 0.02, 0.006),
      tone: "light",
      bone: BONES.indexOf("DEF-spine.003"),
      isFar: false,
    },
  ];

  const secondBones = new Set(
    ["forearm", "shin"].flatMap((part) => ["L", "R"].map((s) => BONES.indexOf(`DEF-${part}.${s}`))),
  );
  const shapes = (["near", "far"] as const).map((version) => {
    const out = {
      places: [] as number[],
      lights: [] as number[],
      bones: [] as number[],
      shares: [] as number[],
      tones: [] as number[],
      order: [] as number[],
    };
    const add = (shape: Shape, about: (id: number) => Weights & { tone: Tone }) => {
      const first = out.places.length / 3;
      out.places.push(...shape.places);
      out.lights.push(...shape.lights);
      out.order.push(...shape.order.map((i) => i + first));
      for (let i = 0; i < shape.places.length / 3; i++) {
        const { bones, share, tone } = about(shape.pictures[i * 2]!);
        out.bones.push(...bones);
        out.shares.push(share);
        out.tones.push(toneOf(tone));
      }
    };
    for (const { shape, weights, part } of sources) {
      const inHand = (corners: number[]) =>
        corners.every((i) => BONES[weights[i]!.bones[0]]!.includes("hand"));
      const [hand, body] = [share(shape, inHand), share(shape, (corners) => !inHand(corners))];
      const wanted = WANTED[version];
      const about = (id: number) => {
        const own = weights[id]!;
        const tone: Tone =
          part === "joints" ? "dark" : secondBones.has(own.bones[0]) ? "second" : "shell";
        return { ...own, tone };
      };
      add(simplify(body, wanted[part], 1), about);
      add(simplify(hand, wanted.hands / 2, 1), about);
    }
    for (const { shape, tone, bone, isFar } of extras) {
      if (version === "far" && !isFar) continue;
      add(shape, () => ({ bones: [bone, bone], share: 1, tone }));
    }
    return { name: version, ...out };
  });

  // The table: a row for each moment, and for each bone the first three rows of its matrix.
  const rows: number[] = [];
  const clips: Record<string, { start: number; rows: number; seconds: number; ends: boolean }> = {};
  for (const [from, to] of Object.entries(CLIPS)) {
    const { duration } = show(from, 0);
    // What goes round begins again after its last row. What ends has a row for its end.
    const ends = !from.endsWith("Loop");
    const count = Math.round(duration * RATE) + (ends ? 1 : 0);
    clips[to] = { start: rows.length / (BONES.length * 12), rows: count, seconds: duration, ends };
    for (let i = 0; i < count; i++) {
      show(from, (i / (ends ? count - 1 : count)) * duration * 0.9999);
      for (const bone of kept) {
        const { elements: e } = moves(skeleton.bones[bone]!, skeleton.boneInverses[bone]!);
        for (let row = 0; row < 3; row++)
          rows.push(e[row]!, e[row + 4]!, e[row + 8]!, e[row + 12]!);
      }
    }
  }
  return packed(shapes, { bones: BONES.length, head, clips }, rows);
}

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
    shapes: shapes.map(({ name, places, lights, bones, shares, tones, order }) => ({
      name,
      places: store(new Float32Array(places)),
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
