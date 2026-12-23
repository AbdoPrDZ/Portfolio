"use client";

import { useEffect, useMemo, useState } from "react";
import { drawFloor } from "@/city/kit/plan2d";
import type { Layout, Rect } from "@/city/kit/types";
import type { Game } from "@/sim/game";

const box = ({ x0, x1, z0, z1 }: Rect) => ({ x: x0, y: z0, width: x1 - x0, height: z1 - z0 });

/** The floor that the visitor is on, from above, with a way to jump to each floor. */
export function FloorPlans({ layout, game }: { layout: Layout; game: Game }) {
  const [now, setNow] = useState({ level: 0, x: 0, z: 0, heading: 0 });
  useEffect(() => {
    const timer = setInterval(() => {
      const { at, heading } = game.player.view();
      setNow({ level: game.where?.level ?? 0, x: at.x, z: at.z, heading });
    }, 100);
    return () => clearInterval(timer);
  }, [game]);
  const { walls, panes, stairs, bays, rooms } = useMemo(
    () => drawFloor(layout, now.level),
    [layout, now.level],
  );
  const { width, depth } = layout.building.size;
  return (
    <div>
      <div className="flex gap-1">
        {layout.levels.map((_, level) => (
          <button
            key={level}
            type="button"
            aria-pressed={now.level === level}
            className="size-7 rounded bg-white/10 aria-pressed:bg-electric"
            onClick={() => {
              const lobby = layout.places.find(
                (place) => place.id === "lobby" && place.level === level,
              )!;
              game.teleport({ at: lobby.at, heading: layout.shafts[0]!.heading });
            }}
          >
            {level}
          </button>
        ))}
      </div>
      <svg
        viewBox={`${-width / 2 - 1} ${-depth / 2 - 1} ${width + 2} ${depth + 2}`}
        className="mt-2 w-full rounded bg-deep"
        role="img"
        aria-label={`Floor ${now.level}: ${rooms.map(({ name }) => name).join(", ")}`}
      >
        {rooms.map(({ id, area }) => (
          <rect key={id} {...box(area)} className="fill-unlit" />
        ))}
        {stairs.map((area, i) => (
          <rect key={i} {...box(area)} className="fill-graphite stroke-mist" strokeWidth={0.04} />
        ))}
        {bays.map(({ id, area }) => (
          <rect key={id} {...box(area)} className="fill-electric">
            <title>{id}</title>
          </rect>
        ))}
        {panes.map((area, i) => (
          <rect key={i} {...box(area)} className="fill-cyan" />
        ))}
        {walls.map((area, i) => (
          <rect key={i} {...box(area)} className="fill-white" />
        ))}
        <path
          d="M0 1.1 L0.7 -0.7 L-0.7 -0.7 Z"
          className="fill-lit"
          transform={`translate(${now.x} ${now.z}) rotate(${(-now.heading * 180) / Math.PI})`}
        />
      </svg>
    </div>
  );
}
