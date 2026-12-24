"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import type { Game } from "@/sim/game";
import { createSonic } from "./sonic";

/** What the air does around the visitor, their car or their drone when it is very fast. */
export function Fast({ game }: { game: Game }) {
  const sonic = useMemo(() => createSonic(), []);
  useEffect(() => () => sonic.dispose(), [sonic]);
  useFrame(({ camera }, delta) => sonic.frame(game, camera.position, Math.min(delta, 0.1)));
  return <primitive object={sonic.mesh} />;
}
