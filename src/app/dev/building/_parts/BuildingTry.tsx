"use client";

import Link from "next/link";
import { useMemo } from "react";
import { buildings } from "@/city/data/buildings/index";
import { findBuilding } from "@/city/places";
import type { BuildingId } from "@/city/schema";
import { SceneLoader } from "@/scene/SceneLoader";
import { buildingLevel } from "@/sim/levels/buildings";
import { place, vec } from "@/sim/space";
import { CollisionView, Meter, useTools } from "../../_parts/Tools";
import { FloorPlans } from "./FloorPlans";

export function BuildingTry({ id }: { id: BuildingId }) {
  const level = useMemo(() => buildingLevel(findBuilding(id)), [id]);
  const { collision, panel } = useTools();
  return (
    <>
      <SceneLoader
        level={level}
        extras={(game) => ({
          scene: (
            <>
              <Meter game={game} />
              {collision && <CollisionView solids={level.solids} />}
            </>
          ),
          panel: panel(
            game,
            <>
              <nav aria-label="Buildings" className="flex flex-wrap gap-x-3 gap-y-1">
                {buildings.map((building) => (
                  <Link
                    key={building.id}
                    href={`/dev/building/${building.id}`}
                    title={building.name}
                    aria-current={building.id === id ? "page" : undefined}
                    className="uppercase underline aria-[current]:text-cyan"
                  >
                    {building.id}
                  </Link>
                ))}
              </nav>
              <p className="flex gap-3">
                {game.exhibits.all
                  .filter(({ machine }) => machine.car)
                  .map(({ id, at, heading, depth }) => (
                    <button
                      key={id}
                      type="button"
                      className="underline"
                      onClick={() =>
                        game.teleport({
                          at: place(vec(0, 0.1, depth / 2 + 2.4), at, heading),
                          heading: heading + Math.PI,
                        })
                      }
                    >
                      Test track
                    </button>
                  ))}
                {game.elevators.map(({ spot }, i) => (
                  <button
                    key={spot.id}
                    type="button"
                    className="underline"
                    onClick={() =>
                      game.teleport({
                        at: place(vec(0, 0, spot.depth / 2 + 1.6), spot.at, spot.heading),
                        heading: spot.heading + Math.PI,
                      })
                    }
                  >
                    Elevator {i + 1}
                  </button>
                ))}
              </p>
              <FloorPlans layout={level.buildings![0]!.layout} game={game} />
            </>,
          ),
        })}
      />
    </>
  );
}
