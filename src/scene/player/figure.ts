import {
  Matrix4,
  Skeleton,
  SkinnedMesh,
  Vector3,
  type Bone,
  type Material,
  type Mesh,
  type Object3D,
} from "three";
import { createMaker, type Stuff } from "@/scene/model/maker";
import { personBody, type Detail, type Hold, type Kind, type Tone } from "@/scene/people/person";
import { MADE } from "@/scene/robot/surface";
import type { Skin } from "@/scene/skins/base";
import { visitorSurface } from "./surface";

/** Which of the two bodies the visitor has. The people of the city have both. */
export const VISITOR: Kind = "bright";

/** How metallic, how rough, how much it shines by itself, and how much it sees of its surroundings. */
const MADE_OF: Record<Tone, Stuff["part"]> = {
  shell: [0, 0.2, 0, 1],
  second: [0.1, 0.3, 0, 1],
  dark: [0.7, 0.3, 0, 0.9],
  metal: [0.9, 0.26, 0, 1],
  face: [0, 0.02, 0, 1],
  light: [0, 0.3, 1, 1],
};

/** The bones of a file by the names of the body: without `DEF-` and without dots. */
function bonesOf(root: Object3D) {
  const bones = new Map<string, Object3D>();
  root.traverse((part) => {
    if (part.name.startsWith("DEF-")) bones.set(part.name.slice(4).replaceAll(".", ""), part);
  });
  return bones;
}

/** The figure of the visitor: one shape on the skeleton of the file, which still has nothing on it. */
export function createVisitor(
  scene: Object3D,
  look: Skin["visitor"],
  {
    kind = VISITOR,
    detail = "full",
    surface = visitorSurface as Material,
  }: { kind?: Kind; detail?: Detail; surface?: Material } = {},
) {
  const root = scene.clone(true);
  const old: Object3D[] = [];
  root.traverse((part) => void ((part as Mesh).isMesh && old.push(part)));
  for (const part of old) part.removeFromParent();
  root.updateMatrixWorld(true);
  const bones = bonesOf(root);
  const names = [...bones.keys()];
  const place = (name: string) => {
    const i = names.indexOf(name);
    if (i < 0) throw new Error(`The figure has no bone "${name}"`);
    return i;
  };
  const maker = createMaker();
  const held = (hold: Hold) => {
    if (typeof hold === "string") return place(hold);
    return (at: Vector3) => {
      const [one, other, share] = hold(at);
      return [place(one), place(other), share] as const;
    };
  };
  personBody(
    kind,
    (name) => bones.get(name)!.getWorldPosition(new Vector3()),
    detail,
    (hold, tone, piece, at = null) =>
      maker.add(piece, at, { colour: look[tone], part: MADE_OF[tone] }, held(hold)),
  );
  const all = [...bones.values()];
  const skeleton = new Skeleton(
    all as Bone[],
    all.map((one) => new Matrix4().copy(one.matrixWorld).invert()),
  );
  const skin = new SkinnedMesh(maker.build(MADE, true), surface);
  skin.bind(skeleton, new Matrix4());
  skin.castShadow = skin.receiveShadow = true;
  // The bones move the figure away from the box that Three.js uses to hide what is out of sight.
  skin.frustumCulled = false;
  root.add(skin);
  return {
    root,
    skin,
    dispose() {
      skin.geometry.dispose();
      skeleton.dispose();
    },
  };
}
