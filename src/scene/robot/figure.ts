import {
  AnimationMixer,
  type AnimationAction,
  type AnimationClip,
  type Bone,
  BufferAttribute,
  type BufferGeometry,
  Color,
  LoopOnce,
  Matrix4,
  type Mesh,
  MeshStandardMaterial,
  type Object3D,
  Skeleton,
  SkinnedMesh,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { Skin } from "@/scene/skins/base";

/** From the feet to the top of the head, in metres: a little smaller than a person. */
export const HEIGHT = 1.55;
/** Movements that are shown once and then end. */
const ONCE = ["wave", "nod"] as const;

export type Clip = "idle" | "walk" | "run" | (typeof ONCE)[number];
export type Figure = ReturnType<typeof createFigure>;

/** All robots have the same one: their colours are in the points of their shapes. */
export const robotSurface = new MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.45,
  metalness: 0.1,
});

/** The parts of the file that carry the accent of the robot. */
const IN_ACCENT = /^(Shoulder|Foot|Leg|LowerLeg)/;

/**
 * One robot. The file has 19 parts, some on bones and some with weights of their own. Here they become one
 * skin with colours in its points, so a robot costs one draw call.
 */
export function createFigure(
  model: { scene: Object3D; animations: AnimationClip[] },
  look: Skin["robot"],
  accent: string,
) {
  const root = clone(model.scene);
  root.updateMatrixWorld(true);
  const colours: Record<string, string> = {
    Main: look.body,
    Grey: look.joints,
    Black: look.face,
  };

  const bones: Object3D[] = [];
  const indexOf = (bone: Object3D) => {
    const known = bones.indexOf(bone);
    return known < 0 ? bones.push(bone) - 1 : known;
  };
  const meshes: Mesh[] = [];
  root.traverse((part) => {
    if ((part as Mesh).isMesh) meshes.push(part as Mesh);
  });
  const pieces = meshes.map((mesh) => {
    const material = mesh.material as MeshStandardMaterial;
    const isAccent = material.name === "Main" && IN_ACCENT.test(mesh.name || mesh.parent!.name);
    const piece = inPlace(mesh, isAccent ? accent : (colours[material.name] ?? look.body), indexOf);
    if (material.name === "Black") lightEyes(piece, look.eyes);
    return piece;
  });
  for (const mesh of meshes) mesh.removeFromParent();
  const geometry = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();

  // The bones are where they are drawn, so nothing has to be moved to them first.
  const skeleton = new Skeleton(
    bones as Bone[],
    bones.map((bone) => new Matrix4().copy(bone.matrixWorld).invert()),
  );
  const skin = new SkinnedMesh(geometry, robotSurface);
  skin.bind(skeleton, new Matrix4());
  skin.castShadow = true;
  // The bones move the figure away from the box that Three.js uses to hide what is out of sight.
  skin.frustumCulled = false;
  root.add(skin);

  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  root.scale.setScalar(HEIGHT / (max.y - min.y));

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
  const bone = (name: string) => {
    const found = bones.find((bone) => bone.name === name) ?? root.getObjectByName(name);
    if (!found) throw new Error(`The robot has no part "${name}"`);
    return found;
  };

  const parts = {
    head: bone("Neck"),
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
    /** What is on the graphics card. The rest goes with the figure itself. */
    dispose() {
      geometry.dispose();
      skeleton.dispose();
    },
  };
}

/** The part of the round eyes that looks ahead gets a light. The brows above them stay dark. */
function lightEyes(face: BufferGeometry, colour: string) {
  face.computeBoundingBox();
  const { min, max } = face.boundingBox!;
  const { position, normal, color } = face.attributes;
  const light = new Color(colour);
  for (let i = 0; i < position!.count; i++) {
    const isEye = position!.getY(i) < max.y - (max.y - min.y) * 0.25;
    if (isEye && normal!.getZ(i) > 0.93) color!.setXYZ(i, light.r, light.g, light.b);
  }
}

/** A part of the model where it stands, with its colour and the bones that move it. */
function inPlace(mesh: Mesh, colour: string, indexOf: (bone: Object3D) => number): BufferGeometry {
  const geometry = mesh.geometry.clone();
  for (const name of Object.keys(geometry.attributes)) {
    if (name !== "position" && name !== "normal") geometry.deleteAttribute(name);
  }
  geometry.morphAttributes = {};
  const count = geometry.getAttribute("position").count;
  const [joints, weights] = [new Uint8Array(count * 4), new Float32Array(count * 4)];
  const skin = (mesh as SkinnedMesh).isSkinnedMesh ? (mesh as SkinnedMesh) : null;
  if (skin) {
    const { skinIndex, skinWeight } = skin.geometry.attributes;
    const [point, tip] = [new Vector3(), new Vector3()];
    const { position, normal } = geometry.attributes;
    const points = new Float32Array(count * 3);
    const normals = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      point.fromBufferAttribute(position!, i);
      tip.fromBufferAttribute(normal!, i).multiplyScalar(0.0001).add(point);
      skin.applyBoneTransform(i, point).applyMatrix4(skin.matrixWorld);
      skin.applyBoneTransform(i, tip).applyMatrix4(skin.matrixWorld);
      points.set(point.toArray(), i * 3);
      normals.set(tip.sub(point).normalize().toArray(), i * 3);
      for (let k = 0; k < 4; k++) {
        joints[i * 4 + k] = indexOf(skin.skeleton.bones[skinIndex!.getComponent(i, k)]!);
        weights[i * 4 + k] = skinWeight!.getComponent(i, k);
      }
    }
    geometry.setAttribute("position", new BufferAttribute(points, 3));
    geometry.setAttribute("normal", new BufferAttribute(normals, 3));
  } else {
    // The packed normals are small numbers, which would lose too much when they are turned.
    const { normal } = geometry.attributes;
    const normals = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      normals.set([normal!.getX(i), normal!.getY(i), normal!.getZ(i)], i * 3);
      weights[i * 4] = 1;
      joints[i * 4] = indexOf(mesh.parent!);
    }
    geometry.setAttribute("normal", new BufferAttribute(normals, 3));
    geometry.applyMatrix4(mesh.matrixWorld);
  }
  const { r, g, b } = new Color(colour);
  const paint = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) paint.set([r, g, b], i * 3);
  geometry.setAttribute("color", new BufferAttribute(paint, 3));
  geometry.setAttribute("skinIndex", new BufferAttribute(joints, 4));
  geometry.setAttribute("skinWeight", new BufferAttribute(weights, 4));
  return geometry;
}
