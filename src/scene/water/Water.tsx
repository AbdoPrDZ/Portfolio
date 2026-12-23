"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { Group } from "three";
import { land } from "@/city/data/land";
import { isCalm } from "@/scene/motion";
import type { Game } from "@/sim/game";
import { clamp, ease, mix } from "@/sim/space";
import type { Skin } from "../skins/base";
import { createBuoys } from "./buoys";
import {
  fallGeometry,
  fallSpray,
  fountainGeometry,
  fountainSpray,
  lakeGeometry,
  poolGeometry,
  seaGeometry,
} from "./shapes";
import { waterSurfaces } from "./surface";

/** So many pictures at the start show all of it, so its programs are ready when the visitor comes to it. */
const FIRST = 4;
/** After everything solid, and what flies after what lies. */
const [LIES, FLIES] = [2, 3];

function create(skin: Skin) {
  const surfaces = waterSurfaces();
  const buoys = createBuoys(skin);
  surfaces.uniforms.uFall.value.set(land.fall.end[0], -land.fall.end[1]);
  const shapes = {
    lake: lakeGeometry(),
    sea: seaGeometry(),
    pools: poolGeometry(),
    fall: fallGeometry(),
    fountain: fountainGeometry(),
    fallSpray: fallSpray(),
    fountainSpray: fountainSpray(),
  };
  return {
    surfaces,
    shapes,
    buoys: buoys.mesh,
    frame(seconds: number, half: number, { player, between }: Game) {
      surfaces.uniforms.uHalf.value = half;
      const { at } = player.view(between);
      const { value: wader } = surfaces.uniforms.uWader;
      const stirs = player.deep > 0.05 ? clamp(0.3 + player.speed * 0.3, 0, 1) : 0;
      wader.set(at.x, at.z, mix(wader.z, stirs, ease(5, seconds)));
      // Who wants less motion sees water that stands still.
      if (!isCalm()) surfaces.uniforms.uTime.value += seconds;
      buoys.frame(surfaces.uniforms.uTime.value);
    },
    dispose() {
      surfaces.dispose();
      buoys.dispose();
      for (const shape of Object.values(shapes)) shape.dispose();
    },
  };
}

/** The lake, the stream, the waterfall, the fountain and the sea. */
export function Water({ game, skin }: { game: Game; skin: Skin }) {
  const water = useMemo(() => create(skin), [skin]);
  const group = useRef<Group>(null);
  const drawn = useRef(0);
  useEffect(() => () => water.dispose(), [water]);
  useFrame(({ gl }, delta) => {
    water.frame(Math.min(delta, 0.1), gl.domElement.height / 2, game);
    drawn.current += 1;
    if (drawn.current > FIRST + 1) return;
    for (const one of group.current?.children ?? []) one.frustumCulled = drawn.current > FIRST;
  });
  const { shapes, surfaces } = water;
  return (
    <group ref={group} name="water">
      <mesh geometry={shapes.lake} material={surfaces.still} renderOrder={LIES} />
      <mesh geometry={shapes.sea} material={surfaces.sea} renderOrder={LIES} />
      <primitive object={water.buoys} />
      <mesh geometry={shapes.pools} material={surfaces.still} renderOrder={LIES} />
      <mesh geometry={shapes.fall} material={surfaces.falling} renderOrder={FLIES} />
      <mesh geometry={shapes.fountain} material={surfaces.falling} renderOrder={FLIES} />
      <points geometry={shapes.fallSpray} material={surfaces.spray} renderOrder={FLIES} />
      <points geometry={shapes.fountainSpray} material={surfaces.spray} renderOrder={FLIES} />
    </group>
  );
}
