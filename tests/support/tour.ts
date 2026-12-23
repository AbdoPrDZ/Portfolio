import { pathsOf, route } from "@/city/kit/paths";
import type { Layout } from "@/city/kit/types";
import { buildingLevel } from "@/sim/levels/buildings";
import { SPEED } from "@/sim/player/player";
import { groundDistance, vec } from "@/sim/space";
import { feet, play, walkTo } from "./play";

/** A visitor in one building, who walks along its paths and says where they got stuck. */
export async function visitorIn(layout: Layout) {
  const game = await play({
    ...buildingLevel(layout.building),
    start: { at: vec(0, 0, layout.building.size.depth / 2 + 3.4), heading: Math.PI },
  });
  const paths = pathsOf(layout);
  let here = paths.find("street");
  return {
    game,
    go(id: string, level: number, run = true) {
      const goal = paths.find(id, level);
      for (const leg of route(paths, here, goal, ["walk", "stairs"])!) {
        for (const point of leg.points.slice(1)) {
          const seconds = groundDistance(feet(game), point) / SPEED.walk + 1.5;
          const there = walkTo(game, point, { run, seconds, near: 0.25 });
          if (!there || Math.abs(feet(game).y - point.y) > 0.4) {
            const show = ({ x, y, z }: typeof point) =>
              [x, y, z].map((n) => n.toFixed(1)).join(" ");
            throw new Error(
              `${layout.building.id}: stuck at ${show(feet(game))} on the way to ${id} on floor ${level}, next was ${show(point)}`,
            );
          }
        }
      }
      here = goal;
    },
  };
}
