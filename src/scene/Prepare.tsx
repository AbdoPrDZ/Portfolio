"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";

/**
 * Makes all programs for the graphics card before the first picture. Asked for together, the browser prepares them
 * beside each other and the page stays alive. One after another, in the first picture, they would stop everything
 * for some seconds. It comes last, so everything that it must know is already there.
 */
export function Prepare({
  onReady,
  needs,
}: {
  onReady: () => void;
  /** Pictures without which the first view would have holes. */
  needs?: Promise<unknown>;
}) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let left = false;
    void Promise.all([gl.compileAsync(scene, camera), needs]).then(() => {
      if (!left) onReady();
    });
    return () => {
      left = true;
    };
  }, [gl, scene, camera, onReady, needs]);
  return null;
}
