"use client";

import { SceneLoader } from "@/scene/SceneLoader";
import { playground } from "@/sim/levels/playground";
import { CollisionView, Meter, useTools } from "../../_parts/Tools";

export function Playground() {
  const { collision, panel } = useTools();
  return (
    <SceneLoader
      level={playground}
      extras={(game) => ({
        scene: (
          <>
            <Meter game={game} />
            {collision && <CollisionView solids={playground.solids} />}
          </>
        ),
        panel: panel(game),
      })}
    />
  );
}
