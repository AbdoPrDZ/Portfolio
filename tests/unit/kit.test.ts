import { buildings } from "@/city/data/buildings/index";
import { bayArea, objectArea, obstacles, partArea } from "@/city/kit/free";
import { groundOf, layoutOf } from "@/city/kit/layout";
import { pathsOf, route } from "@/city/kit/paths";
import type { Rect } from "@/city/kit/types";
import { groundDistance, inside, place, vec, type Vec3 } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { feet } from "../support/play";
import { visitorIn } from "../support/tour";

const touch = (a: Rect, b: Rect) =>
  a.x0 < b.x1 - 0.01 && a.x1 > b.x0 + 0.01 && a.z0 < b.z1 - 0.01 && a.z1 > b.z0 + 0.01;
const holds = (area: Rect, { x, z }: Vec3) =>
  x > area.x0 && x < area.x1 && z > area.z0 && z < area.z1;
const each = buildings.map((building) => [building.id, building] as const);

it("covers the whole city", () => {
  expect(each).toHaveLength(24);
});

describe.each(each)("%s", (_, building) => {
  const layout = layoutOf(building);
  const paths = pathsOf(layout);

  it("has every room and every exhibit of the data", () => {
    const rooms = building.floors.flatMap((floor, level) =>
      floor.rooms.map((room) => `${building.id}.${level}.${room.id}`),
    );
    expect(layout.rooms.map(({ id }) => id).sort()).toEqual(rooms.sort());
    const exhibits = building.floors.flatMap((floor) =>
      floor.rooms.flatMap((room) => room.exhibits),
    );
    expect(layout.bays).toHaveLength(exhibits.length);
  });

  it("stays inside its ground", () => {
    const { width, depth } = building.size;
    for (const part of layout.parts) {
      const { x0, x1, z0, z1 } = partArea(part);
      // Only the bands and the roof over the entrance reach out a little, and what is far above everybody.
      const shell = part.level === "shell";
      const isHigh = shell && part.at.y - part.size.y / 2 > 5;
      // A crafted building has deeper slabs and a real porch. Both are over the heads of people.
      const isCrafted = building.finish === "crafted";
      const out = isHigh ? (isCrafted ? 2.75 : 0.75) : shell ? 0.09 : 0;
      expect(Math.max(-x0, x1)).toBeLessThanOrEqual(width / 2 + out);
      expect(-z0).toBeLessThanOrEqual(depth / 2 + out);
      expect(z1).toBeLessThanOrEqual(depth / 2 + (shell ? (isCrafted ? 4.3 : 2.5) : 0));
      if (isCrafted && part.at.y - part.size.y / 2 < 2.5)
        expect(z1, `${part.material} at the feet of people`).toBeLessThanOrEqual(depth / 2 + 1.8);
    }
  });

  it("leaves room for people around every exhibit", () => {
    for (const bay of layout.bays) {
      const room = layout.rooms.find(({ id }) => id === bay.room)!;
      expect(holds(room.area, bay.at), bay.id).toBe(true);
      expect(bay.width, `${bay.id} is wide enough to read`).toBeGreaterThanOrEqual(3.4);
      for (const spot of [bay.stand, bay.guide]) {
        // In the open the robot stays behind, in the building.
        const area = bay.open && spot === bay.guide ? layout.rooms[0]!.area : room.area;
        expect(holds(area, spot.at), `${bay.id} is seen from inside its room`).toBe(true);
        const near = obstacles(layout, bay.level).filter((other) => holds(other, spot.at));
        expect(near, bay.id).toEqual([]);
      }
      const others = obstacles(layout, bay.level).filter((other) => touch(bayArea(bay), other));
      expect(others, `only itself is at ${bay.id}`).toHaveLength(bay.open ? 0 : 1);
    }
  });

  it("puts furniture only where nothing else is", () => {
    expect(layout.furniture.length).toBeGreaterThan(3);
    for (const object of layout.furniture.filter(({ role }) => role !== "rug")) {
      const others = obstacles(layout, object.level).filter((other) =>
        touch(objectArea(object), other),
      );
      expect(others, `a ${object.role} on floor ${object.level}`).toHaveLength(1);
    }
  });

  it.each(["stairs", "elevator"] as const)("leads to every place by %s", (way) => {
    const start = paths.find("street");
    for (const { id, level } of layout.places) {
      // The landing of the stairs is behind the elevator lobby, so it is reached on foot as well.
      const legs = route(paths, start, paths.find(id, level), ["walk", way]);
      expect(legs, `the way to ${id} on floor ${level}`).not.toBeNull();
      if (level > 0) expect(legs!.some(({ by }) => by === way)).toBe(true);
    }
  });

  it("lets a visitor walk to every exhibit, up by the stairs and down again", async () => {
    const { go, game } = await visitorIn(layout);
    layout.levels.forEach((_, level) => {
      for (const bay of layout.bays.filter((bay) => bay.level === level)) {
        go(`${bay.id}.stand`, level, false);
      }
      for (const room of layout.rooms) {
        if (room.level === level && room.type === "view") go(`${room.id}.stand`, level);
      }
    });
    expect(feet(game).y).toBeCloseTo(layout.levels.at(-1)!, 1);
    go("greeting", 0);
    go("street", 0);
    expect(feet(game).y).toBeCloseTo(0, 1);
  });
});

it("puts a building in the city and finds the way back without loss", () => {
  for (const building of buildings) {
    const ground = groundOf(building);
    const point = vec(3, 5, -7);
    const back = inside(place(point, ground.at, ground.heading), ground.at, ground.heading);
    expect(groundDistance(back, point)).toBeLessThan(1e-9);
    expect(back.y).toBe(5);
  }
});
