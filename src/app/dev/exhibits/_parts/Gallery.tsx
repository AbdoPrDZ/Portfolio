"use client";

import { SceneLoader } from "@/scene/SceneLoader";
import { print } from "@/scene/exhibits/Board";
import { direction, vec } from "@/sim/space";
import { CollisionView, Meter, useTools } from "../../_parts/Tools";
import { hall, places } from "./hall";

export function Gallery() {
  const { collision, panel } = useTools();
  return (
    <SceneLoader
      level={hall}
      extras={(game) => ({
        scene: (
          <>
            <Meter game={game} />
            {collision && <CollisionView solids={hall.solids} />}
          </>
        ),
        panel: panel(
          game,
          <>
            <ul className="max-h-72 overflow-y-auto text-xs">
              {places.map(({ id, at, heading, depth }) => (
                <li key={id}>
                  <button
                    type="button"
                    className="py-0.5 text-left underline"
                    onClick={() => {
                      const away = direction(heading);
                      const far = depth / 2 + 2.7;
                      game.teleport({
                        at: vec(at.x + away.x * far, 0, at.z + away.z * far),
                        heading: heading + Math.PI,
                      });
                    }}
                  >
                    {id}
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="underline"
              onClick={(event) => {
                event.currentTarget.dataset.spilled = JSON.stringify([...print.spilled]);
                event.currentTarget.textContent = `Did not fit: ${print.spilled.size}. Smallest letters: ${print.smallest.toFixed(3)} m`;
              }}
            >
              Can everything be read?
            </button>
          </>,
        ),
      })}
    />
  );
}
