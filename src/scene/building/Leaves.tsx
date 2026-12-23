"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  Color,
  DynamicDrawUsage,
  Euler,
  Matrix4,
  Quaternion,
  Vector3,
  type InstancedMesh,
} from "three";
import { place, vec, type Vec3 } from "@/sim/space";
import { paintedBoxes } from "@/scene/paint";
import type { Skin } from "@/scene/skins/base";
import { surfacesOf } from "@/scene/surfaces";

/** One leaf of one metre by one metre: each door stretches it to its own size. */
const FRAME = [
  { at: vec(-0.46, 0.5, 0), size: vec(0.08, 1, 0.05) },
  { at: vec(0.46, 0.5, 0), size: vec(0.08, 1, 0.05) },
  { at: vec(0, 0.02, 0), size: vec(0.84, 0.04, 0.05) },
  { at: vec(0, 0.98, 0), size: vec(0.84, 0.04, 0.05) },
];
const PANE = [{ at: vec(0, 0.5, 0), size: vec(0.84, 0.92, 0.02) }];

/** What the doors of a skin look like. */
export const doorColours = ({ materials }: Skin) => ({
  frame: new Color(materials.trim.colour),
  pane: new Color(materials.glass.colour),
});

/** A door of two leaves, as it is in this picture. */
export type DoorView = {
  at: Vec3;
  heading: number;
  width: number;
  height: number;
  /** How far the leaves are in front of `at`, so they slide past the wall and not into it. */
  ahead: number;
  /** From 0 to 1. */
  open: number;
  /** The colours of its frame and its glass, when they are not those of the skin. */
  colours?: { frame: Color; pane: Color };
};

/** Many sliding doors in two draw calls. Each of them is asked for each picture. */
export function Leaves({
  most,
  doors,
  skin,
}: {
  /** There are never more than this. */
  most: number;
  /** Those that are there now. A new list means other doors. */
  doors: () => (() => DoorView)[];
  skin: Skin;
}) {
  const frame = useRef<InstancedMesh>(null);
  const pane = useRef<InstancedMesh>(null);
  const shown = useRef<string[]>([]);
  const last = useRef<unknown>(null);
  const shapes = useMemo(() => {
    // White, because each door has colours of its own.
    return {
      frame: paintedBoxes(FRAME.map((box) => ({ ...box, colour: "#ffffff" }))),
      pane: paintedBoxes(PANE.map((box) => ({ ...box, colour: "#ffffff", opacity: 0.35 }))),
    };
  }, []);
  const plain = useMemo(() => doorColours(skin), [skin]);
  useEffect(
    () => () => {
      shapes.frame.dispose();
      shapes.pane.dispose();
    },
    [shapes],
  );
  useEffect(() => {
    last.current = null;
  }, [most, shapes]);

  useFrame(() => {
    const matrix = new Matrix4();
    let changed = false;
    const list = doors();
    if (list !== last.current) {
      last.current = list;
      shown.current = [];
      for (const mesh of [frame.current, pane.current]) if (mesh) mesh.count = list.length * 2;
    }
    for (const [i, door] of list.entries()) {
      const { at, heading, width, height, ahead, open, colours = plain } = door();
      const now = `${open} ${at.y}`;
      if (shown.current[i] === now) continue;
      shown.current[i] = now;
      changed = true;
      const turn = new Quaternion().setFromEuler(new Euler(0, heading, 0));
      for (const side of [0, 1]) {
        const aside = (side * 2 - 1) * (width / 4 + open * (width / 2 - 0.08));
        const { x, y, z } = place(vec(aside, 0, ahead), at, heading);
        matrix.compose(new Vector3(x, y, z), turn, new Vector3(width / 2, height, 1));
        for (const [mesh, colour] of [
          [frame.current, colours.frame],
          [pane.current, colours.pane],
        ] as const) {
          mesh?.setMatrixAt(i * 2 + side, matrix);
          mesh?.setColorAt(i * 2 + side, colour);
        }
      }
    }
    if (!changed) return;
    for (const mesh of [frame.current, pane.current]) {
      if (!mesh) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  if (!most) return null;
  return (
    <>
      <instancedMesh
        ref={frame}
        args={[shapes.frame, surfacesOf(skin, "many").satin, most * 2]}
        frustumCulled={false}
        instanceMatrix-usage={DynamicDrawUsage}
      />
      <instancedMesh
        ref={pane}
        args={[shapes.pane, surfacesOf(skin, "many").clear, most * 2]}
        frustumCulled={false}
        renderOrder={2}
        instanceMatrix-usage={DynamicDrawUsage}
      />
    </>
  );
}
