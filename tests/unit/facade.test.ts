import { buildings } from "@/city/data/buildings/index";
import { layoutOf } from "@/city/kit/layout";
import type { Layout, Part } from "@/city/kit/types";
import { cityLevel, entranceOf } from "@/sim/levels/city";
import { inside, place, vec } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { feet, hold, play } from "../support/play";

const blocking = (parts: Part[]) => parts.filter(({ stops }) => stops !== "none");

describe.each(buildings.map((building) => [building.id, building] as const))(
  "the outside of %s",
  (_, building) => {
    const mine = layoutOf(building);
    const plain = layoutOf({ ...building, facade: { style: "plain" } });
    /** Everything but the parts and the data it was made from. */
    const rest = (layout: Layout) =>
      Object.entries(layout).filter(([name]) => name !== "parts" && name !== "building");

    it("changes no wall, no way and no place inside", () => {
      expect(rest(mine)).toEqual(rest(plain));
      expect(blocking(mine.parts)).toEqual(blocking(plain.parts));
    });

    it("has nothing inside its walls, and nothing in front of a person", () => {
      const { width, depth } = building.size;
      const added = mine.parts.filter(
        (part) => !plain.parts.some((other) => JSON.stringify(other) === JSON.stringify(part)),
      );
      for (const { at, size } of added) {
        const isAbove = at.y - size.y / 2 > mine.roof - 0.01;
        const isBeside =
          Math.abs(at.x) - size.x / 2 > width / 2 - 0.01 ||
          Math.abs(at.z) - size.z / 2 > depth / 2 - 0.01;
        expect(isAbove || isBeside, JSON.stringify({ at, size })).toBe(true);
        expect(at.y - size.y / 2).toBeGreaterThan(4);
      }
    });
  },
);

it("neighbours in a street do not look the same", () => {
  for (const one of buildings) {
    for (const other of buildings) {
      if (one === other || one.id[0] !== other.id[0] || one.facade.style !== other.facade.style)
        continue;
      const looks = [one, other].map(({ facade, floors, size }) =>
        [facade.crown, floors.length, size.width, size.depth].join(),
      );
      expect(looks[0], `${one.id} and ${other.id}`).not.toBe(looks[1]);
    }
  }
});

it("a building that is not open lets nobody in", { timeout: 60_000 }, async () => {
  const level = cityLevel(() => false);
  const game = await play(level);
  expect(level.closed).toHaveLength(buildings.length);
  for (const building of level.closed!) {
    const { layout, ground } = building;
    const { width, depth } = layout.building.size;
    const isInside = () => {
      const { x, z } = inside(feet(game), ground.at, ground.heading);
      return Math.abs(x) < width / 2 && Math.abs(z) < depth / 2;
    };
    game.teleport(entranceOf(building));
    hold(game, { y: 1, run: true }, 3);
    expect(isInside(), layout.building.id).toBe(false);
    // And at a corner, along the wall.
    game.teleport({
      at: place(vec(width / 2 - 2, 0, depth / 2 + 3), ground.at, ground.heading),
      heading: ground.heading + Math.PI,
    });
    hold(game, { x: 0.5, y: 1, run: true, jump: true }, 3);
    expect(isInside(), layout.building.id).toBe(false);
  }
});
