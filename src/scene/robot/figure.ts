import {
  AnimationMixer,
  Bone,
  BufferGeometry,
  Color,
  LoopOnce,
  Matrix4,
  Skeleton,
  SkinnedMesh,
  Vector3,
  type AnimationAction,
  type AnimationClip,
  type BufferAttribute,
  type Mesh,
  type Object3D,
} from "three";
import { PEOPLE } from "@/sim/people";
import type { Skin } from "@/scene/skins/base";
import { CARRIES, EYES, robotBody } from "./body";
import { robotSurface } from "./surface";

/** From the feet to the top of the head, in metres: a little smaller than a person. */
export const HEIGHT = 1.55 * PEOPLE;
/** The same in the file. */
const TALL = 4.55;
/** Movements that are shown once and then end. */
const ONCE = ["wave", "nod"] as const;

export type Clip = "idle" | "walk" | "run" | (typeof ONCE)[number];
export type Figure = ReturnType<typeof createFigure>;
type Model = { scene: Object3D; animations: AnimationClip[] };

/** The skeleton of the file as it stands there, without what the file puts on it. */
function skeletonOf({ scene }: Model) {
  const root = scene.clone(true);
  const old: Object3D[] = [];
  root.traverse((part) => {
    if ((part as Mesh).isMesh) old.push(part);
  });
  for (const part of old) part.removeFromParent();
  const eyes = new Bone();
  eyes.name = "Eyes";
  root.updateMatrixWorld(true);
  const head = root.getObjectByName("Head")!;
  eyes.position.copy(head.worldToLocal(EYES.clone()));
  eyes.quaternion.copy(head.getWorldQuaternion(eyes.quaternion)).invert();
  head.add(eyes);
  root.updateMatrixWorld(true);
  const bone = (name: string) => {
    // A bone that shares its name with a group of the file has a number.
    const all: Object3D[] = [];
    root.traverse((part) => {
      if (part.name === name || part.name === `${name}_1`) all.push(part);
    });
    const found = all.find((part) => (part as Bone).isBone) ?? all[0];
    if (!found) throw new Error(`The robot has no part "${name}"`);
    return found;
  };
  return { root, bone };
}

/** The shapes of all robots. They have the same body, and only a few points have the colour of their building. */
const bodies = new Map<string, ReturnType<typeof robotBody>>();
const painted = new Map<string, BufferGeometry>();

/** One body in the colour of a building. They stay: there are only as many as there are buildings. */
function shapeOf(model: Model, look: Skin["robot"], accent: string, isFar: boolean) {
  const kind = `${JSON.stringify(look)} ${isFar}`;
  const key = `${kind} ${accent}`;
  const known = painted.get(key);
  if (known) return known;
  let body = bodies.get(kind);
  if (!body) {
    const { bone } = skeletonOf(model);
    body = robotBody((name) => bone(name).getWorldPosition(new Vector3()), look, isFar);
    bodies.set(kind, body);
  }
  const { shape, owned } = body;
  const made = new BufferGeometry();
  // Everything but the colours is the same for all of them, on the graphics card too.
  for (const [name, numbers] of Object.entries(shape.attributes)) made.setAttribute(name, numbers);
  made.setIndex(shape.index);
  const colours = shape.getAttribute("color").clone() as BufferAttribute;
  const own = new Color(accent);
  for (const [from, to] of owned)
    for (let i = from; i < to; i++) colours.setXYZ(i, own.r, own.g, own.b);
  made.setAttribute("color", colours);
  painted.set(key, made);
  return made;
}

/** Makes both versions of the body while the place loads, and not when the first robot comes near. */
export function prepareFigures(model: Model, look: Skin["robot"]) {
  for (const isFar of [false, true]) shapeOf(model, look, "#ffffff", isFar);
}

/** One robot, in one draw call. */
export function createFigure(model: Model, look: Skin["robot"], accent: string) {
  const { root, bone } = skeletonOf(model);
  const bones = CARRIES.map((name) => bone(name));
  // The bones are where they are drawn, so nothing has to be moved to them first.
  const skeleton = new Skeleton(
    bones as Bone[],
    bones.map((one) => new Matrix4().copy(one.matrixWorld).invert()),
  );
  const shapes = {
    near: shapeOf(model, look, accent, false),
    far: shapeOf(model, look, accent, true),
  };
  const skin = new SkinnedMesh(shapes.near, robotSurface);
  skin.bind(skeleton, new Matrix4());
  skin.castShadow = true;
  skin.receiveShadow = true;
  // The bones move the figure away from the box that Three.js uses to hide what is out of sight.
  skin.frustumCulled = false;
  root.add(skin);
  root.scale.setScalar(HEIGHT / TALL);

  const mixer = new AnimationMixer(root);
  const actions = {} as Record<Clip, AnimationAction>;
  for (const clip of model.animations) {
    const action = mixer.clipAction(clip);
    action.setEffectiveWeight(clip.name === "idle" ? 1 : 0).play();
    if ((ONCE as readonly string[]).includes(clip.name)) {
      action.setLoop(LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    actions[clip.name as Clip] = action;
  }

  const parts = {
    head: bone("Neck"),
    eyes: bone("Eyes"),
    torso: bone("Torso"),
    right: [bone("UpperArmR"), bone("LowerArmR"), bone("Palm2R")] as const,
    left: [bone("UpperArmL"), bone("LowerArmL"), bone("Palm2L")] as const,
  };
  return {
    root,
    mixer,
    actions,
    parts,
    /** How the parts that make gestures stand without them. */
    rest: [parts.head, parts.torso, ...parts.right, ...parts.left].map((part) => ({
      part,
      turn: part.quaternion.clone(),
    })),
    /** From some metres away nobody sees the difference. */
    show(isFar: boolean) {
      skin.geometry = isFar ? shapes.far : shapes.near;
    },
    /** What is on the graphics card for this one alone. */
    dispose() {
      skeleton.dispose();
    },
  };
}
