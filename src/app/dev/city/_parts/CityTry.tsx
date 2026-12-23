"use client";

import { CityLoader } from "@/scene/SceneLoader";
import { entranceOf } from "@/sim/levels/city";
import { CollisionView, Meter, useTools } from "../../_parts/Tools";

/** The whole city with the tools, and a jump to every door. With `?all` every building is open. */
export function CityTry() {
  const { collision, panel } = useTools();
  return (
    <CityLoader
      tries
      extras={(game) => ({
        scene: (
          <>
            <Meter game={game} />
            {collision && <CollisionView solids={game.level.solids} />}
          </>
        ),
        panel: panel(
          game,
          <nav aria-label="Buildings" className="flex flex-wrap gap-x-3 gap-y-1">
            {(game.level.buildings ?? []).map((placed) => (
              <button
                key={placed.layout.building.id}
                type="button"
                title={placed.layout.building.name}
                className="uppercase underline"
                onClick={() => game.teleport(entranceOf(placed))}
              >
                {placed.layout.building.id}
              </button>
            ))}
          </nav>,
        ),
      })}
    />
  );
}
