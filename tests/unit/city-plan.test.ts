import { describe, expect, it } from "vitest";
import { buildings } from "@/city/data/buildings";
import { city } from "@/city/data/city";
import { districts } from "@/city/data/districts";
import { districtOf, findBuilding } from "@/city/places";
import {
  avenueBox,
  buildingBox,
  corners,
  entrance,
  findGroundProblems,
  heights,
  type Point,
} from "@/city/plan";
import type { Building, BuildingId } from "@/city/schema";

const box = (id: BuildingId) => buildingBox(findBuilding(id), districtOf(findBuilding(id)));
const near = ([x, y]: Point, [toX, toY]: Point) => {
  expect(x).toBeCloseTo(toX, 6);
  expect(y).toBeCloseTo(toY, 6);
};
const moved = (id: BuildingId, change: Partial<Building>) =>
  buildings.map((building) => (building.id === id ? { ...building, ...change } : building));

describe("where things stand", () => {
  it("turns a place in a district into a place in the city", () => {
    // B is in the east: further on is east, and to the right is south.
    near(box("b1").centre, [234, 0]);
    near(box("b2").centre, [204, -35]);
    near(box("b4").centre, [190, 35]);
    // A is in the west, so everything is turned around.
    near(box("a3").centre, [-237, 0]);
    near(box("a1").centre, [-175, -33]);
    // The plaza is seen from the south.
    near(box("p1").centre, [0, -62]);
  });

  it("puts the entrance on the side that faces the square", () => {
    near(entrance(box("b1")), [219, 0]);
    near(entrance(box("b2")), [204, -26]);
    near(entrance(box("b4")), [190, 26]);
    near(entrance(box("p1")), [0, -47]);
  });

  it("gives a rectangle its real corners", () => {
    const [x, y] = [box("b2").centre[0], box("b2").centre[1]];
    const found = corners(box("b2")).map(([a, b]) => [Math.abs(a - x), Math.abs(b - y)]);
    for (const [a, b] of found) near([a!, b!], [12, 9]);
  });

  it("lets every street touch the plaza and its square", () => {
    for (const district of districts.filter(({ square }) => square)) {
      const distances = corners(avenueBox(district, city)!).map((corner) => Math.hypot(...corner));
      expect(Math.min(...distances)).toBeCloseTo(city.plaza.radius, 6);
    }
  });

  it("knows how high each floor is", () => {
    expect(heights(findBuilding("b1"), city)).toEqual({
      levels: [0, 6, 10.5, 15, 19.5, 24],
      roof: 28.5,
    });
  });
});

describe("nothing is in the way", () => {
  it("finds no problem in the real city", () => {
    expect(findGroundProblems(city, districts, buildings)).toEqual([]);
  });

  it.each<[string, BuildingId, Partial<Building>, string]>([
    ["another building", "b3", { position: { across: 35, along: 0 } }, "b2 overlaps b3"],
    ["a square", "b4", { position: { across: -20, along: 0 } }, "b4 overlaps the square of b"],
    ["a street", "b4", { position: { across: -12, along: -42 } }, "b4 overlaps the street to b"],
    ["the ring road", "c1", { position: { across: -33, along: -45 } }, "c1 overlaps the ring road"],
    ["the plaza", "p1", { position: { across: 0, along: -55 } }, "p1 overlaps the plaza"],
    ["the test track", "f1", { position: { across: -12, along: 39 } }, "f1 overlaps f1 track"],
    ["the edge", "a3", { position: { across: 0, along: 70 } }, "a3 is outside the city"],
  ])("finds a building that covers %s", (_, id, change, problem) => {
    expect(findGroundProblems(city, districts, moved(id, change))).toContain(problem);
  });

  it("finds rectangles that cross without a corner inside each other", () => {
    const long = moved("b4", {
      position: { across: -35, along: 0 },
      size: { width: 90, depth: 2 },
    });
    const crossing = long.map((building) =>
      building.id === "b1"
        ? {
            ...building,
            position: { across: -35, along: 0 },
            size: { width: 2, depth: 90 },
            faces: "left" as const,
          }
        : building,
    );
    expect(findGroundProblems(city, districts, long)).not.toContain("b1 overlaps b4");
    expect(findGroundProblems(city, districts, crossing)).toContain("b1 overlaps b4");
  });

  it("finds an entrance that opens onto nothing", () => {
    expect(findGroundProblems(city, districts, moved("b4", { faces: "left" }))).toEqual([
      "b4: its entrance does not open onto a street, a square or the plaza",
    ]);
  });
});
