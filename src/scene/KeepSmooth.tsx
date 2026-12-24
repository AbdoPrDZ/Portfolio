"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { SHARP, useSettings } from "@/store/settings";
import { createSharpness } from "./sharpness";

/** Points for each point of the screen. More than this nobody sees while they move. */
export const SHARPEST = 1.75;
/** Seconds at the start in which things still load: they say nothing about the graphics card. */
const STARTS = 2;

/** How sharp the next picture is. */
function createKeeper() {
  const most = Math.min(SHARPEST, Math.max(1, devicePixelRatio));
  const sharpness = createSharpness(most);
  let time = 0;
  return (seconds: number) => {
    time += seconds;
    // Whoever has chosen it gets always the same.
    const { sharp } = useSettings.getState();
    if (sharp !== "auto") return most * SHARP[sharp];
    return time < STARTS ? sharpness.now : sharpness.frame(seconds);
  };
}

/** Fewer points in the picture where the graphics card is too slow for the screen, so all movement stays smooth. */
export function KeepSmooth() {
  const keep = useMemo(() => createKeeper(), []);
  useFrame(({ scene, viewport, setDpr }, delta) => {
    // Who measures the city wants every picture with the same number of points.
    const now = (scene.userData.sharp as number | undefined) ?? keep(delta);
    if (Math.abs(viewport.dpr - now) > 0.001) setDpr(now);
  });
  return null;
}
