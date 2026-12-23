"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import {
  Color,
  DynamicDrawUsage,
  Matrix4,
  type BufferGeometry,
  type Camera,
  type InstancedMesh,
} from "three";
import type { Skin } from "./skins/base";
import { surfacesOf, type Surface } from "./surfaces";

/** Where one of them is, and its colour. Both begin at nothing: the zero point, and white. */
export type One = { matrix: Matrix4; colour: Color };

const one: One = { matrix: new Matrix4(), colour: new Color() };

/**
 * The same shape many times, in one draw call. `each` is asked for every one of them before every picture, and
 * writes the place and the colour of number `i` into `one`.
 */
export function Many({
  count,
  shape,
  surface,
  skin,
  each,
  casts = false,
}: {
  count: number;
  /** A shape from `paint.ts`: its colours are multiplied with the colour of each one. */
  shape: BufferGeometry;
  surface: Surface;
  skin: Skin;
  /** They throw shadows. */
  casts?: boolean;
  each: (i: number, one: One, now: { delta: number; camera: Camera }) => void;
}) {
  const mesh = useRef<InstancedMesh>(null);
  useEffect(() => () => shape.dispose(), [shape]);
  useFrame(({ camera }, delta) => {
    if (!mesh.current) return;
    for (let i = 0; i < count; i++) {
      one.matrix.identity();
      one.colour.set("#ffffff");
      each(i, one, { delta, camera });
      mesh.current.setMatrixAt(i, one.matrix);
      mesh.current.setColorAt(i, one.colour);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  });
  if (!count) return null;
  return (
    <instancedMesh
      ref={mesh}
      args={[shape, surfacesOf(skin, "many")[surface], count]}
      frustumCulled={false}
      castShadow={casts}
      receiveShadow={casts}
      instanceMatrix-usage={DynamicDrawUsage}
    />
  );
}
