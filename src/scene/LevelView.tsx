"use client";

import { useEffect, useMemo } from "react";
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import type { Level } from "@/sim/levels/level";
import type { Kind } from "@/sim/world";
import { boxesGeometry } from "./boxes";

const COLOURS: Partial<Record<Kind, string>> = {
  ground: "#c3cfdf",
  wall: "#f3f6fb",
  stairs: "#6f9bff",
};

/** Lines at every metre, so sizes and speeds can be judged by eye. */
function gridTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const paint = canvas.getContext("2d")!;
  paint.fillStyle = "#ffffff";
  paint.fillRect(0, 0, 128, 128);
  paint.strokeStyle = "#b4c1d6";
  paint.lineWidth = 3;
  paint.strokeRect(0, 0, 128, 128);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Draws a level from the same list that people bump into. */
export function LevelView({ level }: { level: Level }) {
  const { grid, parts } = useMemo(() => {
    return {
      grid: gridTexture(),
      parts: Object.entries(COLOURS).flatMap(([kind, colour]) => {
        const solids = level.draw.filter((solid) => solid.kind === kind);
        return solids.length ? [{ colour, geometry: boxesGeometry(solids) }] : [];
      }),
    };
  }, [level]);
  useEffect(
    () => () => {
      grid.dispose();
      for (const { geometry } of parts) geometry.dispose();
    },
    [grid, parts],
  );

  return parts.map(({ colour, geometry }) => (
    <mesh key={colour} geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial color={colour} map={grid} roughness={0.85} />
    </mesh>
  ));
}
