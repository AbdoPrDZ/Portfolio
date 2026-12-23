"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  BatchedMesh,
  Bone,
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Skeleton,
  SkinnedMesh,
  SRGBColorSpace,
  Uint16BufferAttribute,
  type Material,
} from "three";
import { carGlass, carPaint, PART } from "./car/surface";
import { warmCrowd } from "./crowd/figures";
import { senseSurface } from "./exhibits/car/sense";
import { visitorSurface } from "./player/surface";
import { MADE, robotSurface } from "./robot/surface";
import { fineWindows } from "./materials/fine";
import type { Skin } from "./skins/base";
import { finalSkin } from "./skins/final";
import { signSurface, surfacesOf, veilSurface } from "./surfaces";

/** What the fine surfaces want to know about each point. */
function fine(shape: BufferGeometry) {
  const made = shape.clone();
  for (const name of ["skinIndex", "skinWeight"]) made.deleteAttribute(name);
  for (const [name, size] of [
    ["make", 4],
    ["rim", 4],
    ["along", 4],
    ["room", 1],
  ] as const) {
    made.setAttribute(name, new Float32BufferAttribute(new Float32Array(3 * size), size));
  }
  return made;
}

/** For so many pictures they are really drawn: only then is the graphics card ready. */
const PICTURES = 3;

/** One triangle without a size, with everything that a shape can have. */
function nothing(colours: 3 | 4) {
  const geometry = new BufferGeometry();
  const zero = (size: number) => new Float32BufferAttribute(new Float32Array(3 * size), size);
  geometry.setAttribute("position", zero(3));
  geometry.setAttribute("normal", new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  geometry.setAttribute("uv", zero(2));
  geometry.setAttribute("color", zero(colours));
  geometry.setAttribute("skinIndex", new Uint16BufferAttribute(new Uint16Array(12), 4));
  geometry.setAttribute("skinWeight", zero(4));
  return geometry;
}

function everyKind(skin: Skin) {
  const shape = nothing(4);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  const board = new MeshBasicMaterial({ map: picture, toneMapped: false });

  const group = new Group();
  const add = (mesh: Mesh) => {
    // It has no size, so Three.js would leave it out.
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  const { matte, outer, airy, satin, clear, glow } = surfacesOf(skin);
  const [veil, sign] = [veilSurface(), signSurface(picture, "inside")];
  for (const material of [matte, outer, airy, satin]) {
    add(new Mesh(shape, material)).castShadow = true;
  }
  for (const material of [clear, veil, glow, board, senseSurface]) add(new Mesh(shape, material));
  // Its points have no colours.
  const bare = shape.clone();
  bare.deleteAttribute("color");
  add(new Mesh(bare, sign));
  // Boards that are more than one flat plane have no normals either.
  const flat = bare.clone();
  flat.deleteAttribute("normal");
  add(new Mesh(flat, board));
  const several = surfacesOf(skin, "many");
  for (const material of Object.values<Material>(several)) {
    const many = new InstancedMesh(shape, material, 1);
    many.setColorAt(0, new Color());
    // Doors throw shadows.
    many.castShadow = material === several.satin;
    add(many);
  }
  // Robots say at each point what it is made of.
  const body = nothing(3);
  body.deleteAttribute("uv");
  body.setAttribute(MADE, new Float32BufferAttribute(new Float32Array(12), 4));
  const robot = new SkinnedMesh(body, robotSurface);
  robot.bind(new Skeleton([new Bone()]), new Matrix4());
  const visitor = new SkinnedMesh(body, visitorSurface);
  visitor.bind(robot.skeleton, new Matrix4());
  for (const one of [robot, visitor]) {
    one.receiveShadow = true;
    add(one).castShadow = true;
  }

  // Cars come as a batch, and say in one more number what each point is made of.
  const car = nothing(3);
  for (const name of ["uv", "skinIndex", "skinWeight"]) car.deleteAttribute(name);
  car.setAttribute(PART, new Float32BufferAttribute(new Float32Array(12), 4));
  car.setIndex([0, 1, 2]);
  const cars = [carPaint, carGlass].map((surface) => {
    const batch = new BatchedMesh(1, 3, 3, surface);
    const id = batch.addInstance(batch.addGeometry(car));
    batch.setColorAt(id, new Color());
    batch.castShadow = surface === carPaint;
    batch.receiveShadow = true;
    add(batch);
    return batch;
  });

  const made = fine(shape);
  const final = surfacesOf(finalSkin);
  const fades = fineWindows({ fades: true });
  for (const material of [final.walls, final.outer, final.windows])
    add(new Mesh(made, material)).castShadow = true;
  for (const material of [final.glass, fades]) add(new Mesh(made, material));

  const crowd = warmCrowd();
  add(crowd.mesh);

  const dispose = () => {
    for (const thing of [
      ...[shape, bare, flat, body, car, picture, board, veil, sign, robot.skeleton],
      ...[...cars, crowd, made, fades],
    ]) {
      thing.dispose();
    }
  };
  return { group, dispose };
}

/**
 * Every kind of surface once, too small to be seen. The first time something is drawn, the browser makes a program
 * for the graphics card, and that takes as long as several pictures. This way it happens while the place loads,
 * and not when the visitor comes to the first exhibit. They stay, because a program goes when nothing uses it.
 */
export function Warm({ skin }: { skin: Skin }) {
  const kinds = useMemo(() => everyKind(skin), [skin]);
  const place = useRef<Group>(null);
  const drawn = useRef(0);
  useEffect(() => () => kinds.dispose(), [kinds]);
  useFrame(() => {
    drawn.current += 1;
    if (place.current) place.current.visible = drawn.current <= PICTURES;
  });
  return (
    <group ref={place}>
      <primitive object={kinds.group} />
    </group>
  );
}
