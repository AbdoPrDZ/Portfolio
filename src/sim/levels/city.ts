import { buildings as allBuildings } from "../../city/data/buildings/index.ts";
import { city } from "../../city/data/city.ts";
import { districts } from "../../city/data/districts.ts";
import { outsideSolids } from "../../city/kit/collision.ts";
import { roadsOf } from "../../city/kit/roads.ts";
import { landOf, landSolids } from "../../city/kit/streets.ts";
import { ground } from "../../city/kit/terrain.ts";
import { outdoorBoxes } from "../../city/plan.ts";
import type { Building } from "../../city/schema.ts";
import { place, planHeading, toWorld, vec } from "../space.ts";
import type { Solid } from "../world.ts";
import { levelParts, placed } from "./buildings.ts";
import type { Level, PlacedBuilding } from "./level.ts";

/** The whole city. Buildings that are not open yet have only their outside, and nobody gets in. */
export function cityLevel(isOpen = ({ open }: Building) => open): Level {
  const land = landOf({ city, districts, buildings: allBuildings });
  const [open, closed] = [true, false].map((wanted) =>
    allBuildings.filter((one) => isOpen(one) === wanted).map((one) => placed(one)),
  ) as [PlacedBuilding[], PlacedBuilding[]];
  const parts = levelParts(open);
  /** The visitor arrives before the door of the pavilion on the plaza. */
  const first = [...open, ...closed].find(({ layout }) => layout.building.id === "p1")!;
  const things = landSolids(land);
  const roads = roadsOf({ city, districts, buildings: allBuildings });
  const outsides = (placed: PlacedBuilding[]) =>
    placed.flatMap(({ layout, ground }) => outsideSolids(layout, ground));
  return {
    ...parts,
    closed,
    land,
    solids: [...things, ...parts.solids, ...outsides(closed)],
    streets: {
      roads,
      things: land.flatMap(({ objects }) => objects).filter(({ role }) => role === "bench"),
      doors: [...open, ...closed].map((one) => entranceOf(one, 1).at),
    },
    traffic: {
      roads,
      solids: [...things, ...outsides([...open, ...closed]), ...gardens()],
    },
    draw: [],
    ground,
    start: entranceOf(first, 14),
  };
}

/** Rooms in the open belong to their buildings: people walk there, but nobody drives there. */
const gardens = (): Solid[] =>
  allBuildings.flatMap((building) => {
    const district = districts.find(({ id }) => id === building.id[0])!;
    return outdoorBoxes(building, district).map(({ box }) => {
      const at = toWorld(box.centre);
      return {
        kind: "barrier",
        at: vec(at.x, ground.height(at.x, at.z) + 1, at.z),
        size: vec(box.width, 2, box.depth),
        heading: planHeading(box.front),
      };
    });
  });

/** Some steps before the door of a building, looking at it. */
export const entranceOf = ({ layout, ground }: PlacedBuilding, away = 7) => ({
  at: place(vec(0, 0, layout.building.size.depth / 2 + away), ground.at, ground.heading),
  heading: ground.heading + Math.PI,
});
