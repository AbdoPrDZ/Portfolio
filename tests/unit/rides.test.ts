import { buildings } from "@/city/data/buildings/index";
import { LONGEST_RIDE } from "@/sim/elevator/elevator";
import { buildingLevel } from "@/sim/levels/buildings";
import { place, vec } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { play } from "../support/play";
import { ride, watch } from "../support/rides";

describe.each(buildings.map((building) => [building.id, building] as const))(
  "%s",
  (_, building) => {
    it("has every floor within reach by each of its elevators", { timeout: 60_000 }, async () => {
      const game = await play(buildingLevel(building));
      expect(game.elevators).toHaveLength(building.elevators);
      for (const elevator of game.elevators) {
        const { spot } = elevator;
        const { check } = watch(game, elevator);
        game.teleport({
          at: place(vec(0, spot.floors[0]!.y, spot.depth / 2 + 1.3), spot.at, spot.heading),
          heading: spot.heading + Math.PI,
        });
        const floors = building.floors.map((_, level) => level);
        expect(spot.floors.map(({ title }) => title)).toEqual(
          building.floors.map(({ title }) => title),
        );
        // Up floor by floor, and down from the top in one ride, which is the longest there is.
        for (const level of floors.slice(1)) ride(game, elevator, level - 1, level, check);
        expect(ride(game, elevator, floors.at(-1)!, 0, check)).toBeLessThan(LONGEST_RIDE * 0.75);
        ride(game, elevator, 0, floors.at(-1)!, check);
      }
    });
  },
);
