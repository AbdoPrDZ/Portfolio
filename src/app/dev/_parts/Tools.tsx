"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { boxesGeometry } from "@/scene/boxes";
import type { Game } from "@/sim/game";
import type { Solid } from "@/sim/world";

/** Counts what a picture costs, and writes it in the panel twice a second. */
export function Meter({ game }: { game: Game }) {
  // For trying things out in the console of the browser, and for the scripts that take pictures.
  const view = useThree();
  useEffect(() => void Object.assign(window, { game, view }), [game, view]);
  const since = useRef({ time: 0, pictures: 0, longest: 0 });
  useFrame(({ gl }, delta) => {
    const now = since.current;
    now.time += delta;
    now.pictures++;
    now.longest = Math.max(now.longest, delta);
    if (now.time < 0.5) return;
    const { x, y, z } = game.player.view().at;
    const text = [
      `${Math.round(now.pictures / now.time)} pictures/s, longest ${(now.longest * 1000).toFixed(0)} ms`,
      `${gl.info.render.calls} draw calls, ${(gl.info.render.triangles / 1000).toFixed(0)}k triangles`,
      `at ${x.toFixed(1)} ${y.toFixed(2)} ${z.toFixed(1)}`,
      `${game.player.motion}, ${game.player.speed.toFixed(1)} m/s`,
    ].join("\n");
    const output = document.getElementById("meter");
    if (output) output.textContent = text;
    since.current = { time: 0, pictures: 0, longest: 0 };
  });
  return null;
}

/** Shows what people bump into, as lines. */
export function CollisionView({ solids }: { solids: Solid[] }) {
  const geometry = useMemo(() => boxesGeometry(solids), [solids]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial color="#ff3d81" wireframe />
    </mesh>
  );
}

export function useTools() {
  const [collision, setCollision] = useState(false);
  const [follows, setFollows] = useState(true);
  const panel = (game: Game, more?: ReactNode) => (
    <div
      data-overlay
      className="absolute top-4 right-4 w-64 space-y-2 rounded-2xl bg-navy/85 p-4 text-sm"
    >
      <pre id="meter" className="font-mono text-xs leading-5" />
      <label className="flex gap-2">
        <input
          type="checkbox"
          checked={collision}
          onChange={(event) => setCollision(event.target.checked)}
        />
        Show what people bump into
      </label>
      <label className="flex gap-2">
        <input
          type="checkbox"
          checked={follows}
          onChange={(event) => {
            setFollows(event.target.checked);
            game.camera.follow(event.target.checked);
          }}
        />
        The camera turns by itself
      </label>
      {more}
    </div>
  );
  return { collision, panel };
}
